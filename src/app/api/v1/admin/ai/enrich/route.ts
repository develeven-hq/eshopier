import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { adminEnrichRequestSchema, enrichProductDraft } from '@/modules/ai';
import { requireRole } from '@/modules/identity';
import { ensureDatabaseConfigured, handleApiError } from '../../../_lib/http';

export async function POST(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    await requireRole(await headers(), 'STAFF');
    const parsed = adminEnrichRequestSchema.parse(await request.json());
    const draft = await enrichProductDraft(parsed);
    return NextResponse.json({ draft });
  } catch (error) {
    return handleApiError(error);
  }
}
