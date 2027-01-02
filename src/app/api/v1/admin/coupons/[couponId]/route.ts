import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/modules/identity';
import {
  deleteAdminCoupon,
  updateAdminCoupon,
  updateCouponSchema,
} from '@/modules/pricing';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ couponId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const { couponId } = await context.params;
    const parsed = updateCouponSchema.parse(await request.json());
    const coupon = await updateAdminCoupon(couponId, parsed);
    return NextResponse.json({ coupon });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ couponId: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const { couponId } = await context.params;
    await deleteAdminCoupon(couponId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
