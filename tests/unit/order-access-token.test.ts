import { describe, expect, it } from 'vitest';
import {
  createOrderAccessToken,
  verifyOrderAccessToken,
} from '@/shared';

const SECRET = 'unit-test-order-token-secret';

describe('order access tokens', () => {
  it('generates deterministic tokens normalized by order number and email casing', () => {
    const t1 = createOrderAccessToken('ESH-2027-123456', 'Buyer@Example.com', SECRET);
    const t2 = createOrderAccessToken(' esh-2027-123456 ', 'buyer@example.com ', SECRET);

    expect(t1).toBe(t2);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', t1, SECRET)).toBe(true);
    expect(verifyOrderAccessToken('esh-2027-123456', 'BUYER@example.com', t2, SECRET)).toBe(true);
  });

  it('rejects tampered tokens, wrong order numbers, wrong emails, and missing tokens', () => {
    const token = createOrderAccessToken('ESH-2027-123456', 'buyer@example.com', SECRET);

    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', `${token}x`, SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', 'invalid', SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-999999', 'buyer@example.com', token, SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'other@example.com', token, SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', null, SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', '', SECRET)).toBe(false);
    expect(verifyOrderAccessToken('ESH-2027-123456', 'buyer@example.com', token, 'other-secret')).toBe(false);
  });
});
