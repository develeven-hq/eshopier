import { describe, expect, it } from 'vitest';
import { analyzeHybridCart, mergeCartQuantities } from '@/modules/cart';

describe('cart hybrid rules', () => {
  it('blocks COD on digital-only carts', () => {
    const analysis = analyzeHybridCart([
      { productType: 'DIGITAL', quantity: 2, weightGrams: null },
    ]);
    expect(analysis.isDigitalOnly).toBe(true);
    expect(analysis.isMixed).toBe(false);
    expect(analysis.isCodEligible).toBe(false);
    expect(analysis.codNote).toBe('NOT_ELIGIBLE_DIGITAL_ONLY');
    expect(analysis.totalWeightGrams).toBe(0);
    expect(analysis.itemCount).toBe(2);
  });

  it('allows COD on physical-only carts and computes total weight', () => {
    const analysis = analyzeHybridCart([
      { productType: 'PHYSICAL', quantity: 2, weightGrams: 1480 },
    ]);
    expect(analysis.isDigitalOnly).toBe(false);
    expect(analysis.isMixed).toBe(false);
    expect(analysis.isCodEligible).toBe(true);
    expect(analysis.codNote).toBe('ELIGIBLE');
    expect(analysis.totalWeightGrams).toBe(2960);
  });

  it('flags mixed carts as physical-portion COD eligible', () => {
    const analysis = analyzeHybridCart([
      { productType: 'PHYSICAL', quantity: 1, weightGrams: 500 },
      { productType: 'DIGITAL', quantity: 1, weightGrams: null },
    ]);
    expect(analysis.isMixed).toBe(true);
    expect(analysis.isCodEligible).toBe(true);
    expect(analysis.codNote).toBe('PHYSICAL_PORTION_ONLY');
    expect(analysis.totalWeightGrams).toBe(500);
  });

  it('merges guest and user carts deterministically with max cap', () => {
    const merged = mergeCartQuantities(
      [
        { variantId: 'v1', quantity: 2 },
        { variantId: 'v2', quantity: 18 },
      ],
      [
        { variantId: 'v1', quantity: 3 },
        { variantId: 'v2', quantity: 5 },
        { variantId: 'v3', quantity: 1 },
      ],
    );
    expect(merged).toEqual([
      { variantId: 'v1', quantity: 5 },
      { variantId: 'v2', quantity: 20 },
      { variantId: 'v3', quantity: 1 },
    ]);
  });
});
