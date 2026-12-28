import { describe, expect, it } from 'vitest';
import {
  computeStockStatus,
  resolveVariantPrice,
  type VariantPriceEntry,
} from '@/modules/catalog';
import { parseCurrencyCookie } from '@/shared';

const FX_RATES = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
} as const;

describe('catalog pricing & stock helpers', () => {
  it('prefers explicit per-currency SKU price over FX conversion', () => {
    const prices: VariantPriceEntry[] = [
      { currencyCode: 'USD', amountMinor: 21900, compareAtMinor: 24900 },
      { currencyCode: 'BDT', amountMinor: 2499000, compareAtMinor: 2799000 },
    ];

    const resolved = resolveVariantPrice(prices, FX_RATES, 'BDT');
    expect(resolved.source).toBe('explicit');
    expect(resolved.price).toEqual({ amountMinor: 2499000, currency: 'BDT' });
    expect(resolved.compareAtPrice).toEqual({
      amountMinor: 2799000,
      currency: 'BDT',
    });
  });

  it('falls back to integer FX conversion with clean BDT rounding', () => {
    const prices: VariantPriceEntry[] = [
      { currencyCode: 'USD', amountMinor: 10000, compareAtMinor: null },
    ];

    const resolvedBdt = resolveVariantPrice(prices, FX_RATES, 'BDT');
    expect(resolvedBdt.source).toBe('fx_converted');
    expect(resolvedBdt.price).toEqual({ amountMinor: 1200000, currency: 'BDT' });

    const resolvedEur = resolveVariantPrice(prices, FX_RATES, 'EUR');
    expect(resolvedEur.source).toBe('fx_converted');
    expect(resolvedEur.price).toEqual({ amountMinor: 9200, currency: 'EUR' });
  });

  it('computes stock status accurately for physical and digital SKUs', () => {
    expect(computeStockStatus('DIGITAL', 0, 0)).toBe('INSTANT_DIGITAL');
    expect(computeStockStatus('PHYSICAL', 10, 0)).toBe('IN_STOCK');
    expect(computeStockStatus('PHYSICAL', 10, 5)).toBe('LOW_STOCK');
    expect(computeStockStatus('PHYSICAL', 10, 10)).toBe('OUT_OF_STOCK');
  });

  it('parses currency cookies safely with fallback', () => {
    expect(parseCurrencyCookie('bdt')).toBe('BDT');
    expect(parseCurrencyCookie('EUR')).toBe('EUR');
    expect(parseCurrencyCookie('JPY', 'USD')).toBe('USD');
    expect(parseCurrencyCookie(undefined, 'GBP')).toBe('GBP');
  });
});
