import { ValidationError } from './errors';

export const SUPPORTED_CURRENCIES = ['BDT', 'USD', 'EUR', 'GBP'] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_FX_RATE_MICROS: Readonly<Record<CurrencyCode, number>> = {
  USD: 1_000_000,
  BDT: 120_000_000,
  EUR: 920_000,
  GBP: 790_000,
};

export interface Money {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
}

export function convertMinorCurrency(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  fxRates: Readonly<Partial<Record<CurrencyCode, number>>> = {},
): number {
  assertSafeMinorUnits(amountMinor);
  if (fromCurrency === targetCurrency) {
    return amountMinor;
  }

  const fromMicros =
    fxRates[fromCurrency] ?? DEFAULT_FX_RATE_MICROS[fromCurrency];
  const targetMicros =
    fxRates[targetCurrency] ?? DEFAULT_FX_RATE_MICROS[targetCurrency];

  const normalizedUsd =
    fromCurrency === 'USD'
      ? BigInt(amountMinor)
      : (BigInt(amountMinor) * BigInt(1_000_000) + BigInt(Math.floor(fromMicros / 2))) /
        BigInt(fromMicros);

  const converted =
    (normalizedUsd * BigInt(targetMicros) + BigInt(500_000)) / BigInt(1_000_000);
  const raw = Number(converted);

  // Unified psychological rounding for BDT minor units (nearest 10 BDT for amounts >= 100 BDT).
  if (targetCurrency === 'BDT' && raw >= 10_000) {
    return Math.round(raw / 1000) * 1000;
  }
  return raw;
}

const CURRENCY_EXPONENTS: Readonly<Record<CurrencyCode, number>> = {
  BDT: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
};

const INTL_LOCALES: Readonly<Record<'en' | 'bn', string>> = {
  en: 'en-US',
  bn: 'bn-BD',
};

export function assertSafeMinorUnits(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new ValidationError('Monetary amount must be a safe integer in minor units', {
      amountMinor,
    });
  }
}

export function toMinorUnits(amountMajor: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amountMajor)) {
    throw new ValidationError('Monetary amount must be a finite number', {
      amountMajor,
      currency,
    });
  }
  const factor = 10 ** CURRENCY_EXPONENTS[currency];
  const minor = Math.round(amountMajor * factor);
  assertSafeMinorUnits(minor);
  return minor;
}

export function fromMinorUnits(amountMinor: number, currency: CurrencyCode): number {
  assertSafeMinorUnits(amountMinor);
  const factor = 10 ** CURRENCY_EXPONENTS[currency];
  return amountMinor / factor;
}

export function formatMoney(
  money: Money,
  locale: 'en' | 'bn' = 'en',
): string {
  assertSafeMinorUnits(money.amountMinor);
  const amountMajor = fromMinorUnits(money.amountMinor, money.currency);
  const intlLocale = INTL_LOCALES[locale];
  const hasFraction = money.amountMinor % 10 ** CURRENCY_EXPONENTS[money.currency] !== 0;

  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: money.currency,
    currencyDisplay: money.currency === 'BDT' ? 'narrowSymbol' : 'symbol',
    minimumFractionDigits: hasFraction ? CURRENCY_EXPONENTS[money.currency] : 0,
    maximumFractionDigits: CURRENCY_EXPONENTS[money.currency],
  }).format(amountMajor);
}
