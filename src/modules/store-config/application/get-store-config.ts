import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';
import { storeConfigSchema } from '../schemas';
import type { StoreConfig } from '../domain/store-config';
import { loadDefaultStoreConfig } from '../infrastructure/default-store-config';
import {
  persistStoreConfigPatch,
  pingDatabase,
  readStoreConfigFromDb,
} from '../infrastructure/store-config-repository';

export const storeConfigPatchSchema = z.object({
  brandName: z.string().trim().min(1).max(80).optional(),
  organization: z.string().trim().min(1).max(80).optional(),
  taglineEn: z.string().trim().min(1).max(200).optional(),
  taglineBn: z.string().trim().min(1).max(200).optional(),
  supportEmail: z.string().email().optional(),
  defaultLocale: z.enum(['en', 'bn']).optional(),
  defaultCurrency: z.enum(SUPPORTED_CURRENCIES).optional(),
  sandboxPaymentsEnabled: z.boolean().optional(),
});

export function getStoreConfig(): StoreConfig {
  const raw = loadDefaultStoreConfig();
  return storeConfigSchema.parse(raw);
}

export async function checkDatabaseHealth(): Promise<'connected' | 'unconfigured' | 'error'> {
  return pingDatabase();
}

export async function getLiveStoreConfig(): Promise<StoreConfig> {
  return readStoreConfigFromDb();
}

export async function updateStoreConfig(
  input: z.input<typeof storeConfigPatchSchema>,
): Promise<StoreConfig> {
  const parsed = storeConfigPatchSchema.parse(input);
  return persistStoreConfigPatch(parsed);
}
