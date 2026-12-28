import { ConflictError } from '@/shared';
import type { CourierProviderId, ShipmentStatus } from '../schemas';

const SHIPMENT_TRANSITIONS: Readonly<
  Record<ShipmentStatus, readonly ShipmentStatus[]>
> = {
  LABEL_CREATED: ['PICKUP_REQUESTED', 'IN_TRANSIT', 'CANCELLED'],
  PICKUP_REQUESTED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPTED', 'RETURN_TO_SENDER'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_ATTEMPTED', 'RETURN_TO_SENDER'],
  DELIVERY_ATTEMPTED: ['OUT_FOR_DELIVERY', 'RETURN_TO_SENDER'],
  RETURN_TO_SENDER: ['RETURNED'],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

export function canTransitionShipment(
  from: ShipmentStatus,
  to: ShipmentStatus,
): boolean {
  if (from === to) return true;
  return SHIPMENT_TRANSITIONS[from].includes(to);
}

export function assertShipmentTransition(
  from: ShipmentStatus,
  to: ShipmentStatus,
): void {
  if (!canTransitionShipment(from, to)) {
    throw new ConflictError(
      `Invalid shipment transition from ${from} to ${to}`,
      { from, to },
    );
  }
}

export function normalizeCourierStatus(
  carrier: CourierProviderId,
  rawStatus: string,
): ShipmentStatus {
  const key = rawStatus.trim().toLowerCase().replace(/[\s-]+/g, '_');

  const commonMap: Readonly<Record<string, ShipmentStatus>> = {
    label_created: 'LABEL_CREATED',
    pending: 'PICKUP_REQUESTED',
    pickup_requested: 'PICKUP_REQUESTED',
    pickup_pending: 'PICKUP_REQUESTED',
    picked: 'IN_TRANSIT',
    picked_up: 'IN_TRANSIT',
    in_review: 'PICKUP_REQUESTED',
    in_transit: 'IN_TRANSIT',
    sorting: 'IN_TRANSIT',
    at_hub: 'IN_TRANSIT',
    out_for_delivery: 'OUT_FOR_DELIVERY',
    delivery_ongoing: 'OUT_FOR_DELIVERY',
    delivered: 'DELIVERED',
    partial_delivered: 'DELIVERED',
    hold: 'DELIVERY_ATTEMPTED',
    delivery_attempted: 'DELIVERY_ATTEMPTED',
    return: 'RETURN_TO_SENDER',
    return_to_sender: 'RETURN_TO_SENDER',
    returned: 'RETURNED',
    cancelled: 'CANCELLED',
  };

  if (carrier === 'STEADFAST' && key === 'unknown_approval_pending') {
    return 'PICKUP_REQUESTED';
  }
  if (carrier === 'PATHAO' && key === 'delivery_failed') {
    return 'DELIVERY_ATTEMPTED';
  }
  if (carrier === 'REDX' && key === 'delivery_in_progress') {
    return 'OUT_FOR_DELIVERY';
  }

  return commonMap[key] ?? 'IN_TRANSIT';
}
