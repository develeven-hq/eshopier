'use client';

import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

export function ProductReviewForm({ productSlug }: { readonly productSlug: string }) {
  const t = useTranslations('product');
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSubmitted(false);
    try {
      const res = await fetch(
        `/api/v1/products/${encodeURIComponent(productSlug)}/reviews`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rating,
            title: title.trim(),
            body: body.trim(),
          }),
        },
      );
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Could not submit review');
        return;
      }
      setTitle('');
      setBody('');
      setSubmitted(true);
      router.refresh();
    } catch {
      setError('Could not submit review');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="p-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <h3 className="text-sm font-semibold text-ink">{t('writeReviewTitle')}</h3>

        <div className="space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('ratingLabel')}
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`${star} stars`}
                className="cursor-pointer p-0.5"
              >
                <Star
                  className={
                    star <= rating
                      ? 'h-4 w-4 fill-signal text-signal'
                      : 'h-4 w-4 text-hairline'
                  }
                />
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('reviewTitleLabel')}
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('reviewBodyLabel')}
          </span>
          <textarea
            required
            rows={3}
            minLength={10}
            maxLength={1200}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-lg border border-hairline bg-canvas p-3 text-xs text-ink focus:border-ink focus:outline-none"
          />
        </label>

        {error ? (
          <p role="alert" className="text-xs text-signal">
            {error}
          </p>
        ) : null}
        {submitted ? (
          <p className="text-xs text-success">{t('reviewSubmitted')}</p>
        ) : null}

        <Button type="submit" size="sm" disabled={busy}>
          {busy ? t('submittingReview') : t('submitReview')}
        </Button>
      </form>
    </Surface>
  );
}
