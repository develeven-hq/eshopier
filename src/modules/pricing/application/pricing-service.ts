import type { CurrencyCode } from '@/shared';
import {
  calculateOrderTotals,
  isCouponApplicable,
  type CouponRule,
  type OrderTotalsBreakdown,
  type QuoteLineItem,
  type ShippingZoneRule,
} from '../domain/calculator';
import {
  findCouponByCode,
  findShippingZoneByCode,
  incrementCouponUsage,
  queryActiveShippingZones,
  queryFxRatesMap,
} from '../infrastructure/pricing-repository';
import { couponCodeSchema } from '../schemas';

export async function validateCouponCode(
  rawCode: string,
  subtotalMinor: number,
  currencyCode: CurrencyCode,
): Promise<{ valid: boolean; coupon: CouponRule | null; reason?: string }> {
  const parsed = couponCodeSchema.safeParse(rawCode);
  if (!parsed.success) {
    return { valid: false, coupon: null, reason: 'INVALID_FORMAT' };
  }

  const coupon = await findCouponByCode(parsed.data);
  if (!coupon) {
    return { valid: false, coupon: null, reason: 'COUPON_NOT_FOUND' };
  }

  const check = isCouponApplicable(coupon, subtotalMinor, currencyCode);
  if (!check.valid) {
    return {
      valid: false,
      coupon,
      ...(check.reason ? { reason: check.reason } : {}),
    };
  }

  return { valid: true, coupon };
}

export async function listActiveShippingZones(): Promise<ShippingZoneRule[]> {
  return queryActiveShippingZones();
}

export async function getShippingZone(
  code: string,
): Promise<ShippingZoneRule | null> {
  return findShippingZoneByCode(code);
}

export async function getFxRatesMap(): Promise<
  Partial<Record<CurrencyCode, number>>
> {
  return queryFxRatesMap();
}

export async function recordCouponRedemption(code: string): Promise<void> {
  return incrementCouponUsage(code);
}

export async function computeQuoteForLines(input: {
  readonly items: readonly QuoteLineItem[];
  readonly couponCode?: string | null | undefined;
  readonly shippingZoneCode?: string | null | undefined;
  readonly currencyCode: CurrencyCode;
}): Promise<{
  readonly totals: OrderTotalsBreakdown;
  readonly coupon: CouponRule | null;
  readonly shippingZone: ShippingZoneRule | null;
  readonly fxRates: Partial<Record<CurrencyCode, number>>;
}> {
  const [coupon, shippingZone, fxRates] = await Promise.all([
    input.couponCode ? findCouponByCode(input.couponCode) : Promise.resolve(null),
    input.shippingZoneCode
      ? findShippingZoneByCode(input.shippingZoneCode)
      : Promise.resolve(null),
    queryFxRatesMap(),
  ]);

  const totals = calculateOrderTotals({
    items: input.items,
    coupon,
    shippingZone,
    fxRates,
    currencyCode: input.currencyCode,
  });

  return { totals, coupon, shippingZone, fxRates };
}
