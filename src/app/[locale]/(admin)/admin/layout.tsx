import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/design-system/auth';
import {
  Badge,
  getButtonClassName,
  Surface,
} from '@/design-system/primitives';
import { LocaleSwitcher } from '@/design-system/storefront';
import { Link, redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getLiveStoreConfig } from '@/modules/store-config';

export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const reqHeaders = await headers();
  const sessionUser = process.env.DATABASE_URL
    ? await getSessionFromHeaders(reqHeaders)
    : null;

  if (!sessionUser) {
    redirect({ href: '/sign-in?next=/admin', locale });
    return null;
  }

  const [tAdmin, storeConfig] = await Promise.all([
    getTranslations('admin'),
    getLiveStoreConfig(),
  ]);

  if (!canAccessAdmin(sessionUser.role)) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-16">
        <Surface tone="elevated" className="w-full space-y-4 p-8 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-signal/40 bg-subtle text-signal">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold text-ink">
            {tAdmin('forbiddenTitle')}
          </h1>
          <p className="text-sm text-ink-secondary">{tAdmin('forbiddenDesc')}</p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/" className={getButtonClassName('outline', 'sm')}>
              {tAdmin('backToStore')}
            </Link>
            <SignOutButton />
          </div>
        </Surface>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-hairline bg-elevated">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-mono text-xs text-ink-secondary transition-colors hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {tAdmin('backToStore')}
            </Link>
            <span className="h-4 w-px bg-hairline" aria-hidden="true" />
            <span className="text-sm font-semibold text-ink">
              {storeConfig.brandName}
            </span>
            <Badge variant="accent">{tAdmin('eyebrow')}</Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono text-[11px] text-ink-muted sm:inline">
              {sessionUser.email}
            </span>
            <LocaleSwitcher />
            <SignOutButton />
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl items-center gap-6 overflow-x-auto border-t border-hairline px-4 py-2.5 text-xs font-medium text-ink-secondary sm:px-6">
          <Link href="/admin" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navOverview')}
          </Link>
          <Link href="/admin/products" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navProducts')}
          </Link>
          <Link href="/admin/coupons" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navCoupons')}
          </Link>
          <Link href="/admin/orders" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navOrders')}
          </Link>
          <Link href="/admin/ai" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navAi')}
          </Link>
          <Link href="/admin/settings" className="hover:text-ink whitespace-nowrap">
            {tAdmin('navSettings')}
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}
