'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';

export function ResetPasswordForm({ token }: { readonly token: string | null }) {
  const t = useTranslations('auth');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!token) {
    return (
      <Surface tone="elevated" className="space-y-4 p-6 text-center sm:p-8">
        <p className="text-sm text-signal">{t('invalidResetToken')}</p>
        <Link
          href="/forgot-password"
          className="inline-block text-xs font-medium text-ink underline underline-offset-4"
        >
          {t('forgotPasswordLink')}
        </Link>
      </Surface>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError(t('passwordMismatch'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setError(data.message ?? t('invalidResetToken'));
        return;
      }
      setDone(true);
    } catch {
      setError(t('genericError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="p-6 sm:p-8">
      {done ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-success">{t('resetSuccessMessage')}</p>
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
              {t('newPasswordLabel')}
            </span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('confirmPasswordLabel')}
            </span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={busy} className="w-full">
            {busy ? t('resetting') : t('resetButton')}
          </Button>
        </form>
      )}
    </Surface>
  );
}
