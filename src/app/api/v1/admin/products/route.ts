import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  adminCreateProductSchema,
  createAdminProduct,
  listAdminProducts,
} from '@/modules/catalog';
import { requireRole } from '@/modules/identity';
import { invalidateCatalogCache } from '@/app/_lib/catalog-cache';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

export async function GET() {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const products = await listAdminProducts();
    return NextResponse.json({ products });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const parsed = adminCreateProductSchema.parse(await request.json());
    const product = await createAdminProduct(parsed);
    invalidateCatalogCache();
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
