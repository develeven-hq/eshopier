import { NextResponse } from 'next/server';
import {
  courierProviderSchema,
  ingestCourierWebhook,
  verifyCourierWebhookRequest,
} from '@/modules/shipping';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function POST(
  request: Request,
  context: { params: Promise<{ carrier: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { carrier: rawCarrier } = await context.params;
    const carrier = courierProviderSchema.parse(rawCarrier.toUpperCase());
    const rawBody = await request.text();

    if (!verifyCourierWebhookRequest(carrier, rawBody, request.headers)) {
      return NextResponse.json(
        {
          error: 'INVALID_SIGNATURE',
          message: 'Courier webhook verification failed.',
        },
        { status: 401 },
      );
    }

    const body = JSON.parse(rawBody) as Record<string, unknown>;
    const shipment = await ingestCourierWebhook(carrier, body);
    return NextResponse.json({ received: true, shipment });
  } catch (error) {
    return handleApiError(error);
  }
}
