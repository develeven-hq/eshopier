import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { coupons, fxRates, shippingZones } from '@/db/schema';
import type { CurrencyCode } from '@/shared';
import type { CouponRule, ShippingZoneRule } from '../domain/calculator';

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
