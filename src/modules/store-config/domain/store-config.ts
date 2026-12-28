import type { CurrencyCode } from '@/shared';
import type {
  CourierProviderId,
  PaymentGatewayId,
  SupportedLocale,
} from '../schemas';

export interface StoreConfig {
  readonly brandName: string;
  readonly organization: string;
  readonly tagline: Readonly<Record<SupportedLocale, string>>;
  readonly supportEmail: string;
  readonly defaultLocale: SupportedLocale;
  readonly supportedLocales: readonly SupportedLocale[];
  readonly defaultCurrency: CurrencyCode;
  readonly supportedCurrencies: readonly CurrencyCode[];
  readonly enabledPaymentGateways: readonly PaymentGatewayId[];
  readonly enabledCouriers: readonly CourierProviderId[];
  readonly sandboxPaymentsEnabled: boolean;
}

export function isLocaleSupported(
  config: StoreConfig,
  locale: string,
): locale is SupportedLocale {
  return config.supportedLocales.includes(locale as SupportedLocale);
}

export function isCurrencySupported(
  config: StoreConfig,
  currency: string,
): currency is CurrencyCode {
  return config.supportedCurrencies.includes(currency as CurrencyCode);
}

export function getLocalizedTagline(
  config: StoreConfig,
  locale: SupportedLocale,
): string {
  return config.tagline[locale] ?? config.tagline[config.defaultLocale];
}
