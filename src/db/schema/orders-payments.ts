import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { products, productVariants } from './catalog';
import {
  currencyEnum,
  fulfillmentStatusEnum,
  fulfillmentTypeEnum,
  localeEnum,
  orderStatusEnum,
  paymentProviderEnum,
  paymentTxTypeEnum,
} from './enums';
import { user } from './identity';

export interface AddressSnapshot {
  readonly fullName: string;
  readonly phone: string;
  readonly line1: string;
  readonly line2?: string | undefined;
  readonly city: string;
  readonly region?: string | undefined;
  readonly postalCode?: string | undefined;
  readonly country: string;
}

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    customerEmail: text('customer_email').notNull(),
    status: orderStatusEnum('status').notNull().default('PENDING_PAYMENT'),
    locale: localeEnum('locale').notNull().default('en'),
    currencyCode: currencyEnum('currency_code').notNull(),
    fxRateMicrosSnapshot: integer('fx_rate_micros_snapshot').notNull(),
    subtotalMinor: integer('subtotal_minor').notNull(),
    discountMinor: integer('discount_minor').notNull().default(0),
    shippingMinor: integer('shipping_minor').notNull().default(0),
    taxMinor: integer('tax_minor').notNull().default(0),
    totalMinor: integer('total_minor').notNull(),
    couponCode: text('coupon_code'),
    paymentProvider: paymentProviderEnum('payment_provider').notNull(),
    shippingZoneCode: text('shipping_zone_code'),
    addressSnapshot: jsonb('address_snapshot').$type<AddressSnapshot | null>(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('orders_user_id_idx').on(table.userId),
    index('orders_status_idx').on(table.status),
    index('orders_created_at_idx').on(table.createdAt),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    variantId: text('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'restrict' }),
    skuSnapshot: text('sku_snapshot').notNull(),
    titleSnapshot: text('title_snapshot').notNull(),
    variantNameSnapshot: text('variant_name_snapshot').notNull(),
    productType: fulfillmentTypeEnum('product_type').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    lineTotalMinor: integer('line_total_minor').notNull(),
  },
  (table) => [index('order_items_order_idx').on(table.orderId)],
);

export const fulfillmentGroups = pgTable(
  'fulfillment_groups',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: fulfillmentTypeEnum('type').notNull(),
    status: fulfillmentStatusEnum('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('fulfillment_groups_order_type_uidx').on(
      table.orderId,
      table.type,
    ),
  ],
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    provider: paymentProviderEnum('provider').notNull(),
    providerEventId: text('provider_event_id').notNull(),
    type: paymentTxTypeEnum('type').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    currencyCode: currencyEnum('currency_code').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('payment_tx_provider_event_uidx').on(
      table.provider,
      table.providerEventId,
    ),
    index('payment_tx_order_idx').on(table.orderId),
  ],
);
