import crypto from 'node:crypto';
import { and, eq, lt, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { inventoryItems, stockReservations } from '@/db/schema';
import { ConflictError } from '@/shared';
import { computeReservationExpiry } from '../domain/reservation-rules';
import type { ReserveItemInput } from '../schemas';

export interface SweepReservationsResult {
  readonly releasedCount: number;
  readonly expiredOrderIds: readonly string[];
}

export async function reserveItemsAtomically(
  orderId: string,
  items: readonly ReserveItemInput[],
): Promise<{ expiresAt: Date }> {
  const db = getDb();
  const expiresAt = computeReservationExpiry();

  await db.transaction(async (tx) => {
    for (const item of items) {
      const updated = await tx
        .update(inventoryItems)
        .set({
          reserved: sql`${inventoryItems.reserved} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(inventoryItems.variantId, item.variantId),
            sql`(${inventoryItems.onHand} - ${inventoryItems.reserved}) >= ${item.quantity}`,
          ),
        )
        .returning({ variantId: inventoryItems.variantId });

      if (updated.length === 0) {
        throw new ConflictError(
          `Insufficient stock available for variant ${item.variantId}`,
          { variantId: item.variantId, requested: item.quantity },
        );
      }

      await tx.insert(stockReservations).values({
        id: `res_${crypto.randomUUID()}`,
        orderId,
        variantId: item.variantId,
        quantity: item.quantity,
        status: 'ACTIVE',
        expiresAt,
      });
    }
  });

  return { expiresAt };
}

export async function consumeReservationsForOrder(orderId: string): Promise<void> {
  const db = getDb();

  await db.transaction(async (tx) => {
    // Atomically transition ACTIVE rows first so concurrent webhooks never double-decrement.
    const claimed = await tx
      .update(stockReservations)
      .set({ status: 'CONSUMED', updatedAt: new Date() })
      .where(
        and(
          eq(stockReservations.orderId, orderId),
          eq(stockReservations.status, 'ACTIVE'),
        ),
      )
      .returning({
        variantId: stockReservations.variantId,
        quantity: stockReservations.quantity,
      });

    for (const res of claimed) {
      await tx
        .update(inventoryItems)
        .set({
          onHand: sql`GREATEST(0, ${inventoryItems.onHand} - ${res.quantity})`,
          reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.variantId, res.variantId));
    }
  });
}

export async function releaseReservationsForOrder(
  orderId: string,
  reasonStatus: 'RELEASED' | 'EXPIRED' = 'RELEASED',
): Promise<number> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const claimed = await tx
      .update(stockReservations)
      .set({ status: reasonStatus, updatedAt: new Date() })
      .where(
        and(
          eq(stockReservations.orderId, orderId),
          eq(stockReservations.status, 'ACTIVE'),
        ),
      )
      .returning({
        variantId: stockReservations.variantId,
        quantity: stockReservations.quantity,
      });

    for (const res of claimed) {
      await tx
        .update(inventoryItems)
        .set({
          reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.variantId, res.variantId));
    }

    return claimed.length;
  });
}

export async function sweepExpiredActiveReservations(): Promise<SweepReservationsResult> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const claimed = await tx
      .update(stockReservations)
      .set({ status: 'EXPIRED', updatedAt: new Date() })
      .where(
        and(
          eq(stockReservations.status, 'ACTIVE'),
          lt(stockReservations.expiresAt, new Date()),
        ),
      )
      .returning({
        orderId: stockReservations.orderId,
        variantId: stockReservations.variantId,
        quantity: stockReservations.quantity,
      });

    const expiredOrderIds = new Set<string>();
    for (const res of claimed) {
      expiredOrderIds.add(res.orderId);
      await tx
        .update(inventoryItems)
        .set({
          reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.variantId, res.variantId));
    }

    return {
      releasedCount: claimed.length,
      expiredOrderIds: Array.from(expiredOrderIds),
    };
  });
}

export async function restockOrderLineItems(
  items: readonly { readonly variantId: string; readonly quantity: number }[],
): Promise<void> {
  if (items.length === 0) return;
  const db = getDb();

  await db.transaction(async (tx) => {
    for (const item of items) {
      if (item.quantity <= 0) continue;
      await tx
        .update(inventoryItems)
        .set({
          onHand: sql`${inventoryItems.onHand} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.variantId, item.variantId));
    }
  });
}
