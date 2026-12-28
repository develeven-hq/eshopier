import { NextResponse } from 'next/server';
import { hybridSearchInputSchema, runHybridSearch } from '@/modules/ai';
import { checkRateLimit } from '@/shared';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../_lib/http';

export async function GET(request: Request) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const prefs = await getRequestPreferences();
    const rl = await checkRateLimit(`search:${prefs.clientIp}`, 40, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many search requests.' },
        { status: 429 },
      );
    }

    const url = new URL(request.url);
    const parsed = hybridSearchInputSchema.parse({
      query: url.searchParams.get('q') ?? '',
      locale: url.searchParams.get('locale') ?? prefs.locale,
      currency: url.searchParams.get('currency') ?? prefs.currencyCode,
    });

    const result = await runHybridSearch(parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
