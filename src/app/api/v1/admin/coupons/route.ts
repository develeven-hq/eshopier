import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/modules/identity';
import {
  createAdminCoupon,
  createCouponSchema,
  listAllCoupons,
} from '@/modules/pricing';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

export async function GET() {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const coupons = await listAllCoupons();
    return NextResponse.json({ coupons });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const parsed = createCouponSchema.parse(await request.json());
    const coupon = await createAdminCoupon(parsed);
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
