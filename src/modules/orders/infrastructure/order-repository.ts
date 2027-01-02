import crypto from 'node:crypto';
import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  fulfillmentGroups,
  orderItems,
  orders,
  type AddressSnapshot,
} from '@/db/schema';
import { NotFoundError, type CurrencyCode } from '@/shared';
import {
  assertOrderTransition,
  generateOrderNumber,
  planFulfillmentGroups,
  type FulfillmentStatus,
  type FulfillmentType,
  type OrderStatus,
} from '../domain/order-state-machine';

export type OrderPaymentProvider =
  | 'STRIPE'
  | 'SSLCOMMERZ'
  | 'BKASH'
  | 'NAGAD'
  | 'COD'
  | 'SANDBOX_SHOWCASE';

export interface CreateOrderInput {
  readonly idempotencyKey: string;
  readonly userId: string | null;
  readonly customerEmail: string;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
  readonly fxRateMicrosSnapshot: number;
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly shippingMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly couponCode: string | null;
  readonly paymentProvider: OrderPaymentProvider;
  readonly shippingZoneCode: string | null;
  readonly addressSnapshot: AddressSnapshot | null;
  readonly notes: string | null;
  readonly items: readonly {
    readonly productId: string;
    readonly variantId: string;
    readonly skuSnapshot: string;
    readonly titleSnapshot: string;
    readonly variantNameSnapshot: string;
    readonly productType: FulfillmentType;
    readonly quantity: number;
    readonly unitPriceMinor: number;
    readonly lineTotalMinor: number;
  }[];
}

export interface OrderRecord {
  readonly id: string;
  readonly orderNumber: string;
  readonly idempotencyKey: string;
  readonly userId: string | null;
  readonly customerEmail: string;
  readonly status: OrderStatus;
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly shippingMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
  readonly couponCode: string | null;
  readonly paymentProvider: OrderPaymentProvider;
  readonly shippingZoneCode: string | null;
  readonly addressSnapshot: AddressSnapshot | null;
  readonly createdAt: string;
  readonly items: readonly {
    readonly id: string;
    readonly productId: string;
    readonly variantId: string;
    readonly skuSnapshot: string;
    readonly titleSnapshot: string;
    readonly variantNameSnapshot: string;
    readonly productType: FulfillmentType;
    readonly quantity: number;
    readonly unitPriceMinor: number;
    readonly lineTotalMinor: number;
  }[];
  readonly fulfillmentGroups: readonly {
    readonly id: string;
    readonly type: FulfillmentType;
    readonly status: FulfillmentStatus;
  }[];
}

export interface AdminOrderKpis {
  readonly totalOrders: number;
  readonly paidOrders: number;
  readonly pendingOrders: number;
  readonly revenueUsdCentsApprox: number;
}

function mapOrderRecord(
  orderRow: typeof orders.$inferSelect,
  itemRows: readonly (typeof orderItems.$inferSelect)[],
  groupRows: readonly (typeof fulfillmentGroups.$inferSelect)[],
): OrderRecord {
  return {
    id: orderRow.id,
    orderNumber: orderRow.orderNumber,
    idempotencyKey: orderRow.idempotencyKey,
    userId: orderRow.userId,
    customerEmail: orderRow.customerEmail,
    status: orderRow.status,
    locale: orderRow.locale,
    currencyCode: orderRow.currencyCode,
    subtotalMinor: orderRow.subtotalMinor,
    discountMinor: orderRow.discountMinor,
    shippingMinor: orderRow.shippingMinor,
    taxMinor: orderRow.taxMinor,
    totalMinor: orderRow.totalMinor,
    couponCode: orderRow.couponCode,
    paymentProvider: orderRow.paymentProvider,
    shippingZoneCode: orderRow.shippingZoneCode,
    addressSnapshot: orderRow.addressSnapshot,
    createdAt: orderRow.createdAt.toISOString(),
    items: itemRows.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      skuSnapshot: item.skuSnapshot,
      titleSnapshot: item.titleSnapshot,
      variantNameSnapshot: item.variantNameSnapshot,
      productType: item.productType,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineTotalMinor: item.lineTotalMinor,
    })),
    fulfillmentGroups: groupRows.map((g) => ({
      id: g.id,
      type: g.type,
      status: g.status,
    })),
  };
}

async function hydrateOrder(orderRow: typeof orders.$inferSelect): Promise<OrderRecord> {
  const [hydrated] = await hydrateOrders([orderRow]);
  if (!hydrated) {
    throw new Error('Failed to hydrate order row');
  }
  return hydrated;
}

async function hydrateOrders(
  orderRows: readonly (typeof orders.$inferSelect)[],
): Promise<OrderRecord[]> {
  if (orderRows.length === 0) {
    return [];
  }

  const db = getDb();
  const orderIds = orderRows.map((row) => row.id);
  const [itemRows, groupRows] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
    db
      .select()
      .from(fulfillmentGroups)
      .where(inArray(fulfillmentGroups.orderId, orderIds)),
  ]);

  const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const groupsByOrder = new Map<string, (typeof fulfillmentGroups.$inferSelect)[]>();
  for (const group of groupRows) {
    const list = groupsByOrder.get(group.orderId) ?? [];
    list.push(group);
    groupsByOrder.set(group.orderId, list);
  }

  return orderRows.map((row) =>
    mapOrderRecord(
      row,
      itemsByOrder.get(row.id) ?? [],
      groupsByOrder.get(row.id) ?? [],
    ),
  );
}

export async function insertOrderWithGroups(
  input: CreateOrderInput,
): Promise<OrderRecord> {
  const db = getDb();
  const orderId = `ord_${crypto.randomUUID()}`;
  const orderNumber = generateOrderNumber(
    new Date(),
    crypto.randomInt(100000, 999999).toString(),
  );

  const createdOrder = await db.transaction(async (tx) => {
    const [insertedOrder] = await tx
      .insert(orders)
      .values({
        id: orderId,
        orderNumber,
        idempotencyKey: input.idempotencyKey,
        userId: input.userId,
        customerEmail: input.customerEmail,
        status: 'PENDING_PAYMENT',
        locale: input.locale,
        currencyCode: input.currencyCode,
        fxRateMicrosSnapshot: input.fxRateMicrosSnapshot,
        subtotalMinor: input.subtotalMinor,
        discountMinor: input.discountMinor,
        shippingMinor: input.shippingMinor,
        taxMinor: input.taxMinor,
        totalMinor: input.totalMinor,
        couponCode: input.couponCode,
        paymentProvider: input.paymentProvider,
        shippingZoneCode: input.shippingZoneCode,
        addressSnapshot: input.addressSnapshot,
        notes: input.notes,
      })
      .returning();

    if (input.items.length > 0) {
      await tx.insert(orderItems).values(
        input.items.map((item) => ({
          id: `oi_${crypto.randomUUID()}`,
          orderId,
          productId: item.productId,
          variantId: item.variantId,
          skuSnapshot: item.skuSnapshot,
          titleSnapshot: item.titleSnapshot,
          variantNameSnapshot: item.variantNameSnapshot,
          productType: item.productType,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          lineTotalMinor: item.lineTotalMinor,
        })),
      );
    }

    const groupTypes = planFulfillmentGroups(input.items);
    if (groupTypes.length > 0) {
      await tx.insert(fulfillmentGroups).values(
        groupTypes.map((groupType) => ({
          id: `fg_${crypto.randomUUID()}`,
          orderId,
          type: groupType,
          status: 'PENDING' as const,
        })),
      );
    }

    return insertedOrder;
  });

  if (!createdOrder) {
    throw new Error('Failed to create order row');
  }
  return hydrateOrder(createdOrder);
}

export async function queryOrderByIdempotencyKey(
  key: string,
): Promise<OrderRecord | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(orders)
    .where(eq(orders.idempotencyKey, key))
    .limit(1);
  return row ? hydrateOrder(row) : null;
}

export async function queryOrderByNumber(
  orderNumber: string,
): Promise<OrderRecord | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);
  return row ? hydrateOrder(row) : null;
}

export async function queryOrderById(orderId: string): Promise<OrderRecord | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  return row ? hydrateOrder(row) : null;
}

export async function queryOrdersByUser(userId: string): Promise<OrderRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt));
  return hydrateOrders(rows);
}

export async function queryAdminOrders(limit = 50): Promise<OrderRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(limit);
  return hydrateOrders(rows);
}

export async function applyOrderTransition(
  orderId: string,
  nextStatus: OrderStatus,
): Promise<OrderRecord> {
  const db = getDb();
  const [current] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!current) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }

  assertOrderTransition(current.status, nextStatus);
  const [updated] = await db
    .update(orders)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(orders.id, orderId))
    .returning();

  if (!updated) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }
  return hydrateOrder(updated);
}

export async function setFulfillmentGroupStatus(
  groupId: string,
  status: FulfillmentStatus,
): Promise<void> {
  const db = getDb();
  await db
    .update(fulfillmentGroups)
    .set({ status, updatedAt: new Date() })
    .where(eq(fulfillmentGroups.id, groupId));
}

export async function attachGuestOrdersToUser(
  userId: string,
  email: string,
): Promise<number> {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const updated = await db
    .update(orders)
    .set({ userId, updatedAt: new Date() })
    .where(
      and(
        isNull(orders.userId),
        sql`lower(${orders.customerEmail}) = ${normalized}`,
      ),
    )
    .returning({ id: orders.id });
  return updated.length;
}

export async function queryAdminOrderKpis(): Promise<AdminOrderKpis> {
  const db = getDb();
  const [totalRow, paidRow, pendingRow, revenueRows] = await Promise.all([
    db.select({ total: count() }).from(orders),
    db
      .select({ total: count() })
      .from(orders)
      .where(
        inArray(orders.status, [
          'PAID',
          'COD_CONFIRMED',
          'PROCESSING',
          'PARTIALLY_SHIPPED',
          'SHIPPED',
          'DELIVERED',
          'COMPLETED',
        ]),
      ),
    db
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.status, 'PENDING_PAYMENT')),
    db
      .select({
        usdApprox: sql<number>`COALESCE(SUM(CASE WHEN ${orders.fxRateMicrosSnapshot} > 0 THEN (${orders.totalMinor}::bigint * 1000000) / ${orders.fxRateMicrosSnapshot} ELSE 0 END), 0)::int`,
      })
      .from(orders)
      .where(
        inArray(orders.status, [
          'PAID',
          'PROCESSING',
          'PARTIALLY_SHIPPED',
          'SHIPPED',
          'DELIVERED',
          'COMPLETED',
        ]),
      ),
  ]);

  return {
    totalOrders: totalRow[0]?.total ?? 0,
    paidOrders: paidRow[0]?.total ?? 0,
    pendingOrders: pendingRow[0]?.total ?? 0,
    revenueUsdCentsApprox: Number(revenueRows[0]?.usdApprox ?? 0),
  };
}
