import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';

export const checkoutRequestSchema = z.object({
  customerEmail: z.string().email(),
  paymentProvider: z.enum([
    'STRIPE',
    'SSLCOMMERZ',
    'BKASH',
    'NAGAD',
    'COD',
    'SANDBOX_SHOWCASE',
  ]),
  shippingZoneCode: z
    .enum(['BD_DHAKA', 'BD_NATIONWIDE', 'GLOBAL_EXPRESS'])
    .optional(),
  shippingAddress: z
    .object({
      fullName: z.string().trim().min(2).max(120),
      phone: z.string().trim().min(6).max(32),
      line1: z.string().trim().min(4).max(200),
      line2: z.string().trim().max(200).optional(),
      city: z.string().trim().min(2).max(80),
      region: z.string().trim().max(80).optional(),
      postalCode: z.string().trim().max(24).optional(),
      country: z.string().trim().min(2).max(80).default('Bangladesh'),
    })
    .optional(),
  notes: z.string().trim().max(500).optional(),
  locale: z.enum(['en', 'bn']).default('en'),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).default('USD'),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export type CheckoutRequestInput = z.infer<typeof checkoutRequestSchema>;
