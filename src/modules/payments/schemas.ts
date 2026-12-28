import { z } from 'zod';

export const paymentProviderSchema = z.enum([
  'STRIPE',
  'SSLCOMMERZ',
  'BKASH',
  'NAGAD',
  'COD',
  'SANDBOX_SHOWCASE',
]);

export const sandboxOutcomeSchema = z.object({
  orderNumber: z.string().trim().min(5).max(40),
  outcome: z.enum(['PAID', 'FAILED']),
});

export type PaymentProviderInput = z.infer<typeof paymentProviderSchema>;
