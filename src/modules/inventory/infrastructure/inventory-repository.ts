import crypto from 'node:crypto';
import { and, eq, lt, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { inventoryItems, stockReservations } from '@/db/schema';
import { ConflictError } from '@/shared';
import { computeReservationExpiry } from '../domain/reservation-rules';
import type { ReserveItemInput } from '../schemas';

export async function reserveItemsAtomically(
  orderId: string,
  items: readonly ReserveItemInput[],
): Promise<{ expiresAt: Date }> {
  const db = getDb();
  const expiresAt = computeReservationExpiry();
  const acquired: Array<{ id: string; variantId: string; quantity: number }> = [];

  try {
    for (const item of items) {
      const updated = await db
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

      const id = `res_${crypto.randomUUID()}`;
      await db.insert(stockReservations).values({
        id,
        orderId,
        variantId: item.variantId,
        quantity: item.quantity,
        status: 'ACTIVE',
        expiresAt,
      });
      acquired.push({ id, variantId: item.variantId, quantity: item.quantity });
    }
    return { expiresAt };
  } catch (error) {
    // Compensate any reservations acquired earlier in this batch.
    for (const item of acquired) {
      await db
        .update(inventoryItems)
        .set({
          reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${item.quantity})`,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.variantId, item.variantId));
      await db
        .update(stockReservations)
        .set({ status: 'RELEASED', updatedAt: new Date() })
        .where(eq(stockReservations.id, item.id));
    }
    throw error;
  }
}

export async function consumeReservationsForOrder(orderId: string): Promise<void> {
  const db = getDb();
  const active = await db
    .select()
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.orderId, orderId),
        eq(stockReservations.status, 'ACTIVE'),
      ),
    );

  for (const res of active) {
    await db
      .update(inventoryItems)
      .set({
        onHand: sql`GREATEST(0, ${inventoryItems.onHand} - ${res.quantity})`,
        reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
        updatedAt: new Date(),
      })
      .where(eq(inventoryItems.variantId, res.variantId));

    await db
      .update(stockReservations)
      .set({ status: 'CONSUMED', updatedAt: new Date() })
      .where(eq(stockReservations.id, res.id));
  }
}

export async function releaseReservationsForOrder(
  orderId: string,
  reasonStatus: 'RELEASED' | 'EXPIRED' = 'RELEASED',
): Promise<number> {
  const db = getDb();
  const active = await db
    .select()
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.orderId, orderId),
        eq(stockReservations.status, 'ACTIVE'),
      ),
    );

  for (const res of active) {
    await db
      .update(inventoryItems)
      .set({
        reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
        updatedAt: new Date(),
      })
      .where(eq(inventoryItems.variantId, res.variantId));

    await db
      .update(stockReservations)
      .set({ status: reasonStatus, updatedAt: new Date() })
      .where(eq(stockReservations.id, res.id));
  }

  return active.length;
}

export async function sweepExpiredActiveReservations(): Promise<number> {
  const db = getDb();
  const expired = await db
    .select()
    .from(stockReservations)
    .where(
      and(
        eq(stockReservations.status, 'ACTIVE'),
        lt(stockReservations.expiresAt, new Date()),
      ),
    );

  for (const res of expired) {
    await db
      .update(inventoryItems)
      .set({
        reserved: sql`GREATEST(0, ${inventoryItems.reserved} - ${res.quantity})`,
        updatedAt: new Date(),
      })
      .where(eq(inventoryItems.variantId, res.variantId));

    await db
      .update(stockReservations)
      .set({ status: 'EXPIRED', updatedAt: new Date() })
      .where(eq(stockReservations.id, res.id));
  }

  return expired.length;
}
