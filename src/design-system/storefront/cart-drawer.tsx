'use client';

import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, getButtonClassName } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';
import { formatMoney, type CurrencyCode, type Money } from '@/shared';

interface CartLinePayload {
  id: string;
  productSlug: string;
  productType: 'PHYSICAL' | 'DIGITAL';
  variantId: string;
  sku: string;
  title: string;
  variantName: string;
  imageUrl: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
}

interface CartPayload {
  id: string;
  couponCode: string | null;
  currencyCode: CurrencyCode;
  items: CartLinePayload[];
  subtotal: Money;
  analysis: {
    hasPhysical: boolean;
    hasDigital: boolean;
    isDigitalOnly: boolean;
    isMixed: boolean;
    itemCount: number;
  };
}

export function CartDrawer() {
  const t = useTranslations('cart');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';
  const [open, setOpen] = useState(false);
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCart = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/cart', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { cart: CartPayload };
      setCart(data.cart);
      setError(null);
    } catch {
      // Keep UI quiet when DB isn't configured yet.
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function syncCart() {
      try {
        const res = await fetch('/api/v1/cart', { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { cart: CartPayload };
        if (active) {
          setCart(data.cart);
          setError(null);
        }
      } catch {
        // Keep UI quiet when DB isn't configured yet.
      }
    }

    void syncCart();

    function onCartUpdated(event: Event) {
      void syncCart();
      const custom = event as CustomEvent<{ open?: boolean }>;
      if (custom.detail?.open) {
        setOpen(true);
      }
    }
    window.addEventListener('eshopier:cart-updated', onCartUpdated);
    return () => {
      active = false;
      window.removeEventListener('eshopier:cart-updated', onCartUpdated);
    };
  }, []);

  async function updateQty(variantId: string, nextQty: number) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/cart/items/${encodeURIComponent(variantId)}`,
        nextQty <= 0
          ? { method: 'DELETE' }
          : {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ quantity: nextQty }),
            },
      );
      const data = (await res.json()) as { cart?: CartPayload; message?: string };
      if (!res.ok) {
        setError(data.message ?? t('dbError'));
        return;
      }
      if (data.cart) setCart(data.cart);
    } finally {
      setBusy(false);
    }
  }

  async function handleCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/cart/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim() || null }),
      });
      const data = (await res.json()) as { cart?: CartPayload; message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Invalid coupon');
        return;
      }
      if (data.cart) {
        setCart(data.cart);
        setCouponInput('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function clearCoupon() {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/cart/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: null }),
      });
      const data = (await res.json()) as { cart?: CartPayload };
      if (res.ok && data.cart) setCart(data.cart);
    } finally {
      setBusy(false);
    }
  }

  const itemCount = cart?.analysis.itemCount ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void loadCart();
        }}
        aria-label={t('title')}
        className="relative inline-flex h-8 items-center gap-1.5 rounded-lg border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink transition-colors hover:border-ink cursor-pointer"
      >
        <ShoppingBag className="h-3.5 w-3.5" />
        <span className="font-mono text-[11px] tabular-nums">{itemCount}</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/40">
          <div className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-canvas">
            <div className="flex h-16 items-center justify-between border-b border-hairline px-5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-ink">{t('title')}</h2>
                {cart && cart.items.length > 0 ? (
                  <Badge variant={cart.analysis.isMixed ? 'signal' : cart.analysis.isDigitalOnly ? 'accent' : 'neutral'}>
                    {cart.analysis.isMixed
                      ? t('hybridBadge')
                      : cart.analysis.isDigitalOnly
                        ? t('digitalOnlyBadge')
                        : t('physicalOnlyBadge')}
                  </Badge>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('close')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {error ? (
                <p className="mb-4 rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
                  {error}
                </p>
              ) : null}

              {!cart || cart.items.length === 0 ? (
                <p className="py-16 text-center text-sm text-ink-secondary">
                  {t('empty')}
                </p>
              ) : (
                <div className="space-y-4">
                  {cart.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3 rounded-xl border border-hairline bg-elevated p-3"
                    >
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        width={80}
                        height={64}
                        unoptimized={item.imageUrl.endsWith('.svg')}
                        className="h-16 w-20 shrink-0 rounded-lg border border-hairline object-cover"
                      />
                      <div className="flex flex-1 flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/products/${item.productSlug}`}
                              onClick={() => setOpen(false)}
                              className="text-xs font-semibold text-ink hover:underline"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void updateQty(item.variantId, 0)}
                              aria-label={t('remove')}
                              className="text-ink-muted hover:text-signal cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="font-mono text-[10px] text-ink-muted">
                            {item.variantName} · {item.productType}
                          </p>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-hairline">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void updateQty(item.variantId, item.quantity - 1)}
                              className="px-2 py-1 text-ink-secondary hover:text-ink cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2.5 font-mono text-xs tabular-nums text-ink">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void updateQty(item.variantId, item.quantity + 1)}
                              className="px-2 py-1 text-ink-secondary hover:text-ink cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                            {formatMoney(item.lineTotal, locale)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart && cart.items.length > 0 ? (
              <div className="space-y-4 border-t border-hairline bg-elevated p-5">
                {cart.couponCode ? (
                  <div className="flex items-center justify-between rounded-lg border border-accent/30 bg-subtle px-3 py-2 text-xs">
                    <span className="font-mono text-accent">
                      {t('couponApplied', { code: cart.couponCode })}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void clearCoupon()}
                      className="text-ink-muted underline hover:text-ink cursor-pointer"
                    >
                      {t('couponRemove')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={t('couponPlaceholder')}
                      className="h-9 flex-1 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs uppercase text-ink focus:border-ink focus:outline-none"
                    />
                    <Button type="submit" variant="outline" size="sm" disabled={busy}>
                      {t('applyCoupon')}
                    </Button>
                  </form>
                )}

                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-wider text-ink-muted font-mono">
                    {t('subtotal')}
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-ink">
                    {formatMoney(cart.subtotal, locale)}
                  </span>
                </div>

                <Link
                  href="/checkout"
                  onClick={() => setOpen(false)}
                  className={getButtonClassName('primary', 'lg', 'w-full')}
                >
                  {t('checkoutCta')}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
