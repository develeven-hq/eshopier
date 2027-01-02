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

vi.mock('@/modules/identity', () => ({
  getSessionFromHeaders: vi.fn(async () => null),
}));

vi.mock('@/modules/cart', () => ({
  getHydratedCart: vi.fn(async () => ({
    id: 'cart_test',
    couponCode: 'DEV10',
    currencyCode: 'USD',
    items: [
      {
        id: 'ci_1',
        unitPrice: { amountMinor: 10000, currency: 'USD' },
        quantity: 2,
        weightGrams: 1000,
        productType: 'PHYSICAL',
      },
    ],
    analysis: {
      hasPhysical: true,
      hasDigital: false,
      isDigitalOnly: false,
      isMixed: false,
      itemCount: 2,
    },
  })),
}));

vi.mock('@/modules/pricing', () => ({
  computeQuoteForLines: vi.fn(async () => ({
    totals: {
      subtotalMinor: 20000,
      discountMinor: 2000,
      shippingMinor: 150,
      taxMinor: 0,
      totalMinor: 18150,
    },
    coupon: { code: 'DEV10' },
    shippingZone: { code: 'BD_DHAKA' },
    fxRates: { USD: 1_000_000 },
  })),
}));

describe('POST /api/v1/checkout/quote integration tests', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockHeaders.forEach((_, key) => mockHeaders.delete(key));
    mockCookies.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.clearAllMocks();
  });

  it('returns 503 when DATABASE_URL is unconfigured', async () => {
    delete process.env.DATABASE_URL;
    const { POST } = await import('@/app/api/v1/checkout/quote/route');

    const res = await POST(
      new Request('http://localhost/api/v1/checkout/quote', {
        method: 'POST',
        body: JSON.stringify({ shippingZoneCode: 'BD_DHAKA' }),
      }),
    );
    expect(res.status).toBe(503);
  });

  it('returns structured server-computed quote totals', async () => {
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
    const { POST } = await import('@/app/api/v1/checkout/quote/route');

    const res = await POST(
      new Request('http://localhost/api/v1/checkout/quote', {
        method: 'POST',
        body: JSON.stringify({ shippingZoneCode: 'BD_DHAKA', currencyCode: 'USD' }),
      }),
    );
    const json = (await res.json()) as {
      currencyCode: string;
      couponCode: string | null;
      totals: {
        subtotalMinor: number;
        discountMinor: number;
        shippingMinor: number;
        taxMinor: number;
        totalMinor: number;
      };
    };

    expect(res.status).toBe(200);
    expect(json.currencyCode).toBe('USD');
    expect(json.couponCode).toBe('DEV10');
    expect(json.totals).toEqual({
      subtotalMinor: 20000,
      discountMinor: 2000,
      shippingMinor: 150,
      taxMinor: 0,
      totalMinor: 18150,
    });
  });
});
