import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { sweepExpiredReservations } from '@/modules/inventory';
import { getOrderById, transitionOrderStatus } from '@/modules/orders';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (!secret || !authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const provided = authHeader.slice(7).trim();
  const actualBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(secret, 'utf8');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

async function handleSweep(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Valid CRON_SECRET bearer token required.' },
      { status: 401 },
    );
  }

  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const sweep = await sweepExpiredReservations();
    let expiredOrders = 0;

    for (const orderId of sweep.expiredOrderIds) {
      const order = await getOrderById(orderId);
      if (order && order.status === 'PENDING_PAYMENT') {
        await transitionOrderStatus(order.id, 'EXPIRED');
        expiredOrders += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      releasedReservations: sweep.releasedCount,
      expiredOrders,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  return handleSweep(request);
}

export async function POST(request: Request) {
  return handleSweep(request);
}
