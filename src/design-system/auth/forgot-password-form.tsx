'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';

export function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const prefix = locale === 'bn' ? '/bn' : '';
      const redirectTo = `${window.location.origin}${prefix}/reset-password`;
      await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), redirectTo }),
      });
      // Always show generic success message to prevent account enumeration.
      setSent(true);
    } catch {
      setError(t('genericError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="p-6 sm:p-8">
      {sent ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-ink">{t('resetSentMessage')}</p>
          <Link
            href="/sign-in"
            className="inline-block text-xs font-medium text-ink underline underline-offset-4"
          >
            {t('signInLink')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('emailLabel')}
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={busy} className="w-full">
            {busy ? t('sendingReset') : t('sendResetButton')}
          </Button>

          <p className="pt-2 text-center text-xs text-ink-secondary">
            <Link href="/sign-in" className="font-medium text-ink underline underline-offset-4">
              {t('signInLink')}
            </Link>
          </p>
        </form>
      )}
    </Surface>
  );
}
