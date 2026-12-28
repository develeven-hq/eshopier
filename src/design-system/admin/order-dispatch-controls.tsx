'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

const CARRIERS = ['STEADFAST', 'PATHAO', 'REDX', 'GLOBAL_GENERIC'] as const;
const NEXT_STATUSES = [
  'PICKUP_REQUESTED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export function OrderDispatchControls({
  orderId,
  fulfillmentGroupId,
  existingShipmentId,
  existingShipmentStatus,
}: {
  readonly orderId: string;
  readonly fulfillmentGroupId: string;
  readonly existingShipmentId: string | null;
  readonly existingShipmentStatus: string | null;
}) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [carrier, setCarrier] = useState<string>('STEADFAST');
  const [nextStatus, setNextStatus] = useState<string>('IN_TRANSIT');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDispatch() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/shipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, fulfillmentGroupId, carrier }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Dispatch failed');
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvance() {
    if (!existingShipmentId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/shipments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipmentId: existingShipmentId,
          nextStatus,
          location: 'Dhaka Hub',
          description: `Status updated via Admin Console to ${nextStatus}.`,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Update failed');
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (existingShipmentStatus === 'DELIVERED') {
    return null;
  }

  return (
    <div className="space-y-1.5">
      {!existingShipmentId ? (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            className="h-8 rounded-lg border border-hairline bg-canvas px-2 font-mono text-[11px] text-ink"
          >
            {CARRIERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Button size="sm" disabled={busy} onClick={() => void handleDispatch()}>
            {t('dispatchBtn')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            className="h-8 rounded-lg border border-hairline bg-canvas px-2 font-mono text-[11px] text-ink"
          >
            {NEXT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void handleAdvance()}
          >
            {t('advanceBtn')}
          </Button>
        </div>
      )}
      {error ? <p className="text-[11px] text-signal">{error}</p> : null}
    </div>
  );
}
