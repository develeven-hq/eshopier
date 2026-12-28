import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import {
  ConciergeDrawer,
  SiteFooter,
  SiteHeader,
} from '@/design-system/storefront';
import { canAccessAdmin, getSessionFromHeaders } from '@/modules/identity';
import { getLiveStoreConfig } from '@/modules/store-config';
import { CURRENCY_COOKIE_NAME, parseCurrencyCookie } from '@/shared';

export default async function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  const storeConfig = await getLiveStoreConfig();
  const cookieStore = await cookies();
  const activeCurrency = parseCurrencyCookie(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
    storeConfig.defaultCurrency,
  );

  let isAuthenticated = false;
  let isAdmin = false;

  if (process.env.DATABASE_URL) {
    try {
      const reqHeaders = await headers();
      const sessionUser = await getSessionFromHeaders(reqHeaders);
      isAuthenticated = sessionUser !== null;
      isAdmin = sessionUser !== null && canAccessAdmin(sessionUser.role);
    } catch {
      // Keep storefront shell resilient if database is temporarily unreachable.
    }
  }

  return (
    <>
      <SiteHeader
        brandName={storeConfig.brandName}
        organization={storeConfig.organization}
        activeCurrency={activeCurrency}
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
      />
      <main className="flex-1">{children}</main>
      <SiteFooter
        brandName={storeConfig.brandName}
        organization={storeConfig.organization}
        supportEmail={storeConfig.supportEmail}
      />
      <ConciergeDrawer />
    </>
  );
}
