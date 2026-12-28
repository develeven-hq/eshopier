import type { CurrencyCode } from '@/shared';

export type CouponType = 'PERCENTAGE' | 'FIXED_MINOR';

export interface CouponRule {
  readonly code: string;
  readonly type: CouponType;
  readonly value: number;
  readonly currencyCode: CurrencyCode | null;
  readonly minSubtotalMinor: number;
  readonly maxUses: number | null;
  readonly usedCount: number;
  readonly active: boolean;
  readonly expiresAt: Date | null;
}

export interface ShippingZoneRule {
  readonly code: string;
  readonly nameEn: string;
  readonly nameBn: string;
  readonly baseRateUsdMinor: number;
  readonly perKgUsdMinor: number;
  readonly estimatedDaysMin: number;
  readonly estimatedDaysMax: number;
  readonly active: boolean;
}

export interface QuoteLineItem {
  readonly unitPriceMinor: number;
  readonly quantity: number;
  readonly weightGrams: number | null;
  readonly productType: 'PHYSICAL' | 'DIGITAL';
}

export interface OrderTotalsBreakdown {
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly shippingMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
}

const DEFAULT_RATE_MICROS: Readonly<Record<CurrencyCode, number>> = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
};

export function convertUsdMinorToCurrency(
  usdMinor: number,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>>,
): number {
  if (targetCurrency === 'USD') return usdMinor;
  const rateMicros = fxRates[targetCurrency] ?? DEFAULT_RATE_MICROS[targetCurrency];
  const converted =
    (BigInt(usdMinor) * BigInt(rateMicros) + BigInt(500_000)) / BigInt(1_000_000);
  const raw = Number(converted);
  if (targetCurrency === 'BDT' && raw >= 10_000) {
    return Math.round(raw / 1000) * 1000;
  }
  return raw;
}

export function isCouponApplicable(
  coupon: CouponRule,
  subtotalMinor: number,
  currencyCode: CurrencyCode,
  now: Date = new Date(),
): { valid: boolean; reason?: string } {
  if (!coupon.active) {
    return { valid: false, reason: 'COUPON_INACTIVE' };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
    return { valid: false, reason: 'COUPON_EXPIRED' };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, reason: 'COUPON_EXHAUSTED' };
  }
  if (subtotalMinor < coupon.minSubtotalMinor) {
    return { valid: false, reason: 'MIN_SUBTOTAL_NOT_MET' };
  }
  if (
    coupon.type === 'FIXED_MINOR' &&
    coupon.currencyCode !== null &&
    coupon.currencyCode !== currencyCode
  ) {
    return { valid: false, reason: 'CURRENCY_MISMATCH' };
  }
  return { valid: true };
}

export function calculateCouponDiscountMinor(
  subtotalMinor: number,
  coupon: CouponRule | null,
  currencyCode: CurrencyCode,
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>> = {},
  now: Date = new Date(),
): number {
  if (!coupon || subtotalMinor <= 0) {
    return 0;
  }
  const check = isCouponApplicable(coupon, subtotalMinor, currencyCode, now);
  if (!check.valid) {
    return 0;
  }

  if (coupon.type === 'PERCENTAGE') {
    const pct = Math.min(100, Math.max(0, coupon.value));
    const discount = Math.round((subtotalMinor * pct) / 100);
    return Math.min(subtotalMinor, discount);
  }

  const fixed =
    coupon.currencyCode === null && currencyCode !== 'USD'
      ? convertUsdMinorToCurrency(coupon.value, currencyCode, fxRates)
      : coupon.value;
  return Math.min(subtotalMinor, Math.max(0, fixed));
}

export function calculateShippingMinor(
  totalWeightGrams: number,
  hasPhysicalItems: boolean,
  zone: ShippingZoneRule | null,
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>>,
  targetCurrency: CurrencyCode,
): number {
  if (!hasPhysicalItems || !zone) {
    return 0;
  }
  const extraKg = Math.max(0, Math.ceil((totalWeightGrams - 500) / 1000));
  const usdMinor = zone.baseRateUsdMinor + extraKg * zone.perKgUsdMinor;
  return convertUsdMinorToCurrency(usdMinor, targetCurrency, fxRates);
}

export function calculateOrderTotals(input: {
  readonly items: readonly QuoteLineItem[];
  readonly coupon: CouponRule | null;
  readonly shippingZone: ShippingZoneRule | null;
  readonly fxRates: Readonly<Partial<Record<CurrencyCode, number>>>;
  readonly currencyCode: CurrencyCode;
}): OrderTotalsBreakdown {
  let subtotalMinor = 0;
  let totalWeightGrams = 0;
  let hasPhysicalItems = false;

  for (const item of input.items) {
    subtotalMinor += item.unitPriceMinor * item.quantity;
    if (item.productType === 'PHYSICAL') {
      hasPhysicalItems = true;
      totalWeightGrams += (item.weightGrams ?? 500) * item.quantity;
    }
  }

  const discountMinor = calculateCouponDiscountMinor(
    subtotalMinor,
    input.coupon,
    input.currencyCode,
    input.fxRates,
  );
  const shippingMinor = calculateShippingMinor(
    totalWeightGrams,
    hasPhysicalItems,
    input.shippingZone,
    input.fxRates,
    input.currencyCode,
  );
  const taxMinor = 0;
  const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor + taxMinor);

  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
  };
}
