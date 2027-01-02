import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { storeSettings } from '@/db/schema';
import type { CurrencyCode } from '@/shared';
import type { StoreConfig } from '../domain/store-config';
import { loadDefaultStoreConfig } from './default-store-config';

export async function pingDatabase(): Promise<'connected' | 'unconfigured' | 'error'> {
  if (!process.env.DATABASE_URL) {
    return 'unconfigured';
  }
  try {
    await getDb().execute(sql`SELECT 1`);
    return 'connected';
  } catch {
    return 'error';
  }
}

export async function readStoreConfigFromDb(): Promise<StoreConfig> {
  const defaults = loadDefaultStoreConfig();
  if (!process.env.DATABASE_URL) {
    return defaults;
  }

  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.id, 'default'))
      .limit(1);

    if (!row) {
      return defaults;
    }

    return {
      ...defaults,
      brandName: row.brandName,
      organization: row.organization,
      tagline: {
        en: row.taglineEn,
        bn: row.taglineBn,
      },
      supportEmail: row.supportEmail,
      defaultLocale: row.defaultLocale,
      defaultCurrency: row.defaultCurrency,
      sandboxPaymentsEnabled: row.sandboxPaymentsEnabled,
    };
  } catch {
    return defaults;
  }
}

export async function persistStoreConfigPatch(patch: {
  readonly brandName?: string | undefined;
  readonly organization?: string | undefined;
  readonly taglineEn?: string | undefined;
  readonly taglineBn?: string | undefined;
  readonly supportEmail?: string | undefined;
  readonly defaultLocale?: 'en' | 'bn' | undefined;
  readonly defaultCurrency?: CurrencyCode | undefined;
  readonly sandboxPaymentsEnabled?: boolean | undefined;
}): Promise<StoreConfig> {
  const current = await readStoreConfigFromDb();
  const next = {
    brandName: patch.brandName ?? current.brandName,
    organization: patch.organization ?? current.organization,
    taglineEn: patch.taglineEn ?? current.tagline.en,
    taglineBn: patch.taglineBn ?? current.tagline.bn,
    supportEmail: patch.supportEmail ?? current.supportEmail,
    defaultLocale: patch.defaultLocale ?? current.defaultLocale,
    defaultCurrency: patch.defaultCurrency ?? current.defaultCurrency,
    sandboxPaymentsEnabled:
      patch.sandboxPaymentsEnabled ?? current.sandboxPaymentsEnabled,
  };

  const db = getDb();
  await db
    .insert(storeSettings)
    .values({ id: 'default', ...next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: { ...next, updatedAt: new Date() },
    });

  return readStoreConfigFromDb();
}
