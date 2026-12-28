import { NextResponse } from 'next/server';
import { getStoreConfig } from '@/modules/store-config';

export const dynamic = 'force-dynamic';

export function GET() {
  const storeConfig = getStoreConfig();

  return NextResponse.json({
    status: 'ok',
    service: 'eshopier',
    organization: storeConfig.organization,
    apiVersion: 'v1',
    runtime: 'nodejs',
    timestamp: new Date().toISOString(),
    capabilities: {
      locales: storeConfig.supportedLocales,
      currencies: storeConfig.supportedCurrencies,
      payments: storeConfig.enabledPaymentGateways,
      couriers: storeConfig.enabledCouriers,
      sandboxPaymentsEnabled: storeConfig.sandboxPaymentsEnabled,
    },
  });
}
