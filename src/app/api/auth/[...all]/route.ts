import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';
import { getAuthHandler } from '@/modules/identity';

function missingDatabaseResponse() {
  return NextResponse.json(
    {
      error: 'DATABASE_NOT_CONFIGURED',
      message:
        'DATABASE_URL is not configured in .env.local. Sync Neon Postgres credentials and run pnpm db:push && pnpm db:seed.',
    },
    { status: 503 },
  );
}

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return missingDatabaseResponse();
  }
  const handler = toNextJsHandler(getAuthHandler());
  return handler.GET(request);
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    return missingDatabaseResponse();
  }
  const handler = toNextJsHandler(getAuthHandler());
  return handler.POST(request);
}
