import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '@/shared';

export const catalogSortSchema = z.enum([
  'featured',
  'price_asc',
  'price_desc',
  'newest',
]);

export const catalogTypeFilterSchema = z.enum(['ALL', 'PHYSICAL', 'DIGITAL']);

export const catalogFilterSchema = z.object({
  locale: z.enum(['en', 'bn']).default('en'),
  currency: z.enum(SUPPORTED_CURRENCIES).default('USD'),
  category: z.string().trim().min(1).optional(),
  type: catalogTypeFilterSchema.default('ALL'),
  sort: catalogSortSchema.default('featured'),
  q: z.string().trim().max(120).optional(),
});

export type CatalogFilterInput = z.input<typeof catalogFilterSchema>;
export type CatalogSort = z.infer<typeof catalogSortSchema>;
export type CatalogTypeFilter = z.infer<typeof catalogTypeFilterSchema>;

export const catalogPaginatedFilterSchema = catalogFilterSchema.extend({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

export type CatalogPaginatedFilterInput = z.input<typeof catalogPaginatedFilterSchema>;

export const productStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']);

const adminProductTranslationSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().min(2).max(240),
  description: z.string().trim().min(2).max(4000),
  seoTitle: z.string().trim().max(180).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const adminCreateProductSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  categoryId: z.string().trim().min(1),
  type: z.enum(['PHYSICAL', 'DIGITAL']),
  status: productStatusSchema.default('DRAFT'),
  featured: z.boolean().default(false),
  brand: z.string().trim().min(1).max(80),
  badgeLabel: z.string().trim().max(40).nullable().optional(),
  specs: z.record(z.string(), z.string()).default({}),
  en: adminProductTranslationSchema,
  bn: adminProductTranslationSchema,
  variant: z.object({
    sku: z.string().trim().min(2).max(64),
    name: z.string().trim().min(1).max(100).default('Standard'),
    priceUsdMinor: z.number().int().min(0),
    compareAtUsdMinor: z.number().int().min(0).nullable().optional(),
    weightGrams: z.number().int().min(0).nullable().optional(),
    initialStock: z.number().int().min(0).default(10),
    digitalFormat: z.string().trim().max(60).nullable().optional(),
    digitalFileSizeLabel: z.string().trim().max(40).nullable().optional(),
  }),
  imageUrl: z.string().trim().min(1).max(500).default('/products/k-75-keyboard.jpg'),
});

export const adminUpdateProductSchema = z.object({
  status: productStatusSchema.optional(),
  featured: z.boolean().optional(),
  badgeLabel: z.string().trim().max(40).nullable().optional(),
  variantId: z.string().trim().min(1).optional(),
  priceUsdMinor: z.number().int().min(0).optional(),
  onHand: z.number().int().min(0).optional(),
});

export type AdminCreateProductInput = z.infer<typeof adminCreateProductSchema>;
export type AdminUpdateProductInput = z.infer<typeof adminUpdateProductSchema>;

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(10).max(1200),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
