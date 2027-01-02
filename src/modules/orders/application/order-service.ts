import type {
  FulfillmentStatus,
  OrderStatus,
} from '../domain/order-state-machine';
import {
  applyOrderTransition,
  attachGuestOrdersToUser,
  insertOrderWithGroups,
  queryAdminOrderKpis,
  queryAdminOrders,
  queryOrderById,
  queryOrderByIdempotencyKey,
  queryOrderByNumber,
  queryOrdersByUser,
  setFulfillmentGroupStatus,
  type AdminOrderKpis,
  type CreateOrderInput,
  type OrderRecord,
} from '../infrastructure/order-repository';

export async function createOrderRecord(
  input: CreateOrderInput,
): Promise<OrderRecord> {
  return insertOrderWithGroups(input);
}

export async function findOrderByIdempotencyKey(
  key: string,
): Promise<OrderRecord | null> {
  return queryOrderByIdempotencyKey(key);
}

export async function getOrderByNumber(
  orderNumber: string,
): Promise<OrderRecord | null> {
  return queryOrderByNumber(orderNumber);
}

export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  return queryOrderById(orderId);
}

export async function listUserOrders(userId: string): Promise<OrderRecord[]> {
  return queryOrdersByUser(userId);
}

export async function listAdminOrders(limit = 50): Promise<OrderRecord[]> {
  return queryAdminOrders(limit);
}

export async function transitionOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
): Promise<OrderRecord> {
  return applyOrderTransition(orderId, nextStatus);
}

export async function updateFulfillmentGroupStatus(
  groupId: string,
  status: FulfillmentStatus,
): Promise<void> {
  return setFulfillmentGroupStatus(groupId, status);
}

export async function claimGuestOrdersForUser(
  userId: string,
  email: string,
): Promise<number> {
  return attachGuestOrdersToUser(userId, email);
}

export async function getAdminOrderKpis(): Promise<AdminOrderKpis> {
  return queryAdminOrderKpis();
}
