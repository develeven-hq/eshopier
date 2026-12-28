'use client';

import { Download, Package, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge, Button, Surface } from '@/design-system/primitives';
import { cn, formatMoney, type Money } from '@/shared';

export interface VariantPanelItem {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly isDefault: boolean;
  readonly weightGrams: number | null;
  readonly digitalFileSizeLabel: string | null;
  readonly digitalFormat: string | null;
  readonly availableQuantity: number | null;
  readonly stockStatus:
    | 'IN_STOCK'
    | 'LOW_STOCK'
    | 'OUT_OF_STOCK'
    | 'INSTANT_DIGITAL';
  readonly price: Money;
  readonly compareAtPrice: Money | null;
}

export interface ProductVariantPanelProps {
  readonly productType: 'PHYSICAL' | 'DIGITAL';
  readonly locale: 'en' | 'bn';
  readonly variants: readonly VariantPanelItem[];
}

export function ProductVariantPanel({
  productType,
  locale,
  variants,
}: ProductVariantPanelProps) {
  const tProduct = useTranslations('product');
  const tCatalog = useTranslations('catalog');

  const initialVariant = variants.find((v) => v.isDefault) ?? variants[0];
  const [selectedId, setSelectedId] = useState(initialVariant?.id ?? '');
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const activeVariant =
    variants.find((v) => v.id === selectedId) ?? initialVariant;

  if (!activeVariant) {
    return null;
  }

  async function handleAddToCart() {
    if (!activeVariant) return;
    setAdding(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId: activeVariant.id, quantity: 1 }),
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', text: tProduct('addCartError') });
        return;
      }
      setFeedback({ kind: 'ok', text: tProduct('addedToCart') });
      window.dispatchEvent(
        new CustomEvent('eshopier:cart-updated', { detail: { open: true } }),
      );
    } catch {
      setFeedback({ kind: 'err', text: tProduct('addCartError') });
    } finally {
      setAdding(false);
    }
  }

  const stockBadgeVariant =
    activeVariant.stockStatus === 'INSTANT_DIGITAL'
      ? 'accent'
      : activeVariant.stockStatus === 'LOW_STOCK'
        ? 'signal'
        : activeVariant.stockStatus === 'OUT_OF_STOCK'
          ? 'neutral'
          : 'success';

  const stockLabel =
    activeVariant.stockStatus === 'INSTANT_DIGITAL'
      ? tCatalog('stockInstantDigital')
      : activeVariant.stockStatus === 'LOW_STOCK'
        ? tCatalog('stockLowStock')
        : activeVariant.stockStatus === 'OUT_OF_STOCK'
          ? tCatalog('stockOutOfStock')
          : tCatalog('stockInStock');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-hairline pb-5">
        <div className="flex items-baseline gap-3 font-mono tabular-nums">
          <span className="text-3xl font-semibold text-ink">
            {formatMoney(activeVariant.price, locale)}
          </span>
          {activeVariant.compareAtPrice ? (
            <span className="text-base text-ink-muted line-through">
              {formatMoney(activeVariant.compareAtPrice, locale)}
            </span>
          ) : null}
        </div>
        <Badge variant={stockBadgeVariant}>{stockLabel}</Badge>
      </div>

      {variants.length > 1 ? (
        <div className="space-y-2.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {tProduct('variantLabel')}
          </p>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const selected = variant.id === activeVariant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedId(variant.id)}
                  aria-pressed={selected}
                  className={cn(
                    'rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                    selected
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-hairline bg-elevated text-ink-secondary hover:border-border-strong hover:text-ink',
                  )}
                >
                  {variant.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <Surface tone="subtle" className="divide-y divide-hairline">
        <div className="flex items-center justify-between px-4 py-2.5 text-xs">
          <span className="font-mono uppercase tracking-wider text-ink-muted">
            {tProduct('skuLabel')}
          </span>
          <span className="font-mono text-ink">{activeVariant.sku}</span>
        </div>

        {productType === 'PHYSICAL' && activeVariant.weightGrams !== null ? (
          <div className="flex items-center justify-between px-4 py-2.5 text-xs">
            <span className="font-mono uppercase tracking-wider text-ink-muted">
              {tProduct('weightLabel')}
            </span>
            <span className="font-mono tabular-nums text-ink">
              {activeVariant.weightGrams} g
            </span>
          </div>
        ) : null}

        {productType === 'DIGITAL' && activeVariant.digitalFormat ? (
          <div className="flex items-center justify-between px-4 py-2.5 text-xs">
            <span className="font-mono uppercase tracking-wider text-ink-muted">
              {tProduct('formatLabel')}
            </span>
            <span className="font-mono text-ink">{activeVariant.digitalFormat}</span>
          </div>
        ) : null}

        {productType === 'DIGITAL' && activeVariant.digitalFileSizeLabel ? (
          <div className="flex items-center justify-between px-4 py-2.5 text-xs">
            <span className="font-mono uppercase tracking-wider text-ink-muted">
              {tProduct('fileSizeLabel')}
            </span>
            <span className="font-mono text-ink">
              {activeVariant.digitalFileSizeLabel}
            </span>
          </div>
        ) : null}

        <div className="flex items-center justify-between px-4 py-2.5 text-xs">
          <span className="font-mono uppercase tracking-wider text-ink-muted">
            {tProduct('availableLabel')}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-ink">
            {productType === 'DIGITAL' ? (
              <>
                <Download className="h-3.5 w-3.5 text-accent" />
                {tProduct('instantAccess')}
              </>
            ) : (
              <>
                <Package className="h-3.5 w-3.5 text-ink-muted" />
                {tProduct('unitsLeft', {
                  count: activeVariant.availableQuantity ?? 0,
                })}
              </>
            )}
          </span>
        </div>
      </Surface>

      <div className="space-y-3">
        <Button
          size="lg"
          className="w-full"
          disabled={adding || activeVariant.stockStatus === 'OUT_OF_STOCK'}
          onClick={() => void handleAddToCart()}
        >
          <ShoppingBag className="h-4 w-4" />
          {adding ? tProduct('addingToCart') : tProduct('addToCart')}
        </Button>

        {feedback ? (
          <p
            className={cn(
              'rounded-lg border px-3 py-2 text-xs',
              feedback.kind === 'ok'
                ? 'border-success/40 bg-elevated text-success'
                : 'border-signal/40 bg-subtle text-signal',
            )}
          >
            {feedback.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}
