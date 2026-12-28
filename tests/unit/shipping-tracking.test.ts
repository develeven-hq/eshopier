import { describe, expect, it } from 'vitest';
import {
  assertShipmentTransition,
  canTransitionShipment,
  normalizeCourierStatus,
} from '@/modules/shipping';
import { ConflictError } from '@/shared';

describe('shipping & courier tracking', () => {
  it('enforces valid shipment transitions', () => {
    expect(canTransitionShipment('LABEL_CREATED', 'IN_TRANSIT')).toBe(true);
    expect(canTransitionShipment('IN_TRANSIT', 'OUT_FOR_DELIVERY')).toBe(true);
    expect(canTransitionShipment('OUT_FOR_DELIVERY', 'DELIVERED')).toBe(true);
    expect(canTransitionShipment('DELIVERED', 'IN_TRANSIT')).toBe(false);
    expect(() => assertShipmentTransition('CANCELLED', 'DELIVERED')).toThrow(
      ConflictError,
    );
  });

  it('normalizes provider statuses across Steadfast, Pathao, and RedX', () => {
    expect(normalizeCourierStatus('STEADFAST', 'in_review')).toBe('PICKUP_REQUESTED');
    expect(normalizeCourierStatus('PATHAO', 'Delivery_Ongoing')).toBe('OUT_FOR_DELIVERY');
    expect(normalizeCourierStatus('PATHAO', 'Delivery_Failed')).toBe('DELIVERY_ATTEMPTED');
    expect(normalizeCourierStatus('REDX', 'picked-up')).toBe('IN_TRANSIT');
    expect(normalizeCourierStatus('REDX', 'delivered')).toBe('DELIVERED');
    expect(normalizeCourierStatus('GLOBAL_GENERIC', 'returned')).toBe('RETURNED');
  });
});
