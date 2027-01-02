import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cancelOrderByActor } from '@/modules/checkout';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getOrderByNumber } from '@/modules/orders';
import { verifyOrderAccessToken } from '@/shared';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

const cancelBodySchema = z.object({
  reason: z.string().trim().max(300).optional(),
  token: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const { orderNumber } = await context.params;
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = cancelBodySchema.parse(raw);

    const [order, sessionUser] = await Promise.all([
      getOrderByNumber(orderNumber),
      getSessionFromHeaders(await headers()),
    ]);
    if (!order) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Order not found.' }, { status: 404 });
    }

    const isStaff = Boolean(sessionUser && canAccessAdmin(sessionUser.role));
    const isOwner = Boolean(sessionUser && order.userId === sessionUser.id);
    const hasValidToken = verifyOrderAccessToken(
      order.orderNumber,
      order.customerEmail,
      parsed.token ?? null,
    );

    if (!isStaff && !isOwner && !hasValidToken) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'You do not have permission to cancel this order.' },
        { status: 403 },
      );
    }

    const updated = await cancelOrderByActor({
      orderNumber: order.orderNumber,
      reason: parsed.reason,
      isStaff,
    });
    return NextResponse.json({ order: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
