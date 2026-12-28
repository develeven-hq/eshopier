import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';

export const hybridSearchInputSchema = z.object({
  query: z.string().trim().min(1).max(200),
  locale: z.enum(['en', 'bn']).default('en'),
  currency: z.enum(SUPPORTED_CURRENCIES).default('USD'),
});

export const conciergeRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  locale: z.enum(['en', 'bn']).default('en'),
  currency: z.enum(SUPPORTED_CURRENCIES).default('USD'),
});

export const productQaRequestSchema = z.object({
  productSlug: z.string().trim().min(1).max(160),
  question: z.string().trim().min(2).max(400),
  locale: z.enum(['en', 'bn']).default('en'),
});

export const adminEnrichRequestSchema = z.object({
  rawTitle: z.string().trim().min(2).max(160),
  rawNotes: z.string().trim().min(5).max(1500),
  productType: z.enum(['PHYSICAL', 'DIGITAL']).default('PHYSICAL'),
});

export const adminEnrichOutputSchema = z.object({
  en: z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
    tags: z.array(z.string()),
  }),
  bn: z.object({
    title: z.string(),
    subtitle: z.string(),
    description: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
    tags: z.array(z.string()),
  }),
  suggestedSpecs: z.record(z.string(), z.string()),
  source: z.enum(['ai_gateway', 'deterministic_fallback']),
});

export type AdminEnrichOutput = z.infer<typeof adminEnrichOutputSchema>;
