import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { productVariants } from './catalog';
import {
  courierProviderEnum,
  entitlementStatusEnum,
  shipmentStatusEnum,
} from './enums';
import { user } from './identity';
import { fulfillmentGroups, orderItems } from './orders-payments';

export const digitalAssets = pgTable(
  'digital_assets',
  {
    id: text('id').primaryKey(),
    variantId: text('variant_id')
      .notNull()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    blobPathname: text('blob_pathname').notNull(),
    contentType: text('content_type').notNull().default('application/octet-stream'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    maxDownloads: integer('max_downloads').notNull().default(5),
    expiryDays: integer('expiry_days').notNull().default(365),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('digital_assets_variant_idx').on(table.variantId)],
);

export const digitalEntitlements = pgTable(
  'digital_entitlements',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    customerEmail: text('customer_email').notNull(),
    orderItemId: text('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    fulfillmentGroupId: text('fulfillment_group_id')
      .notNull()
      .references(() => fulfillmentGroups.id, { onDelete: 'cascade' }),
    assetId: text('asset_id')
      .notNull()
      .references(() => digitalAssets.id, { onDelete: 'restrict' }),
    status: entitlementStatusEnum('status').notNull().default('LOCKED'),
    licenseKey: text('license_key').notNull().unique(),
    downloadCount: integer('download_count').notNull().default(0),
    maxDownloads: integer('max_downloads').notNull().default(5),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('digital_entitlements_item_asset_uidx').on(
      table.orderItemId,
      table.assetId,
    ),
    index('digital_entitlements_email_idx').on(table.customerEmail),
    index('digital_entitlements_user_idx').on(table.userId),
  ],
);

export const digitalDownloadLogs = pgTable(
  'digital_download_logs',
  {
    id: text('id').primaryKey(),
    entitlementId: text('entitlement_id')
      .notNull()
      .references(() => digitalEntitlements.id, { onDelete: 'cascade' }),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    downloadedAt: timestamp('downloaded_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('digital_download_logs_entitlement_idx').on(table.entitlementId)],
);

export const shippingZones = pgTable('shipping_zones', {
  code: text('code').primaryKey(),
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  baseRateUsdMinor: integer('base_rate_usd_minor').notNull(),
  perKgUsdMinor: integer('per_kg_usd_minor').notNull(),
  estimatedDaysMin: integer('estimated_days_min').notNull(),
  estimatedDaysMax: integer('estimated_days_max').notNull(),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const shipments = pgTable(
  'shipments',
  {
    id: text('id').primaryKey(),
    fulfillmentGroupId: text('fulfillment_group_id')
      .notNull()
      .references(() => fulfillmentGroups.id, { onDelete: 'cascade' }),
    carrier: courierProviderEnum('carrier').notNull(),
    trackingCode: text('tracking_code').notNull(),
    consignmentId: text('consignment_id'),
    status: shipmentStatusEnum('status').notNull().default('LABEL_CREATED'),
    estimatedDeliveryAt: timestamp('estimated_delivery_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('shipments_carrier_tracking_uidx').on(
      table.carrier,
      table.trackingCode,
    ),
    index('shipments_group_idx').on(table.fulfillmentGroupId),
  ],
);

export const shipmentEvents = pgTable(
  'shipment_events',
  {
    id: text('id').primaryKey(),
    shipmentId: text('shipment_id')
      .notNull()
      .references(() => shipments.id, { onDelete: 'cascade' }),
    status: shipmentStatusEnum('status').notNull(),
    location: text('location'),
    description: text('description').notNull(),
    rawPayload: jsonb('raw_payload').$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('shipment_events_shipment_idx').on(table.shipmentId)],
);
