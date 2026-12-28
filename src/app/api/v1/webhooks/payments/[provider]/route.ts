import { NextResponse } from 'next/server';
import {
  settleOrderPaymentFailure,
  settleOrderPaymentSuccess,
} from '@/modules/checkout';
import {
  paymentProviderSchema,
  verifyProviderWebhook,
} from '@/modules/payments';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { provider: rawProvider } = await context.params;
    const provider = paymentProviderSchema.parse(rawProvider.toUpperCase());
    const rawBody = await request.text();
    const verification = await verifyProviderWebhook(
      provider,
      rawBody,
      request.headers,
    );

    if (!verification.valid) {
      return NextResponse.json(
        { error: 'INVALID_SIGNATURE', message: 'Webhook signature verification failed.' },
        { status: 401 },
      );
    }

    if (!verification.orderNumber || verification.outcome === 'IGNORED') {
      return NextResponse.json({ received: true, action: 'ignored' });
    }

    if (verification.outcome === 'PAID') {
      await settleOrderPaymentSuccess({
        orderNumber: verification.orderNumber,
        provider,
        providerEventId: verification.eventId,
        payload: verification.payload,
      });
    } else {
      await settleOrderPaymentFailure({
        orderNumber: verification.orderNumber,
        provider,
        providerEventId: verification.eventId,
        payload: verification.payload,
      });
    }

    return NextResponse.json({ received: true, action: verification.outcome });
  } catch (error) {
    return handleApiError(error);
  }
}
