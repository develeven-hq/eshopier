import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockHeaders = new Headers();
const mockCookies = new Map<string, string>();

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => mockHeaders),
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = mockCookies.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock('@/modules/identity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/identity')>();
  return {
    ...actual,
    getSessionFromHeaders: vi.fn(async () => null),
    requireSession: vi.fn(async () => {
      const { UnauthorizedError } = await import('@/shared');
      throw new UnauthorizedError('Authentication required');
    }),
    requireRole: vi.fn(async () => {
      const { UnauthorizedError } = await import('@/shared');
      throw new UnauthorizedError('Authentication required');
    }),
  };
});

describe('API security guard integration tests', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockHeaders.forEach((_, key) => mockHeaders.delete(key));
    mockCookies.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.clearAllMocks();
  });

  it('GET /api/v1/health reports database unconfigured gracefully when DATABASE_URL is absent', async () => {
    delete process.env.DATABASE_URL;
    const { GET } = await import('@/app/api/v1/health/route');
    const res = await GET();
    const json = (await res.json()) as { status: string; database: string };

    expect(res.status).toBe(200);
    expect(json.status).toBe('ok');
    expect(json.database).toBe('unconfigured');
  });

  it('GET /api/v1/cron/sweep-reservations rejects missing or wrong CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'super_secret_cron';
    const { GET } = await import('@/app/api/v1/cron/sweep-reservations/route');

    const resMissing = await GET(new Request('http://localhost/api/v1/cron/sweep-reservations'));
    expect(resMissing.status).toBe(401);

    const resWrong = await GET(
      new Request('http://localhost/api/v1/cron/sweep-reservations', {
        headers: { authorization: 'Bearer wrong_secret' },
      }),
    );
    expect(resWrong.status).toBe(401);
  });

  it('POST /api/v1/webhooks/couriers/steadfast fails closed in production without valid signature', async () => {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.COURIER_WEBHOOK_SECRET;
    delete process.env.STEADFAST_WEBHOOK_SECRET;

    const { POST } = await import('@/app/api/v1/webhooks/couriers/[carrier]/route');
    const res = await POST(
      new Request('http://localhost/api/v1/webhooks/couriers/steadfast', {
        method: 'POST',
        body: JSON.stringify({ trackingCode: 'STF-2027-111111', status: 'delivered' }),
      }),
      { params: Promise.resolve({ carrier: 'steadfast' }) },
    );
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/digital/download/[id] returns 401 when both session and token are absent', async () => {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
    const { GET } = await import('@/app/api/v1/digital/download/[entitlementId]/route');

    const res = await GET(
      new Request('http://localhost/api/v1/digital/download/ent_123'),
      { params: Promise.resolve({ entitlementId: 'ent_123' }) },
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/payments/sandbox returns 403 when ESHOP_SANDBOX_PAYMENTS_ENABLED is false', async () => {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
    process.env.ESHOP_SANDBOX_PAYMENTS_ENABLED = 'false';
    const { POST } = await import('@/app/api/v1/payments/sandbox/route');

    const res = await POST(
      new Request('http://localhost/api/v1/payments/sandbox', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: 'ESH-2027-111111',
          outcome: 'PAID',
        }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it('POST /api/v1/admin/products returns 503 when DB is unconfigured and 401 when unauthenticated', async () => {
    const { POST } = await import('@/app/api/v1/admin/products/route');

    delete process.env.DATABASE_URL;
    const resNoDb = await POST(
      new Request('http://localhost/api/v1/admin/products', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    );
    expect(resNoDb.status).toBe(503);

    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
    const resNoAuth = await POST(
      new Request('http://localhost/api/v1/admin/products', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    );
    expect(resNoAuth.status).toBe(401);
  });
});
