'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

const CANCELLABLE = new Set(['PENDING_PAYMENT', 'COD_CONFIRMED', 'PROCESSING']);
const REFUNDABLE = new Set(['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'REFUND_REQUESTED']);

export function OrderRefundButton({
  orderNumber,
  status,
}: {
  readonly orderNumber: string;
  readonly status: string;
}) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [confirmMode, setConfirmMode] = useState<'cancel' | 'refund' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canCancel = CANCELLABLE.has(status);
  const canRefund = REFUNDABLE.has(status);

  if (!canCancel && !canRefund) {
    return null;
  }

  async function execute(mode: 'cancel' | 'refund') {
    setBusy(true);
    setError(null);
    try {
      const url =
        mode === 'refund'
          ? `/api/v1/admin/orders/${encodeURIComponent(orderNumber)}/refund`
          : `/api/v1/orders/${encodeURIComponent(orderNumber)}/cancel`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: mode === 'refund' ? 'Refund issued via Admin Console' : 'Cancelled via Admin Console',
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Action failed');
        setConfirmMode(null);
        return;
      }
      setConfirmMode(null);
      router.refresh();
    } catch {
      setError('Action failed');
      setConfirmMode(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {confirmMode ? (
        <>
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => void execute(confirmMode)}
          >
            {t('confirmAction')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setConfirmMode(null)}
          >
            ✕
          </Button>
        </>
      ) : (
        <>
          {canRefund ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmMode('refund')}
            >
              {t('refundBtn')}
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmMode('cancel')}
            >
              {t('cancelOrderBtn')}
            </Button>
          ) : null}
        </>
      )}
      {error ? <span className="text-[11px] text-signal">{error}</span> : null}
    </div>
  );
}
