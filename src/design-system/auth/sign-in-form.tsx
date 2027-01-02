'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from './auth-client';

export function SignInForm({ nextPath }: { readonly nextPath?: string | undefined }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const safeNext =
    nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath.replace(/^\/bn(?=\/|$)/, '') || '/'
      : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

      if (result.error) {
        setError(result.error.message ?? t('genericError'));
        setIsPending(false);
        return;
      }

      router.push(safeNext ?? '/account');
      router.refresh();
    } catch {
      setError(t('genericError'));
      setIsPending(false);
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="space-y-6">
      <Surface tone="elevated" className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {t('emailLabel')}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                {t('passwordLabel')}
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-ink-secondary hover:text-ink hover:underline underline-offset-4"
              >
                {t('forgotPasswordLink')}
              </Link>
            </div>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" disabled={isPending} className="w-full">
            {isPending ? t('signingIn') : t('signInButton')}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-ink-secondary">
          {t('noAccount')}{' '}
          <Link
            href={safeNext ? `/sign-up?next=${encodeURIComponent(safeNext)}` : '/sign-up'}
            className="font-medium text-ink underline underline-offset-4"
          >
            {t('createLink')}
          </Link>
        </p>
      </Surface>

      <Surface tone="subtle" className="space-y-3 p-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
          {t('demoHintTitle')}
        </p>
        <div className="space-y-1 font-mono text-xs text-ink-secondary">
          <p>{t('demoAdminLabel')}: admin@develeven.net</p>
          <p>{t('demoCustomerLabel')}: customer@develeven.net</p>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fillDemo('admin@develeven.net', 'AdminPass123!')}
          >
            {t('demoFillAdmin')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fillDemo('customer@develeven.net', 'CustomerPass123!')}
          >
            {t('demoFillCustomer')}
          </Button>
        </div>
      </Surface>
    </div>
  );
}
