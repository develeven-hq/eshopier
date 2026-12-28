import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { currencyEnum, localeEnum } from './enums';

export const storeSettings = pgTable('store_settings', {
  id: text('id').primaryKey().default('default'),
  brandName: text('brand_name').notNull(),
  organization: text('organization').notNull(),
  taglineEn: text('tagline_en').notNull(),
  taglineBn: text('tagline_bn').notNull(),
  supportEmail: text('support_email').notNull(),
  defaultLocale: localeEnum('default_locale').notNull().default('en'),
  defaultCurrency: currencyEnum('default_currency').notNull().default('USD'),
  sandboxPaymentsEnabled: boolean('sandbox_payments_enabled')
    .notNull()
    .default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Stores units per 1 USD scaled by 1,000,000 (e.g., 120 BDT/USD -> 120_000_000).
export const fxRates = pgTable('fx_rates', {
  currencyCode: currencyEnum('currency_code').primaryKey(),
  rateMicros: integer('rate_micros').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
