import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';
import { needsImplicitSsl, normalizePostgresUrl } from './postgres-url';

export interface BaselineMigrationMeta {
  tag: string;
  when: number;
  hash: string;
}

interface JournalEntry {
  tag?: unknown;
  when?: unknown;
}

interface JournalFile {
  entries?: JournalEntry[];
}

export function readBaselineMigration(
  migrationsDir: string,
): BaselineMigrationMeta | null {
  const journalPath = path.join(migrationsDir, 'meta', '_journal.json');
  if (!fs.existsSync(journalPath)) {
    return null;
  }

  const rawJournal = fs.readFileSync(journalPath, 'utf8');
  const journal = JSON.parse(rawJournal) as JournalFile;
  const firstEntry = journal.entries?.[0];

  if (
    !firstEntry ||
    typeof firstEntry.tag !== 'string' ||
    typeof firstEntry.when !== 'number'
  ) {
    return null;
  }

  const migrationPath = path.join(migrationsDir, `${firstEntry.tag}.sql`);
  if (!fs.existsSync(migrationPath)) {
    return null;
  }

  const sqlContent = fs.readFileSync(migrationPath, 'utf8');
  const hash = crypto.createHash('sha256').update(sqlContent).digest('hex');

  return {
    tag: firstEntry.tag,
    when: firstEntry.when,
    hash,
  };
}

export async function baselineExistingPushDatabase(
  databaseUrl: string,
  migrationsDir: string,
): Promise<{ baselined: boolean; tag?: string }> {
  const normalizedUrl = normalizePostgresUrl(databaseUrl);
  const client = new Client({
    connectionString: normalizedUrl,
    ...(needsImplicitSsl(normalizedUrl)
      ? { ssl: { rejectUnauthorized: true } }
      : {}),
  });

  await client.connect();
  try {
    await client.query('CREATE SCHEMA IF NOT EXISTS "drizzle"');
    await client.query(
      'CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)',
    );

    const countResult = await client.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM "drizzle"."__drizzle_migrations"',
    );
    const existingCount = countResult.rows[0]?.count ?? 0;
    if (existingCount > 0) {
      return { baselined: false };
    }

    const schemaResult = await client.query<{ has_existing_schema: boolean }>(
      `SELECT (
        to_regclass('public.store_settings') IS NOT NULL
        AND to_regclass('public.products') IS NOT NULL
        AND to_regclass('public.orders') IS NOT NULL
      ) AS has_existing_schema`,
    );
    if (!schemaResult.rows[0]?.has_existing_schema) {
      return { baselined: false };
    }

    const baseline = readBaselineMigration(migrationsDir);
    if (!baseline) {
      return { baselined: false };
    }

    await client.query('BEGIN');
    try {
      await client.query(
        'INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at") VALUES ($1, $2)',
        [baseline.hash, baseline.when],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }

    return { baselined: true, tag: baseline.tag };
  } finally {
    await client.end();
  }
}
