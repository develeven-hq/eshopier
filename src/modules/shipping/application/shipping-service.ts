import { getOrderById, transitionOrderStatus } from '@/modules/orders';
import { NotFoundError } from '@/shared';
import { normalizeCourierStatus } from '../domain/shipment-state-machine';
import { getCourierAdapter } from '../infrastructure/adapters/courier-adapters';
import {
  findOrderIdByFulfillmentGroupId,
  findShipmentByTrackingCode,
  insertShipment,
  queryPublicOrderTracking,
  queryShipmentsByOrderId,
  transitionShipmentStatus,
  type PublicOrderTrackingView,
  type ShipmentView,
} from '../infrastructure/shipping-repository';
import {
  advanceShipmentSchema,
  courierWebhookSchema,
  createShipmentSchema,
  type CourierProviderId,
} from '../schemas';

export async function dispatchOrderShipment(input: {
  readonly orderId: string;
  readonly fulfillmentGroupId: string;
  readonly carrier: CourierProviderId;
  readonly location?: string | undefined;
}): Promise<ShipmentView> {
  const parsed = createShipmentSchema.parse(input);
  const order = await getOrderById(parsed.orderId);
  if (!order) {
    throw new NotFoundError('Order not found');
  }

  const addr = order.addressSnapshot;
  const adapter = getCourierAdapter(parsed.carrier);
  const consignment = await adapter.createConsignment({
    orderNumber: order.orderNumber,
    recipientName: addr?.fullName ?? 'Recipient',
    recipientPhone: addr?.phone ?? '',
    recipientAddress: addr
      ? `${addr.line1}, ${addr.city}, ${addr.country}`
      : 'Dhaka, Bangladesh',
    codAmountMinor: order.paymentProvider === 'COD' ? order.totalMinor : 0,
  });

  const estimatedDeliveryAt = new Date(
    Date.now() + consignment.estimatedDays * 86_400_000,
  );
  const shipment = await insertShipment({
    fulfillmentGroupId: parsed.fulfillmentGroupId,
    carrier: parsed.carrier,
    trackingCode: consignment.trackingCode,
    consignmentId: consignment.consignmentId,
    estimatedDeliveryAt,
    location: parsed.location,
  });

  if (order.status === 'PROCESSING' || order.status === 'COD_CONFIRMED' || order.status === 'PAID') {
    await transitionOrderStatus(order.id, 'SHIPPED');
  }

  return shipment;
}

async function syncOrderOnShipmentDelivered(
  fulfillmentGroupId: string,
): Promise<void> {
  const orderId = await findOrderIdByFulfillmentGroupId(fulfillmentGroupId);
  if (!orderId) return;

  const order = await getOrderById(orderId);
  if (!order) return;

  let currentStatus = order.status;
  if (currentStatus === 'SHIPPED' || currentStatus === 'PARTIALLY_SHIPPED') {
    const delivered = await transitionOrderStatus(order.id, 'DELIVERED');
    currentStatus = delivered.status;
  }

  const allGroupsDone = order.fulfillmentGroups.every(
    (g) => g.status === 'FULFILLED' || g.status === 'DELIVERED',
  );
  if (currentStatus === 'DELIVERED' && allGroupsDone) {
    await transitionOrderStatus(order.id, 'COMPLETED');
  }
}

export async function advanceShipmentTracking(input: {
  readonly shipmentId: string;
  readonly nextStatus: Parameters<typeof transitionShipmentStatus>[0]['nextStatus'];
  readonly location?: string | undefined;
  readonly description: string;
}): Promise<ShipmentView> {
  const parsed = advanceShipmentSchema.parse(input);
  const updated = await transitionShipmentStatus({
    shipmentId: parsed.shipmentId,
    nextStatus: parsed.nextStatus,
    location: parsed.location,
    description: parsed.description,
  });
  if (updated.status === 'DELIVERED') {
    await syncOrderOnShipmentDelivered(updated.fulfillmentGroupId);
  }
  return updated;
}

export async function ingestCourierWebhook(
  carrier: CourierProviderId,
  rawPayload: Record<string, unknown>,
): Promise<ShipmentView> {
  const parsed = courierWebhookSchema.parse(rawPayload);
  const existing = await findShipmentByTrackingCode(carrier, parsed.trackingCode);
  if (!existing) {
    throw new NotFoundError(`Tracking code ${parsed.trackingCode} not found`);
  }
  const normalized = normalizeCourierStatus(carrier, parsed.status);
  const updated = await transitionShipmentStatus({
    shipmentId: existing.id,
    nextStatus: normalized,
    location: parsed.location,
    description: parsed.description ?? `Carrier update (${carrier}): ${parsed.status}`,
    rawPayload,
  });
  if (updated.status === 'DELIVERED') {
    await syncOrderOnShipmentDelivered(updated.fulfillmentGroupId);
  }
  return updated;
}

export async function getPublicOrderTracking(
  orderNumber: string,
): Promise<PublicOrderTrackingView | null> {
  return queryPublicOrderTracking(orderNumber);
}

export async function listOrderShipments(
  orderId: string,
): Promise<ShipmentView[]> {
  return queryShipmentsByOrderId(orderId);
}
