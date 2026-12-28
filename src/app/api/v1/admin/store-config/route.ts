import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/modules/identity';
import {
  storeConfigPatchSchema,
  updateStoreConfig,
} from '@/modules/store-config';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

export async function PATCH(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'ADMIN');
    const parsed = storeConfigPatchSchema.parse(await request.json());
    const config = await updateStoreConfig(parsed);
    return NextResponse.json({ config });
  } catch (error) {
    return handleApiError(error);
  }
}
