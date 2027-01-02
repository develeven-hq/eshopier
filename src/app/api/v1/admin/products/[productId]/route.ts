import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  adminUpdateProductSchema,
  archiveAdminProduct,
  updateAdminProduct,
} from '@/modules/catalog';
import { requireRole } from '@/modules/identity';
import { invalidateCatalogCache } from '@/app/_lib/catalog-cache';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const { productId } = await context.params;
    const parsed = adminUpdateProductSchema.parse(await request.json());
    const product = await updateAdminProduct(productId, parsed);
    invalidateCatalogCache();
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const { productId } = await context.params;
    await archiveAdminProduct(productId);
    invalidateCatalogCache();
    return NextResponse.json({ archived: true });
  } catch (error) {
    return handleApiError(error);
  }
}
