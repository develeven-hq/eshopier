import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { refundOrderByAdmin } from '@/modules/checkout';
import { requireRole } from '@/modules/identity';
import { ensureDatabaseConfigured, handleApiError } from '../../../../_lib/http';

const refundBodySchema = z.object({
  reason: z.string().trim().max(300).optional(),
  amountMinor: z.number().int().positive().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const { orderNumber } = await context.params;
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = refundBodySchema.parse(raw);

    const updated = await refundOrderByAdmin({
      orderNumber,
      reason: parsed.reason,
      amountMinor: parsed.amountMinor,
    });
    return NextResponse.json({ order: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
