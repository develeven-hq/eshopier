import { NextResponse } from 'next/server';
import { getPublicOrderTracking } from '@/modules/shipping';
import { checkRateLimit } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../_lib/http';

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const prefs = await getRequestPreferences();
    const rl = await checkRateLimit(`track:${prefs.clientIp}`, 30, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many tracking requests.' },
        { status: 429 },
      );
    }

    const { orderNumber } = await context.params;
    const tracking = await getPublicOrderTracking(orderNumber);
    if (!tracking) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Order number not found.' },
        { status: 404 },
      );
    }

    return NextResponse.json({ tracking });
  } catch (error) {
    return handleApiError(error);
  }
}
