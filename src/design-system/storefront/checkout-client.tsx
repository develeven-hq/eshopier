'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge, Button, formatBadgeLabel, Surface } from '@/design-system/primitives';
import { formatMoney, type CurrencyCode, type Money } from '@/shared';

export interface CheckoutZoneOption {
  readonly code: string;
  readonly nameEn: string;
  readonly nameBn: string;
  readonly estimatedDaysMin: number;
  readonly estimatedDaysMax: number;
}

export interface CheckoutQuoteTotals {
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly shippingMinor: number;
  readonly taxMinor: number;
  readonly totalMinor: number;
}

export interface CheckoutCartSummary {
  readonly items: readonly {
    readonly id: string;
    readonly title: string;
    readonly variantName: string;
    readonly productType: 'PHYSICAL' | 'DIGITAL';
    readonly quantity: number;
    readonly lineTotal: Money;
  }[];
  readonly subtotal: Money;
  readonly couponCode: string | null;
  readonly initialQuote: CheckoutQuoteTotals;
  readonly hasPhysical: boolean;
  readonly isDigitalOnly: boolean;
  readonly isMixed: boolean;
  readonly currencyCode: CurrencyCode;
}

const PAYMENT_OPTIONS = [
  'SANDBOX_SHOWCASE',
  'STRIPE',
  'SSLCOMMERZ',
  'BKASH',
  'NAGAD',
  'COD',
] as const;

export function CheckoutClient({
  cart,
  zones,
  defaultEmail,
}: {
  readonly cart: CheckoutCartSummary;
  readonly zones: readonly CheckoutZoneOption[];
  readonly defaultEmail: string;
}) {
  const t = useTranslations('checkout');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';

  const [email, setEmail] = useState(defaultEmail);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [country, setCountry] = useState('Bangladesh');
  const [zoneCode, setZoneCode] = useState(zones[0]?.code ?? 'BD_DHAKA');
  const [paymentProvider, setPaymentProvider] = useState<string>('SANDBOX_SHOWCASE');
  const [idempotencyKey] = useState(() => `idem_${crypto.randomUUID()}`);
  const [couponCode, setCouponCode] = useState<string | null>(cart.couponCode);
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [quote, setQuote] = useState<CheckoutQuoteTotals>(cart.initialQuote);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshQuote(nextZoneCode: string) {
    setQuoteBusy(true);
    try {
      const res = await fetch('/api/v1/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shippingZoneCode: cart.hasPhysical ? nextZoneCode : null,
          currencyCode: cart.currencyCode,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        couponCode: string | null;
        totals: CheckoutQuoteTotals;
      };
      setQuote(data.totals);
      setCouponCode(data.couponCode);
    } finally {
      setQuoteBusy(false);
    }
  }

  async function applyOrClearCoupon(nextCode: string | null) {
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await fetch('/api/v1/cart/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: nextCode }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setCouponError(data.message ?? t('couponInvalid'));
        return;
      }
      if (nextCode) {
        setCouponInput('');
      }
      await refreshQuote(zoneCode);
    } catch {
      setCouponError(t('couponInvalid'));
    } finally {
      setCouponBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const payload = {
        customerEmail: email.trim(),
        paymentProvider,
        locale,
        currencyCode: cart.currencyCode,
        idempotencyKey,
        ...(cart.hasPhysical
          ? {
              shippingZoneCode: zoneCode,
              shippingAddress: {
                fullName: fullName.trim(),
                phone: phone.trim(),
                line1: line1.trim(),
                city: city.trim(),
                country: country.trim(),
              },
            }
          : {}),
      };

      const res = await fetch('/api/v1/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        redirectUrl?: string;
        message?: string;
      };
      if (!res.ok || !data.redirectUrl) {
        setError(data.message ?? t('errorGeneric'));
        setBusy(false);
        return;
      }

      window.dispatchEvent(new CustomEvent('eshopier:cart-updated'));
      window.location.href = data.redirectUrl;
    } catch {
      setError(t('errorGeneric'));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {cart.isDigitalOnly ? (
          <Surface tone="subtle" className="border-accent/40 p-4 text-xs text-ink">
            {t('digitalNotice')}
          </Surface>
        ) : null}

        {cart.isMixed ? (
          <Surface tone="subtle" className="border-signal/40 p-4 text-xs text-ink">
            {t('mixedNotice')}
          </Surface>
        ) : null}

        <Surface tone="elevated" className="space-y-4 p-6">
          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('emailLabel')}
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>
        </Surface>

        {cart.hasPhysical ? (
          <Surface tone="elevated" className="space-y-4 p-6">
            <h2 className="text-sm font-semibold text-ink">{t('shippingTitle')}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {t('fullName')}
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {t('phone')}
                </span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                {t('addressLine1')}
              </span>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {t('city')}
                </span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>
              <label className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {t('country')}
                </span>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                {t('zoneTitle')}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {zones.map((zone) => (
                  <button
                    key={zone.code}
                    type="button"
                    onClick={() => {
                      setZoneCode(zone.code);
                      void refreshQuote(zone.code);
                    }}
                    className={
                      zoneCode === zone.code
                        ? 'rounded-lg border border-ink bg-ink p-3 text-left text-xs text-canvas cursor-pointer'
                        : 'rounded-lg border border-hairline bg-canvas p-3 text-left text-xs text-ink-secondary hover:border-ink cursor-pointer'
                    }
                  >
                    <p className="font-medium">
                      {locale === 'bn' ? zone.nameBn : zone.nameEn}
                    </p>
                    <p className="mt-1 font-mono text-[10px] opacity-75">
                      {t('estimatedDays', {
                        min: zone.estimatedDaysMin,
                        max: zone.estimatedDaysMax,
                      })}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </Surface>
        ) : null}

        <Surface tone="elevated" className="space-y-4 p-6">
          <h2 className="text-sm font-semibold text-ink">{t('paymentTitle')}</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PAYMENT_OPTIONS.map((provider) => {
              const codDisabled = provider === 'COD' && cart.isDigitalOnly;
              const selected = paymentProvider === provider;
              return (
                <button
                  key={provider}
                  type="button"
                  disabled={codDisabled}
                  onClick={() => setPaymentProvider(provider)}
                  className={
                    selected
                      ? 'rounded-lg border border-ink bg-ink px-3 py-3 text-left font-mono text-[11px] font-medium text-canvas cursor-pointer'
                      : 'rounded-lg border border-hairline bg-canvas px-3 py-3 text-left font-mono text-[11px] text-ink-secondary hover:border-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer'
                  }
                >
                  {provider.replace('_', ' ')}
                </button>
              );
            })}
          </div>
          {cart.isDigitalOnly ? (
            <p className="text-[11px] text-ink-muted">{t('codBlocked')}</p>
          ) : null}
        </Surface>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <Surface tone="elevated" className="space-y-4 p-6">
          <h2 className="text-sm font-semibold text-ink">{t('summaryTitle')}</h2>
          <div className="divide-y divide-hairline">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-medium text-ink">
                    {item.title} × {item.quantity}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono text-[10px] text-ink-muted">
                      {item.variantName}
                    </span>
                    <Badge variant={item.productType === 'DIGITAL' ? 'accent' : 'neutral'}>
                      {formatBadgeLabel(item.productType)}
                    </Badge>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-ink">
                  {formatMoney(item.lineTotal, locale)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-hairline pt-4">
            {couponCode ? (
              <div className="flex items-center justify-between rounded-lg border border-accent/25 bg-subtle px-3 py-2 text-xs">
                <span className="font-mono text-accent">
                  {t('couponApplied', { code: couponCode })}
                </span>
                <button
                  type="button"
                  disabled={couponBusy}
                  onClick={() => void applyOrClearCoupon(null)}
                  className="text-ink-muted underline hover:text-ink cursor-pointer"
                >
                  {t('couponRemove')}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t('couponPlaceholder')}
                  className="h-9 flex-1 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs uppercase text-ink focus:border-ink focus:outline-none"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={couponBusy || !couponInput.trim()}
                  onClick={() => void applyOrClearCoupon(couponInput.trim())}
                >
                  {t('applyCoupon')}
                </Button>
              </div>
            )}
            {couponError ? (
              <p className="text-[11px] text-signal">{couponError}</p>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-hairline pt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">{t('subtotal')}</span>
              <span className="font-mono tabular-nums text-ink">
                {formatMoney(
                  { amountMinor: quote.subtotalMinor, currency: cart.currencyCode },
                  locale,
                )}
              </span>
            </div>
            {quote.discountMinor > 0 ? (
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">{t('discount')}</span>
                <span className="font-mono tabular-nums text-success">
                  -{formatMoney(
                    { amountMinor: quote.discountMinor, currency: cart.currencyCode },
                    locale,
                  )}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span className="text-ink-secondary">{t('shipping')}</span>
              <span className="font-mono tabular-nums text-ink">
                {quoteBusy
                  ? '…'
                  : quote.shippingMinor === 0
                    ? t('shippingFree')
                    : formatMoney(
                        { amountMinor: quote.shippingMinor, currency: cart.currencyCode },
                        locale,
                      )}
              </span>
            </div>
          </div>

          <div className="flex items-baseline justify-between border-t border-hairline pt-4">
            <span className="font-mono text-xs uppercase tracking-wider text-ink-muted">
              {t('total')}
            </span>
            <span className="font-mono text-xl font-semibold tabular-nums text-ink">
              {formatMoney(
                { amountMinor: quote.totalMinor, currency: cart.currencyCode },
                locale,
              )}
            </span>
          </div>

          {error ? (
            <p role="alert" className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={busy} className="w-full">
            {busy ? t('placingOrder') : t('placeOrder')}
          </Button>
        </Surface>
      </div>
    </form>
  );
}
