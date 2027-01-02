import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  settleOrderPaymentFailure,
  settleOrderPaymentSuccess,
} from '@/modules/checkout';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getOrderByNumber } from '@/modules/orders';
import {
  isSandboxEnvEnabled,
  paymentProviderSchema,
  sandboxOutcomeSchema,
} from '@/modules/payments';
import { getLiveStoreConfig } from '@/modules/store-config';
import { checkRateLimit, verifyOrderAccessToken } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders, config] = await Promise.all([
      getRequestPreferences(),
      headers(),
      getLiveStoreConfig(),
    ]);

    const rl = await checkRateLimit(`sandbox-pay:${prefs.clientIp}`, 15, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many payment attempts. Please wait.' },
        { status: 429 },
      );
    }

    if (!config.sandboxPaymentsEnabled || !isSandboxEnvEnabled()) {
      return NextResponse.json(
        { error: 'SANDBOX_DISABLED', message: 'Sandbox payment simulation is disabled.' },
        { status: 403 },
      );
    }

    const raw = (await request.json()) as Record<string, unknown>;
    const parsed = sandboxOutcomeSchema.parse(raw);

    const [order, sessionUser] = await Promise.all([
      getOrderByNumber(parsed.orderNumber),
      getSessionFromHeaders(reqHeaders),
    ]);
    if (!order) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Order not found.' },
        { status: 404 },
      );
    }

    const isOwnerOrAdmin = Boolean(
      sessionUser && (canAccessAdmin(sessionUser.role) || order.userId === sessionUser.id),
    );
    const hasValidToken = verifyOrderAccessToken(
      order.orderNumber,
      order.customerEmail,
      typeof raw.token === 'string' ? raw.token : null,
    );

    if (!isOwnerOrAdmin && !hasValidToken) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Valid order ownership or access token required.' },
        { status: 403 },
      );
    }

    const parsedProvider = paymentProviderSchema.safeParse(raw.provider);
    const provider = parsedProvider.success ? parsedProvider.data : 'SANDBOX_SHOWCASE';
    const eventId = `sbx_evt_${crypto.randomUUID()}`;

    const settled =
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

    return NextResponse.json({ order: settled });
  } catch (error) {
    return handleApiError(error);
  }
}
