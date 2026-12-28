import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['CUSTOMER', 'STAFF', 'ADMIN']);

export const localeEnum = pgEnum('locale_code', ['en', 'bn']);

export const currencyEnum = pgEnum('currency_code', ['BDT', 'USD', 'EUR', 'GBP']);

export const productTypeEnum = pgEnum('product_type', ['PHYSICAL', 'DIGITAL']);

export const productStatusEnum = pgEnum('product_status', [
  'DRAFT',
  'ACTIVE',
  'ARCHIVED',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'PENDING_PAYMENT',
  'PAID',
  'COD_CONFIRMED',
  'PROCESSING',
  'PARTIALLY_SHIPPED',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED',
  'REFUND_REQUESTED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
]);

export const fulfillmentTypeEnum = pgEnum('fulfillment_type', [
  'PHYSICAL',
  'DIGITAL',
]);

export const fulfillmentStatusEnum = pgEnum('fulfillment_status', [
  'PENDING',
  'PROCESSING',
  'FULFILLED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

export const paymentProviderEnum = pgEnum('payment_provider', [
  'STRIPE',
  'SSLCOMMERZ',
  'BKASH',
  'NAGAD',
  'COD',
  'SANDBOX_SHOWCASE',
]);

export const paymentTxTypeEnum = pgEnum('payment_tx_type', [
  'INITIATED',
  'AUTHORIZED',
  'CAPTURED',
  'FAILED',
  'REFUNDED',
  'WEBHOOK_RECEIVED',
]);

export const courierProviderEnum = pgEnum('courier_provider', [
  'STEADFAST',
  'PATHAO',
  'REDX',
  'GLOBAL_GENERIC',
]);

export const shipmentStatusEnum = pgEnum('shipment_status', [
  'LABEL_CREATED',
  'PICKUP_REQUESTED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_ATTEMPTED',
  'RETURN_TO_SENDER',
  'RETURNED',
  'CANCELLED',
]);

export const entitlementStatusEnum = pgEnum('entitlement_status', [
  'LOCKED',
  'ACTIVE',
  'EXPIRED',
  'REVOKED',
]);

export const reservationStatusEnum = pgEnum('reservation_status', [
  'ACTIVE',
  'CONSUMED',
  'RELEASED',
  'EXPIRED',
]);

export const couponTypeEnum = pgEnum('coupon_type', [
  'PERCENTAGE',
  'FIXED_MINOR',
]);
