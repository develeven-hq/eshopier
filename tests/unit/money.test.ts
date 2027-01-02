import { describe, expect, it } from 'vitest';
import {
  convertMinorCurrency,
  formatMoney,
  fromMinorUnits,
  toMinorUnits,
  ValidationError,
} from '@/shared';

describe('money utilities', () => {
  it('converts major units to integer minor units accurately', () => {
    expect(toMinorUnits(49.99, 'USD')).toBe(4999);
    expect(toMinorUnits(16500, 'BDT')).toBe(1650000);
    expect(toMinorUnits(19.9, 'EUR')).toBe(1990);
    expect(toMinorUnits(0.1 + 0.2, 'GBP')).toBe(30);
  });

  it('converts integer minor units back to major units', () => {
    expect(fromMinorUnits(4999, 'USD')).toBe(49.99);
    expect(fromMinorUnits(1650000, 'BDT')).toBe(16500);
  });

  it('rejects non-integer minor unit amounts', () => {
    expect(() => fromMinorUnits(12.5, 'USD')).toThrow(ValidationError);
    expect(() => formatMoney({ amountMinor: 99.9, currency: 'BDT' })).toThrow(
      ValidationError,
    );
  });

  it('rejects non-finite major amounts', () => {
    expect(() => toMinorUnits(Number.NaN, 'USD')).toThrow(ValidationError);
    expect(() => toMinorUnits(Number.POSITIVE_INFINITY, 'BDT')).toThrow(
      ValidationError,
    );
  });

  it('formats all supported currencies in English and Bengali locales', () => {
    const usdEn = formatMoney({ amountMinor: 14900, currency: 'USD' }, 'en');
    const bdtEn = formatMoney({ amountMinor: 1650000, currency: 'BDT' }, 'en');
    const eurEn = formatMoney({ amountMinor: 13950, currency: 'EUR' }, 'en');
    const gbpEn = formatMoney({ amountMinor: 11900, currency: 'GBP' }, 'en');
    const bdtBn = formatMoney({ amountMinor: 1650000, currency: 'BDT' }, 'bn');

    expect(usdEn).toContain('149');
    expect(bdtEn).toContain('16,500');
    expect(eurEn).toContain('139.50');
    expect(gbpEn).toContain('119');
    expect(bdtBn).toContain('৳');
  });

  it('applies unified FX conversion and BDT rounding consistently across tiers', () => {
    const fx = { USD: 1_000_000, BDT: 120_000_000, EUR: 920_000, GBP: 790_000 };
    // $1.50 -> 180 BDT (18,000 paisa >= 10,000 paisa rounds to nearest 10 BDT = 1,000 paisa)
    expect(convertMinorCurrency(150, 'USD', 'BDT', fx)).toBe(18000);
    // $2.10 -> 252 BDT -> rounds consistently to 250 BDT (25,000 paisa)
    expect(convertMinorCurrency(210, 'USD', 'BDT', fx)).toBe(25000);
    // Same currency is a no-op
    expect(convertMinorCurrency(21900, 'USD', 'USD', fx)).toBe(21900);
    // USD -> EUR
    expect(convertMinorCurrency(10000, 'USD', 'EUR', fx)).toBe(9200);
  });
});
