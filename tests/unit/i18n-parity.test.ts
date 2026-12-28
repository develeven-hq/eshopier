import { describe, expect, it } from 'vitest';
import bnMessages from '../../messages/bn.json';
import enMessages from '../../messages/en.json';

function flattenKeys(
  obj: Record<string, unknown>,
  prefix = '',
): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      entries.push(...flattenKeys(value as Record<string, unknown>, fullKey));
    } else {
      entries.push([fullKey, value]);
    }
  }
  return entries;
}

describe('i18n message dictionary parity', () => {
  it('has identical keys and non-empty string values in en.json and bn.json', () => {
    const enEntries = flattenKeys(enMessages);
    const bnEntries = flattenKeys(bnMessages);

    const enKeys = enEntries.map(([k]) => k).sort();
    const bnKeys = bnEntries.map(([k]) => k).sort();

    expect(bnKeys).toEqual(enKeys);

    for (const [key, value] of enEntries) {
      expect(typeof value, `en:${key}`).toBe('string');
      expect((value as string).trim().length, `en:${key} empty`).toBeGreaterThan(0);
    }

    for (const [key, value] of bnEntries) {
      expect(typeof value, `bn:${key}`).toBe('string');
      expect((value as string).trim().length, `bn:${key} empty`).toBeGreaterThan(0);
    }
  });
});
