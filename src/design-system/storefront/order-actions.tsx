'use client';

import { Printer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

export function OrderActions({
  orderNumber,
  accessToken = null,
  canCancel,
}: {
  readonly orderNumber: string;
  readonly accessToken?: string | null;
  readonly canCancel: boolean;
}) {
  const t = useTranslations('orders');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderNumber)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: 'Customer requested cancellation',
          ...(accessToken ? { token: accessToken } : {}),
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Cancellation failed');
        setConfirming(false);
        return;
      }
      setConfirming(false);
      router.refresh();
    } catch {
      setError('Cancellation failed');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => window.print()}
      >
        <Printer className="h-3.5 w-3.5" />
        {t('printInvoice')}
      </Button>

      {canCancel ? (
        confirming ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void handleCancel()}
            >
              {busy ? t('cancelling') : t('confirmCancel')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              ✕
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirming(true)}
          >
            {t('cancelOrder')}
          </Button>
        )
      ) : null}

      {error ? (
        <p role="alert" className="w-full text-right text-xs text-signal">
          {error}
        </p>
      ) : null}
    </div>
  );
}
