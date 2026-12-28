import { index, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { products } from './catalog';
import { localeEnum } from './enums';

export const searchQueryLogs = pgTable(
  'search_query_logs',
  {
    id: text('id').primaryKey(),
    query: text('query').notNull(),
    locale: localeEnum('locale').notNull().default('en'),
    resultCount: integer('result_count').notNull(),
    extractedFilters: jsonb('extracted_filters')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('search_query_logs_result_idx').on(table.resultCount),
    index('search_query_logs_created_idx').on(table.createdAt),
  ],
);

export const aiReviewSummaries = pgTable('ai_review_summaries', {
  productId: text('product_id')
    .primaryKey()
    .references(() => products.id, { onDelete: 'cascade' }),
  pros: text('pros').array().notNull().default([]),
  cons: text('cons').array().notNull().default([]),
  bestFor: text('best_for').notNull(),
  reviewCountSnapshot: integer('review_count_snapshot').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
