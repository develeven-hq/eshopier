'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from './auth-client';

export function SignUpForm({ nextPath }: { readonly nextPath?: string | undefined }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const [name, setName] = useState('');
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
      const result = await authClient.signUp.email({
        name: name.trim(),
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

  return (
    <Surface tone="elevated" className="p-6 sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="name" className="block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {t('nameLabel')}
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
          />
        </div>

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
          <label htmlFor="password" className="block font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            {t('passwordLabel')}
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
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
          {isPending ? t('creatingAccount') : t('signUpButton')}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-ink-secondary">
        {t('haveAccount')}{' '}
        <Link
          href={safeNext ? `/sign-in?next=${encodeURIComponent(safeNext)}` : '/sign-in'}
          className="font-medium text-ink underline underline-offset-4"
        >
          {t('signInLink')}
        </Link>
      </p>
    </Surface>
  );
}
