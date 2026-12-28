import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleNeon, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NeonHttpDatabase<typeof schema>;

let cachedDb: Database | null = null;
let cachedPool: Pool | null = null;

const LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'host.docker.internal',
  'eshopier-postgres',
  'eshopier_postgres',
]);

function isLocalPostgresUrl(databaseUrl: string): boolean {
  try {
    const parsed = new URL(databaseUrl);
    if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return true;
    }
    return parsed.searchParams.get('sslmode') === 'disable';
  } catch {
    return databaseUrl.includes('sslmode=disable');
  }
}

/**
 * Lazy Postgres client initializer.
 * Uses node-postgres Pool for local/Docker Postgres and Neon HTTP for serverless production.
 * Safe at Next.js build time (does not connect or throw on module import).
 */
export function getDb(): Database {
  if (cachedDb) {
    return cachedDb;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is not configured. Start local Postgres via `docker compose up -d` or provision Neon Postgres via Vercel Marketplace.',
    );
  }

  if (isLocalPostgresUrl(databaseUrl)) {
    cachedPool = new Pool({ connectionString: databaseUrl });
    cachedDb = drizzleNodePg(cachedPool, { schema }) as unknown as Database;
    return cachedDb;
  }

  const sql = neon(databaseUrl);
  cachedDb = drizzleNeon(sql, { schema });
  return cachedDb;
}
