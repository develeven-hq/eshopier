import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getHydratedCart } from '@/modules/cart';
import { checkoutRequestSchema, executeCheckout } from '@/modules/checkout';
import { getSessionFromHeaders } from '@/modules/identity';
import { checkRateLimit } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestBaseUrl,
  getRequestPreferences,
  handleApiError,
} from '../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const rl = await checkRateLimit(`checkout:${prefs.clientIp}`, 12, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many checkout attempts. Please wait.' },
        { status: 429 },
      );
    }

    const rawBody = (await request.json()) as Record<string, unknown>;
    const payload = checkoutRequestSchema.parse({
      ...rawBody,
      locale: rawBody.locale ?? prefs.locale,
      currencyCode: rawBody.currencyCode ?? prefs.currencyCode,
    });

    const sessionUser = await getSessionFromHeaders(reqHeaders);
    const activeCart = await getHydratedCart({
      cartId: prefs.cartId,
      userId: sessionUser?.id ?? null,
      locale: payload.locale,
      currencyCode: payload.currencyCode,
    });

    const idempotencyKey =
      reqHeaders.get('idempotency-key')?.trim() ||
      payload.idempotencyKey ||
      `idem_${crypto.randomUUID()}`;

    const result = await executeCheckout({
      cartId: activeCart.id,
      userId: sessionUser?.id ?? null,
      idempotencyKey,
      baseUrl: getRequestBaseUrl(request),
      payload,
    });

    return NextResponse.json(result, { status: result.deduplicated ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
