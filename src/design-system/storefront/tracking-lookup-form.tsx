'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

export function TrackingLookupForm() {
  const t = useTranslations('track');
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = orderNumber.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder={t('placeholder')}
          className="h-11 flex-1 rounded-lg border border-hairline bg-elevated px-4 font-mono text-sm uppercase text-ink placeholder:normal-case placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
        <Button type="submit" size="lg">
          {t('submit')}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => router.push('/track/ESH-2026-000101')}
        className="font-mono text-xs text-ink-secondary underline underline-offset-4 hover:text-ink cursor-pointer"
      >
        {t('trySample')}
      </button>
    </div>
  );
}
