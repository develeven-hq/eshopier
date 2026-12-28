import { getServerEnv } from '@/shared';
import type { StoreConfig } from '../domain/store-config';

export function loadDefaultStoreConfig(): StoreConfig {
  const env = getServerEnv();

  return {
    brandName: 'eShopier',
    organization: 'DevEleven',
    tagline: {
      en: 'Precision tools, industrial hardware, and digital systems for modern builders.',
      bn: 'আধুনিক নির্মাতাদের জন্য প্রিসিশন টুলস, ইন্ডাস্ট্রিয়াল হার্ডওয়্যার এবং ডিজিটাল সিস্টেম।',
    },
    supportEmail: 'hello@develeven.net',
    defaultLocale: 'en',
    supportedLocales: ['en', 'bn'],
    defaultCurrency: 'USD',
    supportedCurrencies: ['BDT', 'USD', 'EUR', 'GBP'],
    enabledPaymentGateways: [
      'STRIPE',
      'SSLCOMMERZ',
      'BKASH',
      'NAGAD',
      'COD',
      ...(env.ESHOP_SANDBOX_PAYMENTS_ENABLED ? (['SANDBOX_SHOWCASE'] as const) : []),
    ],
    enabledCouriers: ['STEADFAST', 'PATHAO', 'REDX', 'GLOBAL_GENERIC'],
    sandboxPaymentsEnabled: env.ESHOP_SANDBOX_PAYMENTS_ENABLED,
  };
}
