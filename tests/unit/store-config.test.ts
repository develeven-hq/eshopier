import { describe, expect, it } from 'vitest';
import {
  getLocalizedTagline,
  getStoreConfig,
  isCurrencySupported,
  isLocaleSupported,
  storeConfigSchema,
} from '@/modules/store-config';

describe('store-config module', () => {
  it('returns a valid default DevEleven showcase config', () => {
    const config = getStoreConfig();
    const parsed = storeConfigSchema.safeParse(config);

    expect(parsed.success).toBe(true);
    expect(config.brandName).toBe('eShopier');
    expect(config.organization).toBe('DevEleven');
    expect(config.supportedLocales).toEqual(['en', 'bn']);
    expect(config.supportedCurrencies).toEqual(['BDT', 'USD', 'EUR', 'GBP']);
    expect(config.enabledCouriers).toContain('STEADFAST');
    expect(config.enabledPaymentGateways).toContain('STRIPE');
  });

  it('validates supported locales and currencies', () => {
    const config = getStoreConfig();

    expect(isLocaleSupported(config, 'en')).toBe(true);
    expect(isLocaleSupported(config, 'bn')).toBe(true);
    expect(isLocaleSupported(config, 'fr')).toBe(false);

    expect(isCurrencySupported(config, 'BDT')).toBe(true);
    expect(isCurrencySupported(config, 'USD')).toBe(true);
    expect(isCurrencySupported(config, 'JPY')).toBe(false);
  });

  it('returns localized tagline for English and Bengali', () => {
    const config = getStoreConfig();

    expect(getLocalizedTagline(config, 'en')).toBe(config.tagline.en);
    expect(getLocalizedTagline(config, 'bn')).toBe(config.tagline.bn);
  });
});
