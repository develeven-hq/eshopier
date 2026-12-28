import { ConflictError } from '@/shared';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'COD_CONFIRMED'
  | 'PROCESSING'
  | 'PARTIALLY_SHIPPED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REFUND_REQUESTED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED';

export type FulfillmentType = 'PHYSICAL' | 'DIGITAL';
export type FulfillmentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'FULFILLED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING_PAYMENT: ['PAID', 'COD_CONFIRMED', 'EXPIRED', 'CANCELLED'],
  PAID: ['PROCESSING', 'COMPLETED', 'REFUND_REQUESTED'],
  COD_CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED', 'REFUND_REQUESTED'],
  PARTIALLY_SHIPPED: ['SHIPPED', 'DELIVERED'],
  SHIPPED: ['DELIVERED', 'REFUND_REQUESTED'],
  DELIVERED: ['COMPLETED', 'REFUND_REQUESTED'],
  COMPLETED: [],
  EXPIRED: [],
  CANCELLED: [],
  REFUND_REQUESTED: ['PARTIALLY_REFUNDED', 'REFUNDED', 'PROCESSING'],
  PARTIALLY_REFUNDED: ['REFUNDED', 'COMPLETED'],
  REFUNDED: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  return ORDER_TRANSITIONS[from].includes(to);
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new ConflictError(`Invalid order transition from ${from} to ${to}`, {
      from,
      to,
    });
  }
}

export function planFulfillmentGroups(
  items: readonly { productType: FulfillmentType }[],
): FulfillmentType[] {
  const hasDigital = items.some((i) => i.productType === 'DIGITAL');
  const hasPhysical = items.some((i) => i.productType === 'PHYSICAL');
  const groups: FulfillmentType[] = [];
  if (hasDigital) groups.push('DIGITAL');
  if (hasPhysical) groups.push('PHYSICAL');
  return groups;
}

export function generateOrderNumber(
  now: Date = new Date(),
  randomSuffix?: string,
): string {
  const year = now.getUTCFullYear();
  const suffix = (
    randomSuffix ?? Math.floor(100000 + Math.random() * 899999).toString()
  ).slice(0, 6);
  return `ESH-${year}-${suffix}`;
}
