'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Surface } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';
import { formatMoney, type CurrencyCode } from '@/shared';

export interface AdminCouponItem {
  readonly id: string;
  readonly code: string;
  readonly type: 'PERCENTAGE' | 'FIXED_MINOR';
  readonly value: number;
  readonly currencyCode: CurrencyCode | null;
  readonly minSubtotalMinor: number;
  readonly maxUses: number | null;
  readonly usedCount: number;
  readonly active: boolean;
  readonly expiresAt: string | null;
}

export function CouponManager({
  coupons,
  locale,
}: {
  readonly coupons: readonly AdminCouponItem[];
  readonly locale: 'en' | 'bn';
}) {
  const t = useTranslations('admin');
  const router = useRouter();

  const [code, setCode] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED_MINOR'>('PERCENTAGE');
  const [value, setValue] = useState('10');
  const [minSubtotal, setMinSubtotal] = useState('0');
  const [maxUses, setMaxUses] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const numericValue =
        type === 'PERCENTAGE'
          ? Math.max(1, Math.min(100, Math.floor(Number(value) || 1)))
          : Math.max(1, Math.round(Number(value) * 100));
      const minSubtotalMinor = Math.max(0, Math.round(Number(minSubtotal) * 100));
      const maxUsesNum = maxUses.trim() ? Math.max(1, Math.floor(Number(maxUses))) : null;

      const res = await fetch('/api/v1/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          type,
          value: numericValue,
          currencyCode: type === 'FIXED_MINOR' ? 'USD' : null,
          minSubtotalMinor,
          maxUses: maxUsesNum,
          active: true,
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Failed to create coupon');
        return;
      }
      setCode('');
      setMaxUses('');
      setNotice(t('couponSaved'));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(coupon: AdminCouponItem) {
    setBusyId(coupon.id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/coupons/${coupon.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !coupon.active }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Failed to update coupon');
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(couponId: string) {
    setBusyId(couponId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/coupons/${couponId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Failed to delete coupon');
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Surface tone="elevated" className="p-6">
        <form onSubmit={handleCreate} className="space-y-4">
          <h2 className="text-sm font-semibold text-ink">{t('createCouponTitle')}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SUMMER15"
              className="h-9 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs uppercase text-ink"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'PERCENTAGE' | 'FIXED_MINOR')}
              className="h-9 rounded-lg border border-hairline bg-canvas px-2 text-xs text-ink"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED_MINOR">Fixed (USD)</option>
            </select>
            <input
              type="number"
              required
              step={type === 'PERCENTAGE' ? '1' : '0.01'}
              min="1"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={type === 'PERCENTAGE' ? '10' : '20.00'}
              className="h-9 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
              placeholder="Min USD"
              className="h-9 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
            <input
              type="number"
              min="1"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Max uses"
              className="h-9 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            />
          </div>
          {error ? (
            <p role="alert" className="text-xs text-signal">
              {error}
            </p>
          ) : null}
          {notice ? <p className="text-xs text-success">{notice}</p> : null}
          <Button type="submit" size="sm" disabled={busy}>
            {t('createCouponBtn')}
          </Button>
        </form>
      </Surface>

      <div className="space-y-3">
        {coupons.map((coupon) => (
          <Surface
            key={coupon.id}
            tone="elevated"
            className="flex flex-wrap items-center justify-between gap-4 p-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-ink">
                  {coupon.code}
                </span>
                <Badge variant={coupon.active ? 'success' : 'neutral'}>
                  {coupon.active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-ink-muted">
                {coupon.type === 'PERCENTAGE'
                  ? `${coupon.value}% off`
                  : `${formatMoney(
                      {
                        amountMinor: coupon.value,
                        currency: coupon.currencyCode ?? 'USD',
                      },
                      locale,
                    )} off`}
                {' · '}Used {coupon.usedCount}
                {coupon.maxUses !== null ? `/${coupon.maxUses}` : ''}
                {coupon.minSubtotalMinor > 0
                  ? ` · Min ${formatMoney(
                      { amountMinor: coupon.minSubtotalMinor, currency: 'USD' },
                      locale,
                    )}`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === coupon.id}
                onClick={() => void handleToggle(coupon)}
              >
                {coupon.active ? t('deactivateBtn') : t('activateBtn')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busyId === coupon.id}
                onClick={() => void handleDelete(coupon.id)}
              >
                {t('deleteBtn')}
              </Button>
            </div>
          </Surface>
        ))}
      </div>
    </div>
  );
}
