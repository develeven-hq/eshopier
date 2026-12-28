import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireRole } from '@/modules/identity';
import {
  advanceShipmentSchema,
  advanceShipmentTracking,
  createShipmentSchema,
  dispatchOrderShipment,
} from '@/modules/shipping';
import { ensureDatabaseConfigured, handleApiError } from '../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const parsed = createShipmentSchema.parse(await request.json());
    const shipment = await dispatchOrderShipment(parsed);
    return NextResponse.json({ shipment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const parsed = advanceShipmentSchema.parse(await request.json());
    const shipment = await advanceShipmentTracking(parsed);
    return NextResponse.json({ shipment });
  } catch (error) {
    return handleApiError(error);
  }
}
