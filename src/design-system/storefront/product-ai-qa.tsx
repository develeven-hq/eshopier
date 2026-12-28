'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';

export function ProductAiQa({ productSlug }: { readonly productSlug: string }) {
  const t = useTranslations('product');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/v1/ai/product-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productSlug, question: question.trim(), locale }),
      });
      if (!res.ok) {
        setAnswer(t('qaError'));
        return;
      }
      const data = (await res.json()) as { answer: string };
      setAnswer(data.answer);
    } catch {
      setAnswer(t('qaError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="space-y-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-ink">{t('qaTitle')}</h3>
        <p className="mt-1 text-xs text-ink-secondary">{t('qaSubtitle')}</p>
      </div>
      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t('qaPlaceholder')}
          className="h-9 flex-1 rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none"
        />
        <Button type="submit" variant="outline" size="sm" disabled={busy}>
          {t('qaSubmit')}
        </Button>
      </form>
      {answer ? (
        <p className="border-t border-hairline pt-3 text-xs leading-relaxed text-ink-secondary">
          {answer}
        </p>
      ) : null}
    </Surface>
  );
}
