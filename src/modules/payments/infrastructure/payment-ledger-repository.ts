import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { paymentTransactions } from '@/db/schema';
import type { CurrencyCode } from '@/shared';
import type { PaymentProviderId, PaymentTxType } from '../domain/payment-gateway';

export interface PaymentTransactionRecord {
  readonly id: string;
  readonly orderId: string;
  readonly provider: PaymentProviderId;
  readonly providerEventId: string;
  readonly type: PaymentTxType;
  readonly amountMinor: number;
  readonly currencyCode: CurrencyCode;
  readonly createdAt: string;
}

export async function insertPaymentTransaction(input: {
  readonly orderId: string;
  readonly provider: PaymentProviderId;
  readonly providerEventId: string;
  readonly type: PaymentTxType;
  readonly amountMinor: number;
  readonly currencyCode: CurrencyCode;
  readonly payload?: Record<string, unknown>;
}): Promise<{ inserted: boolean }> {
  const db = getDb();
  const rows = await db
    .insert(paymentTransactions)
    .values({
      id: `ptx_${crypto.randomUUID()}`,
      orderId: input.orderId,
      provider: input.provider,
      providerEventId: input.providerEventId,
      type: input.type,
      amountMinor: input.amountMinor,
      currencyCode: input.currencyCode,
      payload: input.payload ?? {},
    })
    .onConflictDoNothing({
      target: [paymentTransactions.provider, paymentTransactions.providerEventId],
    })
    .returning({ id: paymentTransactions.id });

  return { inserted: rows.length > 0 };
}

export async function queryOrderPaymentTransactions(
  orderId: string,
): Promise<PaymentTransactionRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.orderId, orderId))
    .orderBy(desc(paymentTransactions.createdAt));

  return rows.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    provider: row.provider,
    providerEventId: row.providerEventId,
    type: row.type,
    amountMinor: row.amountMinor,
    currencyCode: row.currencyCode,
    createdAt: row.createdAt.toISOString(),
  }));
}
