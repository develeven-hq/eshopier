'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import {
  CURRENCY_COOKIE_NAME,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from '@/shared';

export interface CurrencySwitcherProps {
  readonly activeCurrency: CurrencyCode;
}

export function CurrencySwitcher({ activeCurrency }: CurrencySwitcherProps) {
  const t = useTranslations('nav');
  const router = useRouter();

  function handleChange(nextCurrency: CurrencyCode) {
    if (nextCurrency === activeCurrency) return;
    document.cookie = `${CURRENCY_COOKIE_NAME}=${nextCurrency}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <label className="relative inline-flex h-8 items-center">
      <span className="sr-only">{t('currencyLabel')}</span>
      <select
        value={activeCurrency}
        onChange={(e) => handleChange(e.target.value as CurrencyCode)}
        aria-label={t('currencyLabel')}
        className="h-8 rounded-lg border border-hairline bg-elevated px-2 font-mono text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink focus:border-ink focus:outline-none cursor-pointer"
      >
        {SUPPORTED_CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </label>
  );
}
