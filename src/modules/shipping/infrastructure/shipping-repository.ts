import crypto from 'node:crypto';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  fulfillmentGroups,
  orders,
  shipmentEvents,
  shipments,
} from '@/db/schema';
import { NotFoundError } from '@/shared';
import { assertShipmentTransition } from '../domain/shipment-state-machine';
import type { CourierProviderId, ShipmentStatus } from '../schemas';

export interface ShipmentEventView {
  readonly id: string;
  readonly status: ShipmentStatus;
  readonly location: string | null;
  readonly description: string;
  readonly occurredAt: string;
}

export interface ShipmentView {
  readonly id: string;
  readonly fulfillmentGroupId: string;
  readonly carrier: CourierProviderId;
  readonly trackingCode: string;
  readonly consignmentId: string | null;
  readonly status: ShipmentStatus;
  readonly estimatedDeliveryAt: string | null;
  readonly createdAt: string;
  readonly events: readonly ShipmentEventView[];
}

export interface PublicOrderTrackingView {
  readonly orderNumber: string;
  readonly orderStatus: string;
  readonly createdAt: string;
  readonly hasDigital: boolean;
  readonly hasPhysical: boolean;
  readonly shipments: readonly ShipmentView[];
}

async function hydrateShipment(row: typeof shipments.$inferSelect): Promise<ShipmentView> {
  const db = getDb();
  const events = await db
    .select()
    .from(shipmentEvents)
    .where(eq(shipmentEvents.shipmentId, row.id))
    .orderBy(asc(shipmentEvents.occurredAt));

  return {
    id: row.id,
    fulfillmentGroupId: row.fulfillmentGroupId,
    carrier: row.carrier,
    trackingCode: row.trackingCode,
    consignmentId: row.consignmentId,
    status: row.status,
    estimatedDeliveryAt: row.estimatedDeliveryAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    events: events.map((ev) => ({
      id: ev.id,
      status: ev.status,
      location: ev.location,
      description: ev.description,
      occurredAt: ev.occurredAt.toISOString(),
    })),
  };
}

export async function insertShipment(input: {
  readonly fulfillmentGroupId: string;
  readonly carrier: CourierProviderId;
  readonly trackingCode: string;
  readonly consignmentId: string;
  readonly estimatedDeliveryAt: Date;
  readonly location?: string | undefined;
}): Promise<ShipmentView> {
  const db = getDb();
  const shipmentId = `shp_${crypto.randomUUID()}`;
  const [created] = await db
    .insert(shipments)
    .values({
      id: shipmentId,
      fulfillmentGroupId: input.fulfillmentGroupId,
      carrier: input.carrier,
      trackingCode: input.trackingCode,
      consignmentId: input.consignmentId,
      status: 'LABEL_CREATED',
      estimatedDeliveryAt: input.estimatedDeliveryAt,
    })
    .returning();

  await db.insert(shipmentEvents).values({
    id: `sev_${crypto.randomUUID()}`,
    shipmentId,
    status: 'LABEL_CREATED',
    location: input.location ?? 'DevEleven Fulfillment Center, Dhaka',
    description: `Consignment created with ${input.carrier} (${input.trackingCode}).`,
    rawPayload: {},
  });

  await db
    .update(fulfillmentGroups)
    .set({ status: 'SHIPPED', updatedAt: new Date() })
    .where(eq(fulfillmentGroups.id, input.fulfillmentGroupId));

  if (!created) throw new Error('Failed to create shipment');
  return hydrateShipment(created);
}

export async function findOrderIdByFulfillmentGroupId(
  groupId: string,
): Promise<string | null> {
  const db = getDb();
  const [group] = await db
    .select({ orderId: fulfillmentGroups.orderId })
    .from(fulfillmentGroups)
    .where(eq(fulfillmentGroups.id, groupId))
    .limit(1);
  return group?.orderId ?? null;
}

export async function transitionShipmentStatus(input: {
  readonly shipmentId: string;
  readonly nextStatus: ShipmentStatus;
  readonly location?: string | undefined;
  readonly description: string;
  readonly rawPayload?: Record<string, unknown>;
}): Promise<ShipmentView> {
  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(shipments)
      .where(eq(shipments.id, input.shipmentId))
      .limit(1);

    if (!existing) {
      throw new NotFoundError(`Shipment ${input.shipmentId} not found`);
    }

    assertShipmentTransition(existing.status, input.nextStatus);

    const [updatedRow] = await tx
      .update(shipments)
      .set({ status: input.nextStatus, updatedAt: new Date() })
      .where(eq(shipments.id, input.shipmentId))
      .returning();

    await tx.insert(shipmentEvents).values({
      id: `sev_${crypto.randomUUID()}`,
      shipmentId: input.shipmentId,
      status: input.nextStatus,
      location: input.location ?? null,
      description: input.description,
      rawPayload: input.rawPayload ?? {},
    });

    if (input.nextStatus === 'DELIVERED') {
      await tx
        .update(fulfillmentGroups)
        .set({ status: 'DELIVERED', updatedAt: new Date() })
        .where(eq(fulfillmentGroups.id, existing.fulfillmentGroupId));
    }

    return updatedRow;
  });

  if (!updated) throw new NotFoundError('Shipment not found');
  return hydrateShipment(updated);
}

export async function findShipmentByTrackingCode(
  carrier: CourierProviderId,
  trackingCode: string,
) {
  const db = getDb();
  const rows = await db
    .select()
    .from(shipments)
    .where(eq(shipments.trackingCode, trackingCode));
  return rows.find((r) => r.carrier === carrier) ?? rows[0] ?? null;
}

export async function queryShipmentsByOrderId(
  orderId: string,
): Promise<ShipmentView[]> {
  const db = getDb();
  const groups = await db
    .select({ id: fulfillmentGroups.id })
    .from(fulfillmentGroups)
    .where(eq(fulfillmentGroups.orderId, orderId));

  if (groups.length === 0) {
    return [];
  }

  const groupIds = groups.map((g) => g.id);
  const shipmentRows = await db
    .select()
    .from(shipments)
    .where(inArray(shipments.fulfillmentGroupId, groupIds))
    .orderBy(desc(shipments.createdAt));

  if (shipmentRows.length === 0) {
    return [];
  }

  const shipmentIds = shipmentRows.map((s) => s.id);
  const eventRows = await db
    .select()
    .from(shipmentEvents)
    .where(inArray(shipmentEvents.shipmentId, shipmentIds))
    .orderBy(asc(shipmentEvents.occurredAt));

  const eventsByShipment = new Map<string, ShipmentEventView[]>();
  for (const ev of eventRows) {
    const list = eventsByShipment.get(ev.shipmentId) ?? [];
    list.push({
      id: ev.id,
      status: ev.status,
      location: ev.location,
      description: ev.description,
      occurredAt: ev.occurredAt.toISOString(),
    });
    eventsByShipment.set(ev.shipmentId, list);
  }

  return shipmentRows.map((row) => ({
    id: row.id,
    fulfillmentGroupId: row.fulfillmentGroupId,
    carrier: row.carrier,
    trackingCode: row.trackingCode,
    consignmentId: row.consignmentId,
    status: row.status,
    estimatedDeliveryAt: row.estimatedDeliveryAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    events: eventsByShipment.get(row.id) ?? [],
  }));
}

export async function queryPublicOrderTracking(
  orderNumber: string,
): Promise<PublicOrderTrackingView | null> {
  const db = getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
    .limit(1);

  if (!order) {
    return null;
  }

  const groups = await db
    .select()
    .from(fulfillmentGroups)
    .where(eq(fulfillmentGroups.orderId, order.id));

  const shipmentViews = await queryShipmentsByOrderId(order.id);
  return {
    orderNumber: order.orderNumber,
    orderStatus: order.status,
    createdAt: order.createdAt.toISOString(),
    hasDigital: groups.some((g) => g.type === 'DIGITAL'),
    hasPhysical: groups.some((g) => g.type === 'PHYSICAL'),
    shipments: shipmentViews,
  };
}
