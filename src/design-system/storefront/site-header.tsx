import { Search } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { CurrencyCode } from '@/shared';
import { CartDrawer } from './cart-drawer';
import { CurrencySwitcher } from './currency-switcher';
import { LocaleSwitcher } from './locale-switcher';
import { ThemeToggle } from './theme-toggle';

export interface SiteHeaderProps {
  readonly brandName: string;
  readonly organization: string;
  readonly activeCurrency: CurrencyCode;
  readonly isAuthenticated: boolean;
  readonly isAdmin: boolean;
}

export async function SiteHeader({
  brandName,
  organization,
  activeCurrency,
  isAuthenticated,
  isAdmin,
}: SiteHeaderProps) {
  const t = await getTranslations('nav');

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link href="/" className="flex items-baseline gap-2.5">
            <span className="text-base font-semibold tracking-tight text-ink">
              {brandName}
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-ink-muted sm:inline">
              / {organization}
            </span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 text-sm text-ink-secondary lg:flex"
          >
            <Link href="/catalog" className="transition-colors hover:text-ink">
              {t('catalog')}
            </Link>
            <Link
              href="/catalog?type=PHYSICAL"
              className="transition-colors hover:text-ink"
            >
              {t('physical')}
            </Link>
            <Link
              href="/catalog?type=DIGITAL"
              className="transition-colors hover:text-ink"
            >
              {t('digital')}
            </Link>
            <Link href="/track" className="transition-colors hover:text-ink">
              {t('track')}
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/search"
            aria-label={t('search')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
          >
            <Search className="h-3.5 w-3.5" />
          </Link>
          <CartDrawer />
          <CurrencySwitcher activeCurrency={activeCurrency} />
          <LocaleSwitcher />
          <ThemeToggle />

          {isAdmin ? (
            <Link
              href="/admin"
              className="hidden h-8 items-center rounded-lg border border-accent/40 bg-elevated px-2.5 font-mono text-[11px] font-medium text-accent transition-colors hover:border-accent sm:inline-flex"
            >
              {t('admin')}
            </Link>
          ) : null}

          <Link
            href={isAuthenticated ? '/account' : '/sign-in'}
            className="inline-flex h-8 items-center rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink transition-colors hover:border-ink"
          >
            {isAuthenticated ? t('account') : t('signIn')}
          </Link>
        </div>
      </div>
    </header>
  );
}
