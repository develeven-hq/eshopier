import { describe, expect, it } from 'vitest';
import {
  assertOrderTransition,
  canTransitionOrder,
  generateOrderNumber,
  planFulfillmentGroups,
} from '@/modules/orders';
import { ConflictError } from '@/shared';

describe('order state machine & fulfillment planning', () => {
  it('permits valid order transitions and rejects invalid ones', () => {
    expect(canTransitionOrder('PENDING_PAYMENT', 'PAID')).toBe(true);
    expect(canTransitionOrder('PENDING_PAYMENT', 'EXPIRED')).toBe(true);
    expect(canTransitionOrder('PAID', 'PROCESSING')).toBe(true);
    expect(canTransitionOrder('SHIPPED', 'DELIVERED')).toBe(true);
    expect(canTransitionOrder('DELIVERED', 'COMPLETED')).toBe(true);
    expect(canTransitionOrder('PAID', 'REFUND_REQUESTED')).toBe(true);
    expect(canTransitionOrder('REFUND_REQUESTED', 'REFUNDED')).toBe(true);
    expect(canTransitionOrder('PARTIALLY_REFUNDED', 'COMPLETED')).toBe(true);

    expect(canTransitionOrder('PENDING_PAYMENT', 'DELIVERED')).toBe(false);
    expect(canTransitionOrder('EXPIRED', 'PAID')).toBe(false);
    expect(canTransitionOrder('CANCELLED', 'PAID')).toBe(false);
    expect(() => assertOrderTransition('COMPLETED', 'PENDING_PAYMENT')).toThrow(
      ConflictError,
    );
  });

  it('splits mixed items into DIGITAL and PHYSICAL fulfillment groups', () => {
    expect(
      planFulfillmentGroups([{ productType: 'DIGITAL' }]),
    ).toEqual(['DIGITAL']);
    expect(
      planFulfillmentGroups([{ productType: 'PHYSICAL' }]),
    ).toEqual(['PHYSICAL']);
    expect(
      planFulfillmentGroups([
        { productType: 'PHYSICAL' },
        { productType: 'DIGITAL' },
      ]),
    ).toEqual(['DIGITAL', 'PHYSICAL']);
  });

  it('generates formatted order numbers', () => {
    const orderNo = generateOrderNumber(new Date('2026-12-28T00:00:00Z'), '123456');
    expect(orderNo).toBe('ESH-2026-123456');
  });
});
