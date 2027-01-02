import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.info('[db:sync] DATABASE_URL not set; skipping database sync.');
  process.exit(0);
}

const isProduction = process.env.VERCEL_ENV === 'production';
const migrationsDir = path.join(process.cwd(), 'src/db/migrations');
const hasVersionedMigrations =
  fs.existsSync(migrationsDir) &&
  fs.readdirSync(migrationsDir).some((entry) => entry.endsWith('.sql'));

const env = {
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL ?? databaseUrl,
};

if (hasVersionedMigrations) {
  console.info('[db:sync] Applying versioned Drizzle migrations...');
  execFileSync('pnpm', ['exec', 'drizzle-kit', 'migrate'], {
    stdio: 'inherit',
    env,
  });
} else if (!isProduction || process.env.ESHOP_ALLOW_SCHEMA_PUSH === 'true') {
  console.info('[db:sync] Pushing Drizzle schema to Postgres...');
  execFileSync('pnpm', ['exec', 'drizzle-kit', 'push', '--force'], {
    stdio: 'inherit',
    env,
  });
} else {
  console.warn(
    '[db:sync] Skipping drizzle-kit push --force in production. Generate versioned migrations with `pnpm db:generate` or set ESHOP_ALLOW_SCHEMA_PUSH=true explicitly.',
  );
}

if (!isProduction || process.env.ESHOP_AUTO_SEED === 'true') {
  console.info('[db:sync] Running idempotent catalog and demo seed...');
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/seed.ts'], {
    stdio: 'inherit',
    env,
  });
} else {
  console.info(
    '[db:sync] Skipping automatic seed in production (set ESHOP_AUTO_SEED=true to opt in).',
  );
}

console.info('[db:sync] Database sync completed cleanly.');
