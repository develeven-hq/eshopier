import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { createReviewSchema, submitProductReview } from '@/modules/catalog';
import { requireSession } from '@/modules/identity';
import { checkRateLimit } from '@/shared';
import { invalidateCatalogCache } from '@/app/_lib/catalog-cache';
import {
  ensureDatabaseConfigured,
  getRequestPreferences,
  handleApiError,
} from '../../../_lib/http';

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const missingDb = ensureDatabaseConfigured();
  if (missingDb) return missingDb;

  try {
    const [prefs, reqHeaders] = await Promise.all([
      getRequestPreferences(),
      headers(),
    ]);
    const rl = await checkRateLimit(`review:${prefs.clientIp}`, 5, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'RATE_LIMITED', message: 'Too many review submissions. Please wait.' },
        { status: 429 },
      );
    }

    const sessionUser = await requireSession(reqHeaders);
    const { slug } = await context.params;
    const parsed = createReviewSchema.parse(await request.json());

    const review = await submitProductReview({
      productSlug: slug,
      userId: sessionUser.id,
      authorName: sessionUser.name || 'Customer',
      review: parsed,
    });
    invalidateCatalogCache();

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
