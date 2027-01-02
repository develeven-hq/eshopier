import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { CouponManager } from '@/design-system/admin';
import { routing } from '@/i18n/routing';
import { listAllCoupons } from '@/modules/pricing';

export default async function AdminCouponsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const activeLocale = locale as 'en' | 'bn';

  const [tAdmin, coupons] = await Promise.all([
    getTranslations('admin'),
    listAllCoupons(),
  ]);

  return (
    <div className="space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('couponsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tAdmin('couponsSubtitle')}
        </p>
      </header>

      <CouponManager coupons={coupons} locale={activeLocale} />
    </div>
  );
}
