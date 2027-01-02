'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Badge, Button, Surface } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';
import { formatMoney, type Money } from '@/shared';

export function SandboxPaymentPanel({
  orderNumber,
  provider,
  total,
  accessToken = null,
}: {
  readonly orderNumber: string;
  readonly provider: string;
  readonly total: Money;
  readonly accessToken?: string | null;
}) {
  const t = useTranslations('sandbox');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function trigger(outcome: 'PAID' | 'FAILED') {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/payments/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber,
          provider,
          outcome,
          ...(accessToken ? { token: accessToken } : {}),
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Simulation failed');
        setBusy(false);
        return;
      }
      const nextUrl = accessToken
        ? `/orders/${orderNumber}?token=${encodeURIComponent(accessToken)}`
        : `/orders/${orderNumber}`;
      router.push(nextUrl);
      router.refresh();
    } catch {
      setError('Simulation failed');
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="mx-auto max-w-lg space-y-6 p-8">
      <div className="space-y-2">
        <Badge variant="signal">{t('eyebrow')}</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {t('title')}
        </h1>
        <p className="text-sm text-ink-secondary">{t('subtitle')}</p>
      </div>

      <Surface tone="subtle" className="divide-y divide-hairline">
        <div className="flex justify-between px-4 py-3 text-xs">
          <span className="font-mono uppercase text-ink-muted">{t('orderLabel')}</span>
          <span className="font-mono font-semibold text-ink">{orderNumber}</span>
        </div>
        <div className="flex justify-between px-4 py-3 text-xs">
          <span className="font-mono uppercase text-ink-muted">{t('providerLabel')}</span>
          <span className="font-mono text-ink">{provider}</span>
        </div>
        <div className="flex justify-between px-4 py-3 text-xs">
          <span className="font-mono uppercase text-ink-muted">{t('totalLabel')}</span>
          <span className="font-mono text-sm font-semibold tabular-nums text-ink">
            {formatMoney(total, locale)}
          </span>
        </div>
      </Surface>

      {error ? (
        <p className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
          {error}
        </p>
      ) : null}

      <div className="space-y-2.5">
        <Button
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={() => void trigger('PAID')}
        >
          {busy ? t('processing') : t('paySuccess')}
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={() => void trigger('FAILED')}
        >
          {t('payFail')}
        </Button>
      </div>
    </Surface>
  );
}
