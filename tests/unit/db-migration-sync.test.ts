import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readBaselineMigration } from '@/db/migration-sync';
import { needsImplicitSsl, normalizePostgresUrl } from '@/db/postgres-url';

describe('postgres-url helpers', () => {
  it('upgrades sslmode=require, prefer, and verify-ca to verify-full for remote URLs', () => {
    for (const mode of ['require', 'prefer', 'verify-ca']) {
      const input = `postgresql://user:pass@ep-cool-pooler.us-east-2.aws.neon.tech/neondb?sslmode=${mode}`;
      const normalized = normalizePostgresUrl(input);
      expect(normalized).toContain('sslmode=verify-full');
    }
  });

  it('preserves uselibpqcompat=true URLs without rewriting sslmode', () => {
    const input =
      'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?uselibpqcompat=true&sslmode=require';
    expect(normalizePostgresUrl(input)).toBe(input);
  });

  it('preserves localhost and sslmode=disable URLs', () => {
    const localUrl =
      'postgresql://postgres:postgres@localhost:5432/eshopier?sslmode=require';
    const disabledUrl =
      'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?sslmode=disable';
    expect(normalizePostgresUrl(localUrl)).toBe(localUrl);
    expect(normalizePostgresUrl(disabledUrl)).toBe(disabledUrl);
  });

  it('returns invalid URLs unchanged', () => {
    const invalid = 'not-a-valid-postgres-url';
    expect(normalizePostgresUrl(invalid)).toBe(invalid);
  });

  it('computes needsImplicitSsl accurately', () => {
    expect(needsImplicitSsl('postgresql://postgres:postgres@localhost:5432/db')).toBe(
      false,
    );
    expect(
      needsImplicitSsl(
        'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/db?sslmode=verify-full',
      ),
    ).toBe(false);
    expect(
      needsImplicitSsl('postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/db'),
    ).toBe(true);
  });
});

describe('readBaselineMigration', () => {
  it('reads 0000_baseline_init metadata and computes a valid sha256 hash', () => {
    const migrationsDir = path.join(process.cwd(), 'src/db/migrations');
    const baseline = readBaselineMigration(migrationsDir);
    expect(baseline).not.toBeNull();
    expect(baseline?.tag).toBe('0000_baseline_init');
    expect(baseline?.when).toBe(1798916072597);
    expect(baseline?.hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
