'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/shared';

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('nav');

  function switchTo(nextLocale: 'en' | 'bn') {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div
      role="group"
      aria-label={t('switchLocale')}
      className="inline-flex h-8 items-center rounded-lg border border-hairline bg-elevated p-0.5 font-mono text-[11px]"
    >
      <button
        type="button"
        onClick={() => switchTo('en')}
        aria-pressed={locale === 'en'}
        className={cn(
          'h-full rounded-md px-2 transition-colors cursor-pointer',
          locale === 'en'
            ? 'bg-ink text-canvas font-medium'
            : 'text-ink-muted hover:text-ink',
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => switchTo('bn')}
        aria-pressed={locale === 'bn'}
        className={cn(
          'h-full rounded-md px-2 transition-colors cursor-pointer',
          locale === 'bn'
            ? 'bg-ink text-canvas font-medium'
            : 'text-ink-muted hover:text-ink',
        )}
      >
        বাংলা
      </button>
    </div>
  );
}
