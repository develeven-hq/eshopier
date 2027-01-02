import { describe, expect, it } from 'vitest';
import {
  assertShipmentTransition,
  canTransitionShipment,
  getCourierAdapter,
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

  it('produces properly prefixed sandbox consignments for all carriers when unconfigured', async () => {
    const req = {
      orderNumber: 'ESH-2027-000555',
      recipientName: 'Test Buyer',
      recipientPhone: '01700000000',
      recipientAddress: 'Banani, Dhaka',
      codAmountMinor: 0,
    };

    const stf = await getCourierAdapter('STEADFAST').createConsignment(req);
    const pth = await getCourierAdapter('PATHAO').createConsignment(req);
    const rdx = await getCourierAdapter('REDX').createConsignment(req);
    const glb = await getCourierAdapter('GLOBAL_GENERIC').createConsignment(req);

    expect(stf.trackingCode).toMatch(/^STF-\d{4}-\d{6}$/);
    expect(pth.trackingCode).toMatch(/^PTH-\d{4}-\d{6}$/);
    expect(rdx.trackingCode).toMatch(/^RDX-\d{4}-\d{6}$/);
    expect(glb.trackingCode).toMatch(/^GLB-\d{4}-\d{6}$/);
  });
});
