import { defineConfig } from 'drizzle-kit';
import { normalizePostgresUrl } from './src/db/postgres-url';

const rawDatabaseUrl =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: rawDatabaseUrl ? normalizePostgresUrl(rawDatabaseUrl) : '',
  },
  strict: true,
  verbose: true,
});
