import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  settleOrderPaymentFailure,
  settleOrderPaymentSuccess,
} from '@/modules/checkout';
import {
  paymentProviderSchema,
  sandboxOutcomeSchema,
} from '@/modules/payments';
import { getLiveStoreConfig } from '@/modules/store-config';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const config = await getLiveStoreConfig();
    if (!config.sandboxPaymentsEnabled) {
      return NextResponse.json(
        { error: 'SANDBOX_DISABLED', message: 'Sandbox payment simulation is disabled.' },
        { status: 403 },
      );
    }

    const raw = (await request.json()) as Record<string, unknown>;
    const parsed = sandboxOutcomeSchema.parse(raw);
    const parsedProvider = paymentProviderSchema.safeParse(raw.provider);
    const provider = parsedProvider.success ? parsedProvider.data : 'SANDBOX_SHOWCASE';
    const eventId = `sbx_evt_${crypto.randomUUID()}`;

    const order =
      parsed.outcome === 'PAID'
        ? await settleOrderPaymentSuccess({
            orderNumber: parsed.orderNumber,
            provider,
            providerEventId: eventId,
            payload: { simulated: true },
          })
        : await settleOrderPaymentFailure({
            orderNumber: parsed.orderNumber,
            provider,
            providerEventId: eventId,
            payload: { simulated: true },
          });

    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
