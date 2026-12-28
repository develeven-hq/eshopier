import { describe, expect, it } from 'vitest';
import {
  calculateCouponDiscountMinor,
  calculateOrderTotals,
  calculateShippingMinor,
  type CouponRule,
  type ShippingZoneRule,
} from '@/modules/pricing';

const FX = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
};

const DHAKA_ZONE: ShippingZoneRule = {
  code: 'BD_DHAKA',
  nameEn: 'Dhaka Metro',
  nameBn: 'ঢাকা মেট্রো',
  baseRateUsdMinor: 100, // $1.00
  perKgUsdMinor: 50, // $0.50/kg
  estimatedDaysMin: 1,
  estimatedDaysMax: 2,
  active: true,
};

const PCT_COUPON: CouponRule = {
  code: 'WELCOME10',
  type: 'PERCENTAGE',
  value: 10,
  currencyCode: null,
  minSubtotalMinor: 5000,
  maxUses: null,
  usedCount: 0,
  active: true,
  expiresAt: null,
};

const FIXED_USD_COUPON: CouponRule = {
  code: 'SAVE20USD',
  type: 'FIXED_MINOR',
  value: 2000,
  currencyCode: 'USD',
  minSubtotalMinor: 10000,
  maxUses: 100,
  usedCount: 10,
  active: true,
  expiresAt: null,
};

describe('pricing engine', () => {
  it('applies percentage coupons and rejects below minimum subtotal', () => {
    expect(calculateCouponDiscountMinor(10000, PCT_COUPON, 'USD', FX)).toBe(1000);
    expect(calculateCouponDiscountMinor(4000, PCT_COUPON, 'USD', FX)).toBe(0);
  });

  it('rejects fixed-currency coupons on mismatched currencies', () => {
    expect(calculateCouponDiscountMinor(20000, FIXED_USD_COUPON, 'USD', FX)).toBe(2000);
    expect(calculateCouponDiscountMinor(2000000, FIXED_USD_COUPON, 'BDT', FX)).toBe(0);
  });

  it('charges zero shipping for digital-only carts and weight-based shipping for physical carts', () => {
    expect(calculateShippingMinor(0, false, DHAKA_ZONE, FX, 'USD')).toBe(0);
    expect(calculateShippingMinor(500, true, DHAKA_ZONE, FX, 'USD')).toBe(100);
    expect(calculateShippingMinor(1500, true, DHAKA_ZONE, FX, 'USD')).toBe(150);
    expect(calculateShippingMinor(1500, true, DHAKA_ZONE, FX, 'BDT')).toBe(18000);
  });

  it('computes full integer minor-unit order totals cleanly', () => {
    const totals = calculateOrderTotals({
      items: [
        { unitPriceMinor: 21900, quantity: 1, weightGrams: 1480, productType: 'PHYSICAL' },
        { unitPriceMinor: 6900, quantity: 1, weightGrams: null, productType: 'DIGITAL' },
      ],
      coupon: PCT_COUPON,
      shippingZone: DHAKA_ZONE,
      fxRates: FX,
      currencyCode: 'USD',
    });

    expect(totals.subtotalMinor).toBe(28800);
    expect(totals.discountMinor).toBe(2880);
    expect(totals.shippingMinor).toBe(150);
    expect(totals.totalMinor).toBe(26070);
  });
});
