import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import {
  AppError,
  CART_COOKIE_NAME,
  CURRENCY_COOKIE_NAME,
  logger,
  parseCurrencyCookie,
  type CurrencyCode,
} from '@/shared';

export function ensureDatabaseConfigured(): NextResponse | null {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        error: 'DATABASE_NOT_CONFIGURED',
        message:
          'DATABASE_URL is not configured in .env.local. Sync Neon Postgres credentials and run pnpm db:push && pnpm db:seed.',
      },
      { status: 503 },
    );
  }
  return null;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: 'Invalid request payload',
        issues: error.issues,
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
      { status: error.statusCode },
    );
  }

  logger.error('Unhandled API error', {
    message: error instanceof Error ? error.message : String(error),
  });
  return NextResponse.json(
    {
      error: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
    { status: 500 },
  );
}

export async function getRequestPreferences(): Promise<{
  readonly locale: 'en' | 'bn';
  readonly currencyCode: CurrencyCode;
  readonly cartId: string | null;
  readonly clientIp: string;
}> {
  const [cookieStore, reqHeaders] = await Promise.all([cookies(), headers()]);
  const localeRaw = cookieStore.get('NEXT_LOCALE')?.value;
  const locale: 'en' | 'bn' = localeRaw === 'bn' ? 'bn' : 'en';
  const currencyCode = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    'USD',
  );
  const cartId = cookieStore.get(CART_COOKIE_NAME)?.value ?? null;
  const clientIp =
    reqHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  return { locale, currencyCode, cartId, clientIp };
}

export function attachCartCookie(response: NextResponse, cartId: string): void {
  response.cookies.set(CART_COOKIE_NAME, cartId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function getRequestBaseUrl(request: Request): string {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}
