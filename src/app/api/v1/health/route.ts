import { NextResponse } from 'next/server';
import { checkDatabaseHealth, getStoreConfig } from '@/modules/store-config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const storeConfig = getStoreConfig();
  const database = await checkDatabaseHealth();
  const healthy = database !== 'error';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'eshopier',
      organization: storeConfig.organization,
      apiVersion: 'v1',
      runtime: 'nodejs',
      database,
      timestamp: new Date().toISOString(),
      capabilities: {
        locales: storeConfig.supportedLocales,
        currencies: storeConfig.supportedCurrencies,
        payments: storeConfig.enabledPaymentGateways,
        couriers: storeConfig.enabledCouriers,
        sandboxPaymentsEnabled: storeConfig.sandboxPaymentsEnabled,
      },
    },
    { status: healthy ? 200 : 503 },
  );
}
