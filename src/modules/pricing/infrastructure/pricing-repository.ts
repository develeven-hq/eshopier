import crypto from 'node:crypto';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { coupons, fxRates, shippingZones } from '@/db/schema';
import { ConflictError, NotFoundError, type CurrencyCode } from '@/shared';
import type { CouponRule, ShippingZoneRule } from '../domain/calculator';
import type { CreateCouponInput, UpdateCouponInput } from '../schemas';

export interface CouponRecord extends Omit<CouponRule, 'expiresAt'> {
  readonly id: string;
  readonly expiresAt: string | null;
  readonly createdAt: string;
}

function mapCouponRecord(row: typeof coupons.$inferSelect): CouponRecord {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    currencyCode: row.currencyCode,
    minSubtotalMinor: row.minSubtotalMinor,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    active: row.active,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function findCouponByCode(code: string): Promise<CouponRule | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code.toUpperCase()))
    .limit(1);

  if (!row) return null;
  return {
    code: row.code,
    type: row.type,
    value: row.value,
    currencyCode: row.currencyCode,
    minSubtotalMinor: row.minSubtotalMinor,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    active: row.active,
    expiresAt: row.expiresAt,
  };
}

export async function incrementCouponUsage(code: string): Promise<void> {
  const db = getDb();
  await db
    .update(coupons)
    .set({ usedCount: sql`${coupons.usedCount} + 1` })
    .where(eq(coupons.code, code.toUpperCase()));
}

export async function queryActiveShippingZones(): Promise<ShippingZoneRule[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(shippingZones)
    .where(eq(shippingZones.active, true))
    .orderBy(asc(shippingZones.sortOrder));

  return rows.map((row) => ({
    code: row.code,
    nameEn: row.nameEn,
    nameBn: row.nameBn,
    baseRateUsdMinor: row.baseRateUsdMinor,
    perKgUsdMinor: row.perKgUsdMinor,
    estimatedDaysMin: row.estimatedDaysMin,
    estimatedDaysMax: row.estimatedDaysMax,
    active: row.active,
  }));
}

export async function findShippingZoneByCode(
  code: string,
): Promise<ShippingZoneRule | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(shippingZones)
    .where(eq(shippingZones.code, code))
    .limit(1);

  if (!row || !row.active) return null;
  return {
    code: row.code,
    nameEn: row.nameEn,
    nameBn: row.nameBn,
    baseRateUsdMinor: row.baseRateUsdMinor,
    perKgUsdMinor: row.perKgUsdMinor,
    estimatedDaysMin: row.estimatedDaysMin,
    estimatedDaysMax: row.estimatedDaysMax,
    active: row.active,
  };
}

export async function queryAllCoupons(): Promise<CouponRecord[]> {
  const db = getDb();
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
  return rows.map(mapCouponRecord);
}

export async function insertCoupon(input: CreateCouponInput): Promise<CouponRecord> {
  const db = getDb();
  const existing = await db
    .select({ id: coupons.id })
    .from(coupons)
    .where(eq(coupons.code, input.code))
    .limit(1);
  if (existing.length > 0) {
    throw new ConflictError(`Coupon code "${input.code}" already exists.`);
  }

  const [created] = await db
    .insert(coupons)
    .values({
      id: `cpn_${crypto.randomUUID()}`,
      code: input.code,
      type: input.type,
      value: input.value,
      currencyCode: input.currencyCode ?? null,
      minSubtotalMinor: input.minSubtotalMinor,
      maxUses: input.maxUses ?? null,
      active: input.active,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create coupon');
  }
  return mapCouponRecord(created);
}

export async function patchCoupon(
  couponId: string,
  patch: UpdateCouponInput,
): Promise<CouponRecord> {
  const db = getDb();
  const updates: {
    active?: boolean;
    maxUses?: number | null;
    minSubtotalMinor?: number;
    expiresAt?: Date | null;
  } = {};

  if (patch.active !== undefined) updates.active = patch.active;
  if (patch.maxUses !== undefined) updates.maxUses = patch.maxUses;
  if (patch.minSubtotalMinor !== undefined) updates.minSubtotalMinor = patch.minSubtotalMinor;
  if (patch.expiresAt !== undefined) {
    updates.expiresAt = patch.expiresAt ? new Date(patch.expiresAt) : null;
  }

  const [updated] = await db
    .update(coupons)
    .set(updates)
    .where(eq(coupons.id, couponId))
    .returning();
  if (!updated) {
    throw new NotFoundError(`Coupon "${couponId}" not found.`);
  }
  return mapCouponRecord(updated);
}

export async function removeCoupon(couponId: string): Promise<void> {
  const db = getDb();
  const [deleted] = await db
    .delete(coupons)
    .where(eq(coupons.id, couponId))
    .returning({ id: coupons.id });
  if (!deleted) {
    throw new NotFoundError(`Coupon "${couponId}" not found.`);
  }
}

export async function queryFxRatesMap(): Promise<
  Partial<Record<CurrencyCode, number>>
> {
  const db = getDb();
  const rows = await db.select().from(fxRates);
  const map: Partial<Record<CurrencyCode, number>> = {};
  for (const row of rows) {
    map[row.currencyCode] = row.rateMicros;
  }
  return map;
}
