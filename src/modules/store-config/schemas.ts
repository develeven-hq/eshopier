import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';

export const supportedLocaleSchema = z.enum(['en', 'bn']);
export const paymentGatewaySchema = z.enum([
  'STRIPE',
  'SSLCOMMERZ',
  'BKASH',
  'NAGAD',
  'COD',
  'SANDBOX_SHOWCASE',
]);
export const courierProviderSchema = z.enum([
  'STEADFAST',
  'PATHAO',
  'REDX',
  'GLOBAL_GENERIC',
]);

export const storeConfigSchema = z.object({
  brandName: z.string().min(1),
  organization: z.string().min(1),
  tagline: z.object({
    en: z.string().min(1),
    bn: z.string().min(1),
  }),
  supportEmail: z.string().email(),
  defaultLocale: supportedLocaleSchema,
  supportedLocales: z.array(supportedLocaleSchema).min(1),
  defaultCurrency: z.enum(SUPPORTED_CURRENCIES),
  supportedCurrencies: z.array(z.enum(SUPPORTED_CURRENCIES)).min(1),
  enabledPaymentGateways: z.array(paymentGatewaySchema).min(1),
  enabledCouriers: z.array(courierProviderSchema).min(1),
  sandboxPaymentsEnabled: z.boolean(),
});

export type StoreConfigInput = z.input<typeof storeConfigSchema>;
export type SupportedLocale = z.infer<typeof supportedLocaleSchema>;
export type PaymentGatewayId = z.infer<typeof paymentGatewaySchema>;
export type CourierProviderId = z.infer<typeof courierProviderSchema>;
