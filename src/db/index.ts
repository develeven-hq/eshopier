import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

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
 * Lazy Postgres Pool initializer backed by node-postgres.
 * Supports full SQL transactions (required by Better Auth drizzleAdapter) across both
 * local/Docker Postgres and Neon Postgres on Vercel Fluid Compute (Node.js runtime).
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

  const isLocal = isLocalPostgresUrl(databaseUrl);
  const needsImplicitSsl = !isLocal && !databaseUrl.includes('sslmode=');

  cachedPool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 15_000,
    ...(needsImplicitSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  });

  cachedDb = drizzle(cachedPool, { schema });
  return cachedDb;
}
