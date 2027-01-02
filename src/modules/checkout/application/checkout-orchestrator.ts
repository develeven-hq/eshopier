import crypto from 'node:crypto';
import { metric } from '@vercel/functions';
import { clearCartById, getHydratedCart } from '@/modules/cart';
import {
  provisionOrderDigitalEntitlements,
  revokeOrderEntitlements,
} from '@/modules/digital-delivery';
import {
  consumeOrderReservations,
  releaseOrderReservations,
  reserveStockForOrder,
  restockOrderItems,
} from '@/modules/inventory';
import {
  createOrderRecord,
  findOrderByIdempotencyKey,
  getOrderByNumber,
  transitionOrderStatus,
  updateFulfillmentGroupStatus,
  type OrderRecord,
} from '@/modules/orders';
import {
  initiatePaymentSession,
  recordPaymentEvent,
  type PaymentProviderId,
} from '@/modules/payments';
import {
  computeQuoteForLines,
  recordCouponRedemption,
} from '@/modules/pricing';
import {
  ConflictError,
  createOrderAccessToken,
  logger,
  NotFoundError,
  sendTransactionalEmail,
  ValidationError,
  type CurrencyCode,
} from '@/shared';
import { validateCheckoutRules } from '../domain/checkout-validation';
import { checkoutRequestSchema, type CheckoutRequestInput } from '../schemas';

function appendQueryParam(url: string, key: string, value: string): string {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

export interface CheckoutExecutionResult {
  readonly order: OrderRecord;
  readonly redirectUrl: string;
  readonly accessToken: string;
  readonly paymentMode: 'live' | 'sandbox';
  readonly deduplicated: boolean;
}

export async function executeCheckout(input: {
  readonly cartId: string;
  readonly userId: string | null;
  readonly idempotencyKey: string;
  readonly baseUrl: string;
  readonly payload: CheckoutRequestInput;
}): Promise<CheckoutExecutionResult> {
  const parsed = checkoutRequestSchema.parse(input.payload);
  const effectiveKey = parsed.idempotencyKey ?? input.idempotencyKey;

  const existing = await findOrderByIdempotencyKey(effectiveKey);
  if (existing) {
    const prefix = existing.locale === 'bn' ? '/bn' : '';
    const accessToken = createOrderAccessToken(
      existing.orderNumber,
      existing.customerEmail,
    );
    return {
      order: existing,
      redirectUrl: appendQueryParam(
        `${prefix}/orders/${existing.orderNumber}`,
        'token',
        accessToken,
      ),
      accessToken,
      paymentMode: 'sandbox',
      deduplicated: true,
    };
  }

  const cart = await getHydratedCart({
    cartId: input.cartId,
    userId: input.userId,
    locale: parsed.locale,
    currencyCode: parsed.currencyCode,
  });

  validateCheckoutRules({
    itemCount: cart.analysis.itemCount,
    hasPhysical: cart.analysis.hasPhysical,
    isDigitalOnly: cart.analysis.isDigitalOnly,
    paymentProvider: parsed.paymentProvider,
    hasShippingAddress: Boolean(parsed.shippingAddress),
    shippingZoneCode: parsed.shippingZoneCode,
  });

  const quote = await computeQuoteForLines({
    items: cart.items.map((item) => ({
      unitPriceMinor: item.unitPrice.amountMinor,
      quantity: item.quantity,
      weightGrams: item.weightGrams,
      productType: item.productType,
    })),
    couponCode: cart.couponCode,
    shippingZoneCode: cart.analysis.hasPhysical ? parsed.shippingZoneCode : null,
    currencyCode: parsed.currencyCode,
  });

  const fxSnapshot = quote.fxRates[parsed.currencyCode] ?? 1_000_000;
  const order = await createOrderRecord({
    idempotencyKey: effectiveKey,
    userId: input.userId,
    customerEmail: parsed.customerEmail,
    locale: parsed.locale,
    currencyCode: parsed.currencyCode,
    fxRateMicrosSnapshot: fxSnapshot,
    subtotalMinor: quote.totals.subtotalMinor,
    discountMinor: quote.totals.discountMinor,
    shippingMinor: quote.totals.shippingMinor,
    taxMinor: quote.totals.taxMinor,
    totalMinor: quote.totals.totalMinor,
    couponCode: quote.totals.discountMinor > 0 ? cart.couponCode : null,
    paymentProvider: parsed.paymentProvider,
    shippingZoneCode: cart.analysis.hasPhysical
      ? (parsed.shippingZoneCode ?? null)
      : null,
    addressSnapshot: cart.analysis.hasPhysical
      ? (parsed.shippingAddress ?? null)
      : null,
    notes: parsed.notes ?? null,
    items: cart.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      skuSnapshot: item.sku,
      titleSnapshot: item.title,
      variantNameSnapshot: item.variantName,
      productType: item.productType,
      quantity: item.quantity,
      unitPriceMinor: item.unitPrice.amountMinor,
      lineTotalMinor: item.lineTotal.amountMinor,
    })),
  });

  const physicalLines = cart.items
    .filter((i) => i.productType === 'PHYSICAL')
    .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));

  if (physicalLines.length > 0) {
    try {
      await reserveStockForOrder(order.id, physicalLines);
    } catch (error) {
      await transitionOrderStatus(order.id, 'CANCELLED');
      throw error;
    }
  }

  const session = await initiatePaymentSession(parsed.paymentProvider, {
    orderId: order.id,
    orderNumber: order.orderNumber,
    amountMinor: order.totalMinor,
    currencyCode: order.currencyCode as CurrencyCode,
    customerEmail: order.customerEmail,
    hasPhysicalItems: cart.analysis.hasPhysical,
    locale: parsed.locale,
    baseUrl: input.baseUrl,
  });

  await recordPaymentEvent({
    orderId: order.id,
    provider: parsed.paymentProvider,
    providerEventId: `init_${session.sessionId}`,
    type: session.status === 'COD_CONFIRMED' ? 'AUTHORIZED' : 'INITIATED',
    amountMinor: order.totalMinor,
    currencyCode: order.currencyCode as CurrencyCode,
    payload: { mode: session.mode, sessionId: session.sessionId },
  });

  let finalOrder = order;
  if (session.status === 'COD_CONFIRMED') {
    finalOrder = await transitionOrderStatus(order.id, 'COD_CONFIRMED');
    const physicalGroup = order.fulfillmentGroups.find((g) => g.type === 'PHYSICAL');
    if (physicalGroup) {
      await updateFulfillmentGroupStatus(physicalGroup.id, 'PROCESSING');
    }
  }

  await clearCartById(cart.id);
  if (quote.totals.discountMinor > 0 && cart.couponCode) {
    await recordCouponRedemption(cart.couponCode);
  }

  const accessToken = createOrderAccessToken(
    order.orderNumber,
    order.customerEmail,
  );
  const tokenizedOrderUrl = appendQueryParam(
    `${input.baseUrl}${parsed.locale === 'bn' ? '/bn' : ''}/orders/${order.orderNumber}`,
    'token',
    accessToken,
  );
  const redirectUrl = session.redirectUrl.startsWith('/')
    ? appendQueryParam(session.redirectUrl, 'token', accessToken)
    : session.redirectUrl;

  await sendTransactionalEmail({
    to: order.customerEmail,
    subject: `Order ${order.orderNumber} received — eShopier`,
    text: `Thank you for your order ${order.orderNumber}. View order details at ${tokenizedOrderUrl} or track delivery at ${input.baseUrl}/track/${order.orderNumber}`,
    html: `<p>Thank you for your order <strong>${order.orderNumber}</strong>.</p><p>Status: ${finalOrder.status}</p><p><a href="${tokenizedOrderUrl}">View order & downloads</a></p>`,
  });

  try {
    metric('order.created', 1, {
      currency: order.currencyCode,
      provider: order.paymentProvider,
      hybrid: String(cart.analysis.isMixed),
    });
  } catch {
    // Custom metrics are no-ops outside Vercel.
  }

  return {
    order: finalOrder,
    redirectUrl,
    accessToken,
    paymentMode: session.mode,
    deduplicated: false,
  };
}

export async function settleOrderPaymentSuccess(input: {
  readonly orderNumber: string;
  readonly provider: PaymentProviderId;
  readonly providerEventId: string;
  readonly payload?: Record<string, unknown>;
}): Promise<OrderRecord> {
  const order = await getOrderByNumber(input.orderNumber);
  if (!order) {
    throw new NotFoundError(`Order ${input.orderNumber} not found`);
  }

  const ledger = await recordPaymentEvent({
    orderId: order.id,
    provider: input.provider,
    providerEventId: input.providerEventId,
    type: 'CAPTURED',
    amountMinor: order.totalMinor,
    currencyCode: order.currencyCode,
    payload: input.payload ?? {},
  });

  if (!ledger.inserted && order.status !== 'PENDING_PAYMENT') {
    return order;
  }

  let updated = order;
  if (order.status === 'PENDING_PAYMENT') {
    updated = await transitionOrderStatus(order.id, 'PAID');
  }

  await consumeOrderReservations(order.id);

  const digitalGroup = updated.fulfillmentGroups.find((g) => g.type === 'DIGITAL');
  const physicalGroup = updated.fulfillmentGroups.find((g) => g.type === 'PHYSICAL');

  if (digitalGroup) {
    const digitalItems = updated.items
      .filter((i) => i.productType === 'DIGITAL')
      .map((i) => ({ orderItemId: i.id, variantId: i.variantId }));
    await provisionOrderDigitalEntitlements({
      userId: updated.userId,
      customerEmail: updated.customerEmail,
      fulfillmentGroupId: digitalGroup.id,
      items: digitalItems,
    });
    await updateFulfillmentGroupStatus(digitalGroup.id, 'FULFILLED');
  }

  if (physicalGroup) {
    await updateFulfillmentGroupStatus(physicalGroup.id, 'PROCESSING');
    if (updated.status === 'PAID') {
      updated = await transitionOrderStatus(updated.id, 'PROCESSING');
    }
  } else if (updated.status === 'PAID') {
    updated = await transitionOrderStatus(updated.id, 'COMPLETED');
  }

  const settleToken = createOrderAccessToken(
    updated.orderNumber,
    updated.customerEmail,
  );
  const settleOrderUrl = appendQueryParam(
    `/orders/${updated.orderNumber}`,
    'token',
    settleToken,
  );

  await sendTransactionalEmail({
    to: updated.customerEmail,
    subject: `Payment confirmed for ${updated.orderNumber} — eShopier`,
    text: `Your payment for ${updated.orderNumber} is confirmed. ${digitalGroup ? `Digital downloads are now unlocked: ${settleOrderUrl}` : ''}`,
    html: `<p>Your payment for <strong>${updated.orderNumber}</strong> is confirmed.</p>`,
  });

  logger.info('Order settled successfully', {
    orderNumber: updated.orderNumber,
    status: updated.status,
    provider: input.provider,
  });

  try {
    metric('order.paid', 1, {
      currency: updated.currencyCode,
      provider: input.provider,
    });
  } catch {
    // Ignore outside Vercel.
  }

  return updated;
}

export async function settleOrderPaymentFailure(input: {
  readonly orderNumber: string;
  readonly provider: PaymentProviderId;
  readonly providerEventId?: string;
  readonly payload?: Record<string, unknown>;
}): Promise<OrderRecord> {
  const order = await getOrderByNumber(input.orderNumber);
  if (!order) {
    throw new NotFoundError(`Order ${input.orderNumber} not found`);
  }

  await recordPaymentEvent({
    orderId: order.id,
    provider: input.provider,
    providerEventId:
      input.providerEventId ?? `fail_${crypto.randomUUID().slice(0, 12)}`,
    type: 'FAILED',
    amountMinor: order.totalMinor,
    currencyCode: order.currencyCode,
    payload: input.payload ?? {},
  });

  await releaseOrderReservations(order.id, 'RELEASED');
  await revokeOrderEntitlements(order.id);

  if (order.status === 'PENDING_PAYMENT') {
    return transitionOrderStatus(order.id, 'CANCELLED');
  }
  return order;
}

export async function cancelOrderByActor(input: {
  readonly orderNumber: string;
  readonly reason?: string | undefined;
  readonly isStaff: boolean;
}): Promise<OrderRecord> {
  const order = await getOrderByNumber(input.orderNumber);
  if (!order) {
    throw new NotFoundError(`Order ${input.orderNumber} not found`);
  }

  const allowedStatuses = input.isStaff
    ? ['PENDING_PAYMENT', 'COD_CONFIRMED', 'PROCESSING']
    : ['PENDING_PAYMENT', 'COD_CONFIRMED'];

  if (!allowedStatuses.includes(order.status)) {
    throw new ConflictError(
      `Order ${order.orderNumber} cannot be cancelled while in status ${order.status}.`,
    );
  }

  await releaseOrderReservations(order.id, 'RELEASED');

  if (order.status === 'PROCESSING') {
    const physicalItems = order.items
      .filter((item) => item.productType === 'PHYSICAL')
      .map((item) => ({ variantId: item.variantId, quantity: item.quantity }));
    if (physicalItems.length > 0) {
      await restockOrderItems(physicalItems);
    }
  }

  await revokeOrderEntitlements(order.id);
  for (const group of order.fulfillmentGroups) {
    if (group.status !== 'CANCELLED') {
      await updateFulfillmentGroupStatus(group.id, 'CANCELLED');
    }
  }

  const cancelled = await transitionOrderStatus(order.id, 'CANCELLED');
  await recordPaymentEvent({
    orderId: order.id,
    provider: order.paymentProvider,
    providerEventId: `cancel_${crypto.randomUUID().slice(0, 12)}`,
    type: 'FAILED',
    amountMinor: order.totalMinor,
    currencyCode: order.currencyCode,
    payload: { reason: input.reason ?? 'Cancelled by actor', isStaff: input.isStaff },
  });

  await sendTransactionalEmail({
    to: order.customerEmail,
    subject: `Order ${order.orderNumber} cancelled — eShopier`,
    text: `Your order ${order.orderNumber} has been cancelled.${input.reason ? ` Reason: ${input.reason}` : ''}`,
    html: `<p>Your order <strong>${order.orderNumber}</strong> has been cancelled.</p>`,
  });

  return cancelled;
}

export async function refundOrderByAdmin(input: {
  readonly orderNumber: string;
  readonly reason?: string | undefined;
  readonly amountMinor?: number | undefined;
}): Promise<OrderRecord> {
  const order = await getOrderByNumber(input.orderNumber);
  if (!order) {
    throw new NotFoundError(`Order ${input.orderNumber} not found`);
  }

  const refundableStatuses = [
    'PAID',
    'PROCESSING',
    'SHIPPED',
    'DELIVERED',
    'REFUND_REQUESTED',
  ];
  if (!refundableStatuses.includes(order.status)) {
    throw new ConflictError(
      `Order ${order.orderNumber} cannot be refunded while in status ${order.status}.`,
    );
  }

  const refundMinor = input.amountMinor ?? order.totalMinor;
  if (!Number.isInteger(refundMinor) || refundMinor <= 0 || refundMinor > order.totalMinor) {
    throw new ValidationError('Refund amount must be between 1 and the order total in minor units.');
  }

  const isFullRefund = refundMinor === order.totalMinor;
  const previousStatus = order.status;

  if (previousStatus !== 'REFUND_REQUESTED') {
    await transitionOrderStatus(order.id, 'REFUND_REQUESTED');
  }

  const nextStatus = isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
  const refunded = await transitionOrderStatus(order.id, nextStatus);

  await recordPaymentEvent({
    orderId: order.id,
    provider: order.paymentProvider,
    providerEventId: `refund_${crypto.randomUUID().slice(0, 12)}`,
    type: 'REFUNDED',
    amountMinor: refundMinor,
    currencyCode: order.currencyCode,
    payload: { reason: input.reason ?? 'Refunded by admin', isFullRefund },
  });

  if (isFullRefund) {
    await revokeOrderEntitlements(order.id);
    if (previousStatus !== 'SHIPPED' && previousStatus !== 'DELIVERED') {
      const physicalItems = order.items
        .filter((item) => item.productType === 'PHYSICAL')
        .map((item) => ({ variantId: item.variantId, quantity: item.quantity }));
      if (physicalItems.length > 0) {
        await restockOrderItems(physicalItems);
      }
      for (const group of order.fulfillmentGroups) {
        if (group.status === 'PENDING' || group.status === 'PROCESSING') {
          await updateFulfillmentGroupStatus(group.id, 'CANCELLED');
        }
      }
    }
  }

  await sendTransactionalEmail({
    to: order.customerEmail,
    subject: `Refund processed for ${order.orderNumber} — eShopier`,
    text: `A ${isFullRefund ? 'full' : 'partial'} refund has been recorded for order ${order.orderNumber}.`,
    html: `<p>A ${isFullRefund ? 'full' : 'partial'} refund has been processed for order <strong>${order.orderNumber}</strong>.</p>`,
  });

  return refunded;
}
