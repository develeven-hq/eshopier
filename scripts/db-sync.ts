import { execFileSync } from 'node:child_process';

const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.info('[db:sync] DATABASE_URL not set; skipping database sync.');
  process.exit(0);
}

console.info('[db:sync] Pushing Drizzle schema to Postgres...');
execFileSync('pnpm', ['exec', 'drizzle-kit', 'push', '--force'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? databaseUrl,
  },
});

console.info('[db:sync] Running idempotent catalog and demo seed...');
execFileSync('pnpm', ['exec', 'tsx', 'scripts/seed.ts'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? databaseUrl,
  },
});

console.info('[db:sync] Database sync completed cleanly.');
