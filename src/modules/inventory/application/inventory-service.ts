import {
  consumeReservationsForOrder,
  releaseReservationsForOrder,
  reserveItemsAtomically,
  restockOrderLineItems,
  sweepExpiredActiveReservations,
  type SweepReservationsResult,
} from '../infrastructure/inventory-repository';
import { reserveItemSchema, type ReserveItemInput } from '../schemas';

export async function reserveStockForOrder(
  orderId: string,
  items: readonly ReserveItemInput[],
): Promise<{ expiresAt: Date }> {
  const validated = items.map((item) => reserveItemSchema.parse(item));
  if (validated.length === 0) {
    return { expiresAt: new Date() };
  }
  return reserveItemsAtomically(orderId, validated);
}

export async function consumeOrderReservations(orderId: string): Promise<void> {
  return consumeReservationsForOrder(orderId);
}

export async function releaseOrderReservations(
  orderId: string,
  reasonStatus: 'RELEASED' | 'EXPIRED' = 'RELEASED',
): Promise<number> {
  return releaseReservationsForOrder(orderId, reasonStatus);
}

export async function sweepExpiredReservations(): Promise<SweepReservationsResult> {
  return sweepExpiredActiveReservations();
}

export async function restockOrderItems(
  items: readonly { readonly variantId: string; readonly quantity: number }[],
): Promise<void> {
  return restockOrderLineItems(items);
}
