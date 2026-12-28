import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { conciergeRequestSchema, runShoppingConcierge } from '@/modules/ai';
import { getSessionFromHeaders } from '@/modules/identity';
import { checkRateLimit } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const rl = await checkRateLimit(`concierge:${prefs.clientIp}`, 20, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Please wait before sending another message.' },
        { status: 429 },
      );
    }

    const raw = (await request.json()) as Record<string, unknown>;
    const parsed = conciergeRequestSchema.parse({
      ...raw,
      locale: raw.locale ?? prefs.locale,
      currency: raw.currency ?? prefs.currencyCode,
    });
    const sessionUser = await getSessionFromHeaders(reqHeaders);

    const response = await runShoppingConcierge({
      message: parsed.message,
      locale: parsed.locale,
      currency: parsed.currency,
      userId: sessionUser?.id ?? null,
    });

    return NextResponse.json(response);
  } catch (error) {
    return handleApiError(error);
  }
}
