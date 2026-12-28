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
