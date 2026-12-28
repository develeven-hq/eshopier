import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import {
  currencyEnum,
  localeEnum,
  productStatusEnum,
  productTypeEnum,
} from './enums';
import { user } from './identity';

export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categoryTranslations = pgTable(
  'category_translations',
  {
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    locale: localeEnum('locale').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
  },
  (table) => [primaryKey({ columns: [table.categoryId, table.locale] })],
);

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    type: productTypeEnum('type').notNull(),
    status: productStatusEnum('status').notNull().default('ACTIVE'),
    featured: boolean('featured').notNull().default(false),
    brand: text('brand').notNull(),
    badgeLabel: text('badge_label'),
    specs: jsonb('specs').$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('products_category_idx').on(table.categoryId),
    index('products_type_status_idx').on(table.type, table.status),
    index('products_featured_idx').on(table.featured, table.status),
  ],
);

export const productTranslations = pgTable(
  'product_translations',
  {
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    locale: localeEnum('locale').notNull(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull(),
    description: text('description').notNull(),
    seoTitle: text('seo_title').notNull(),
    seoDescription: text('seo_description').notNull(),
    tags: text('tags').array().notNull().default([]),
  },
  (table) => [primaryKey({ columns: [table.productId, table.locale] })],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull().unique(),
    name: text('name').notNull(),
    attributes: jsonb('attributes')
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    isDefault: boolean('is_default').notNull().default(false),
    weightGrams: integer('weight_grams'),
    digitalFileSizeLabel: text('digital_file_size_label'),
    digitalFormat: text('digital_format'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('product_variants_product_idx').on(table.productId)],
);

export const variantPrices = pgTable(
  'variant_prices',
  {
    id: text('id').primaryKey(),
    variantId: text('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    currencyCode: currencyEnum('currency_code').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    compareAtMinor: integer('compare_at_minor'),
  },
  (table) => [
    uniqueIndex('variant_prices_variant_currency_uidx').on(
      table.variantId,
      table.currencyCode,
    ),
  ],
);

export const productMedia = pgTable(
  'product_media',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    altEn: text('alt_en').notNull(),
    altBn: text('alt_bn').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('product_media_product_idx').on(table.productId)],
);

export const inventoryItems = pgTable('inventory_items', {
  variantId: text('variant_id')
    .primaryKey()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  onHand: integer('on_hand').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    rating: integer('rating').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    verifiedPurchase: boolean('verified_purchase').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('reviews_product_idx').on(table.productId)],
);
