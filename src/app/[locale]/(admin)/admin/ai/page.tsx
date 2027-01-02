import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AiEnrichmentPanel } from '@/design-system/admin';
import { Badge, Surface } from '@/design-system/primitives';
import { routing } from '@/i18n/routing';
import { getAdminSearchIntelligence } from '@/modules/ai';
import { listCategories } from '@/modules/catalog';

export default async function AdminAiPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tAdmin, intel, categories] = await Promise.all([
    getTranslations('admin'),
    getAdminSearchIntelligence(),
    listCategories(locale as 'en' | 'bn'),
  ]);

  return (
    <div className="space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('aiTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">{tAdmin('aiSubtitle')}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Surface tone="elevated" className="divide-y divide-hairline">
          <div className="flex items-center justify-between px-5 py-3">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {tAdmin('demandGapsTitle')}
            </h2>
            <Badge variant="signal">{intel.zeroResultSearches}</Badge>
          </div>
          {intel.demandGaps.length === 0 ? (
            <p className="p-5 text-xs text-ink-secondary">{tAdmin('noSearchLogs')}</p>
          ) : (
            intel.demandGaps.map((gap) => (
              <div key={gap.query} className="flex items-center justify-between px-5 py-3 text-xs">
                <span className="font-medium text-ink">{gap.query}</span>
                <span className="font-mono text-signal">{gap.count}×</span>
              </div>
            ))
          )}
        </Surface>

        <Surface tone="elevated" className="divide-y divide-hairline">
          <div className="flex items-center justify-between px-5 py-3">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              {tAdmin('topQueriesTitle')}
            </h2>
            <Badge variant="neutral">{intel.totalSearches}</Badge>
          </div>
          {intel.topQueries.length === 0 ? (
            <p className="p-5 text-xs text-ink-secondary">{tAdmin('noSearchLogs')}</p>
          ) : (
            intel.topQueries.map((entry) => (
              <div key={entry.query} className="flex items-center justify-between px-5 py-3 text-xs">
                <span className="font-medium text-ink">{entry.query}</span>
                <span className="font-mono text-ink-muted">{entry.count}×</span>
              </div>
            ))
          )}
        </Surface>
      </div>

      <AiEnrichmentPanel
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
