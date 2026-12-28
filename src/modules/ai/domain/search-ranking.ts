import type { CurrencyCode } from '@/shared';

export interface ExtractedSearchFilters {
  readonly cleanedQuery: string;
  readonly productType: 'ALL' | 'PHYSICAL' | 'DIGITAL';
  readonly maxPriceMinor: number | null;
  readonly currencyHint: CurrencyCode | null;
}

const DIGITAL_HINTS = [
  'digital',
  'download',
  'ui kit',
  'figma',
  'lut',
  'preset',
  'ebook',
  'manual',
  'guide',
  'pdf',
  'license',
  'ডিজিটাল',
  'ইবুক',
  'গাইড',
  'ফিগমা',
];

const PHYSICAL_HINTS = [
  'keyboard',
  'monitor',
  'speaker',
  'lamp',
  'desk mat',
  'felt',
  'headphone',
  'aluminum',
  'hardware',
  'কিবোর্ড',
  'স্পিকার',
  'ল্যাম্প',
  'হেডফোন',
  'হার্ডওয়্যার',
];

function normalizeBengaliDigits(input: string): string {
  const digits = '০১২৩৪৫৬৭৮৯';
  return input.replace(/[০-৯]/g, (ch) => {
    const idx = digits.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function extractNaturalLanguageFilters(
  rawQuery: string,
): ExtractedSearchFilters {
  const normalized = normalizeBengaliDigits(rawQuery.trim().toLowerCase());
  let maxPriceMinor: number | null = null;
  let currencyHint: CurrencyCode | null = null;

  const pricePatterns = [
    /(?:under|below|max|less than)\s*(৳|\$|€|£|bdt|tk)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(bdt|tk|taka|টাকার?|usd|eur|gbp|\$|€|£)?/i,
    /(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(bdt|tk|টাকার?|usd|eur|gbp)?\s*(?:এর নিচে|নিচে)/i,
  ];

  let cleaned = normalized;
  for (let i = 0; i < pricePatterns.length; i += 1) {
    const match = normalized.match(pricePatterns[i]!);
    if (!match) continue;
    const isPrefixPattern = i === 0;
    const numRaw = isPrefixPattern ? match[2] : match[1];
    const unitRaw = isPrefixPattern
      ? (match[1] ?? match[3] ?? '')
      : (match[2] ?? '');

    if (numRaw) {
      const numeric = Number(numRaw.replace(/,/g, ''));
      if (Number.isFinite(numeric) && numeric > 0) {
        maxPriceMinor = Math.round(numeric * 100);
        const unit = unitRaw.toLowerCase();
        if (
          match[0].includes('৳') ||
          ['bdt', 'tk', 'taka', 'টাকা', 'টাকার'].includes(unit)
        ) {
          currencyHint = 'BDT';
        } else if (unit === '€' || unit === 'eur') {
          currencyHint = 'EUR';
        } else if (unit === '£' || unit === 'gbp') {
          currencyHint = 'GBP';
        } else if (unit === '$' || unit === 'usd') {
          currencyHint = 'USD';
        }
        cleaned = cleaned.replace(match[0], ' ');
        break;
      }
    }
  }

  let productType: 'ALL' | 'PHYSICAL' | 'DIGITAL' = 'ALL';
  if (DIGITAL_HINTS.some((hint) => normalized.includes(hint))) {
    productType = 'DIGITAL';
  } else if (PHYSICAL_HINTS.some((hint) => normalized.includes(hint))) {
    productType = 'PHYSICAL';
  }

  cleaned = cleaned
    .replace(/\b(under|below|for|with|and|the|a|an|in|of|to|gift|best|minimal|show|me|find)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    cleanedQuery: cleaned,
    productType,
    maxPriceMinor,
    currencyHint,
  };
}

export function tokenizeForSearch(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 2);
}

export function scoreTokenSimilarity(
  queryTokens: readonly string[],
  documentText: string,
): number {
  if (queryTokens.length === 0) return 0;
  const docLower = documentText.toLowerCase();
  let score = 0;
  for (const token of queryTokens) {
    if (docLower.includes(token)) {
      score += 1;
    } else if (token.length >= 4 && docLower.includes(token.slice(0, 3))) {
      score += 0.35;
    }
  }
  return score / queryTokens.length;
}

export function mergeReciprocalRankFusion(
  lexicalIds: readonly string[],
  semanticIds: readonly string[],
  k = 60,
): string[] {
  const scores = new Map<string, number>();

  lexicalIds.forEach((id, index) => {
    scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
  });
  semanticIds.forEach((id, index) => {
    scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
  });

  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}
