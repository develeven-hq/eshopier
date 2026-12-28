import { NextResponse } from 'next/server';
import { answerProductQuestion, productQaRequestSchema } from '@/modules/ai';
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
    const prefs = await getRequestPreferences();
    const rl = await checkRateLimit(`pqa:${prefs.clientIp}`, 20, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many Q&A requests.' },
        { status: 429 },
      );
    }

    const raw = (await request.json()) as Record<string, unknown>;
    const parsed = productQaRequestSchema.parse({
      ...raw,
      locale: raw.locale ?? prefs.locale,
    });
    const result = await answerProductQuestion(parsed);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
