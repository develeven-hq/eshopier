import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Surface } from '@/design-system/primitives';
import { routing } from '@/i18n/routing';
import { getAdminSearchIntelligence } from '@/modules/ai';
import { getAdminOverviewStats } from '@/modules/catalog';
import { getTotalUserCount } from '@/modules/identity';
import { getAdminOrderKpis } from '@/modules/orders';
import { formatMoney } from '@/shared';

export default async function AdminOverviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tAdmin, stats, orderKpis, searchIntel, totalUsers] = await Promise.all([
    getTranslations('admin'),
    getAdminOverviewStats(),
    getAdminOrderKpis(),
    getAdminSearchIntelligence(),
    getTotalUserCount(),
  ]);

  const metrics = [
    { label: tAdmin('totalOrders'), value: String(orderKpis.totalOrders) },
    { label: tAdmin('paidOrders'), value: String(orderKpis.paidOrders) },
    {
      label: tAdmin('revenueApprox'),
      value: formatMoney(
        { amountMinor: orderKpis.revenueUsdCentsApprox, currency: 'USD' },
        locale as 'en' | 'bn',
      ),
    },
    { label: tAdmin('totalProducts'), value: String(stats.totalProducts) },
    { label: tAdmin('lowStockVariants'), value: String(stats.lowStockVariants) },
    { label: tAdmin('zeroSearches'), value: String(searchIntel.zeroResultSearches) },
    { label: tAdmin('physicalProducts'), value: String(stats.physicalProducts) },
    { label: tAdmin('digitalProducts'), value: String(stats.digitalProducts) },
    { label: tAdmin('totalUsers'), value: String(totalUsers) },
  ];

  return (
    <div className="space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('title')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">{tAdmin('subtitle')}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((metric) => (
          <Surface key={metric.label} tone="elevated" className="p-6">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {metric.label}
            </p>
            <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-ink">
              {metric.value}
            </p>
          </Surface>
        ))}
      </div>
    </div>
  );
}
