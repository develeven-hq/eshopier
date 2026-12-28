import { SUPPORTED_CURRENCIES, type CurrencyCode } from './money';

export const CURRENCY_COOKIE_NAME = 'eshopier-currency';

export function parseCurrencyCookie(
  rawValue: string | undefined | null,
  fallback: CurrencyCode = 'USD',
): CurrencyCode {
  if (!rawValue) {
    return fallback;
  }
  const upper = rawValue.toUpperCase();
  if ((SUPPORTED_CURRENCIES as readonly string[]).includes(upper)) {
    return upper as CurrencyCode;
  }
  return fallback;
}
