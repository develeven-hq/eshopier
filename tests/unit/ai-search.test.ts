import { describe, expect, it } from 'vitest';
import {
  extractNaturalLanguageFilters,
  mergeReciprocalRankFusion,
} from '@/modules/ai';

describe('AI hybrid search & natural-language filter extraction', () => {
  it('extracts English price ceilings and product types', () => {
    const res = extractNaturalLanguageFilters('minimal desk keyboard under $250');
    expect(res.productType).toBe('PHYSICAL');
    expect(res.maxPriceMinor).toBe(25000);
    expect(res.currencyHint).toBe('USD');
  });

  it('extracts Bengali digits and digital asset hints', () => {
    const res = extractNaturalLanguageFilters('ডিজিটাল ইবুক ৫০০০ টাকার নিচে');
    expect(res.productType).toBe('DIGITAL');
    expect(res.maxPriceMinor).toBe(500000);
    expect(res.currencyHint).toBe('BDT');
  });

  it('ranks overlapping candidates higher using Reciprocal Rank Fusion', () => {
    const fused = mergeReciprocalRankFusion(
      ['a', 'b', 'c'],
      ['c', 'b', 'd'],
    );
    expect(fused.slice(0, 2)).toEqual(['c', 'b']);
    expect(fused).toContain('a');
    expect(fused).toContain('d');
  });
});
