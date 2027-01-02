import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Badge, formatBadgeLabel, Surface } from '@/design-system/primitives';
import { TrackingLookupForm } from '@/design-system/storefront';
import { routing } from '@/i18n/routing';
import { getPublicOrderTracking } from '@/modules/shipping';

export default async function TrackOrderPage({
  params,
}: {
  params: Promise<{ locale: string; orderNumber: string }>;
}) {
  const { locale, orderNumber } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations('track');
  const tracking = process.env.DATABASE_URL
    ? await getPublicOrderTracking(orderNumber).catch(() => null)
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="space-y-4 border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {t('title')}
        </h1>
        <TrackingLookupForm />
      </header>

      {!tracking ? (
        <Surface tone="subtle" className="space-y-2 p-10 text-center">
          <h2 className="text-base font-semibold text-ink">
            {t('notFoundTitle')}
          </h2>
          <p className="text-sm text-ink-secondary">{t('notFoundDesc')}</p>
        </Surface>
      ) : (
        <div className="space-y-6">
          <Surface tone="elevated" className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                {t('orderStatus')}
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-ink">
                {tracking.orderNumber}
              </p>
            </div>
            <Badge variant="accent">{formatBadgeLabel(tracking.orderStatus)}</Badge>
          </Surface>

          {tracking.hasDigital ? (
            <Surface tone="subtle" className="p-4 text-xs text-ink-secondary">
              {t('digitalNote')}
            </Surface>
          ) : null}

          {tracking.shipments.length === 0 ? (
            <Surface tone="subtle" className="p-6 text-sm text-ink-secondary">
              {t('noShipments')}
            </Surface>
          ) : (
            tracking.shipments.map((shipment) => (
              <Surface key={shipment.id} tone="elevated" className="space-y-6 p-6">
                <div className="grid grid-cols-1 gap-4 border-b border-hairline pb-4 sm:grid-cols-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      {t('carrierLabel')}
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-ink">
                      {shipment.carrier}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      {t('trackingCodeLabel')}
                    </p>
                    <p className="mt-1 font-mono text-sm text-ink">
                      {shipment.trackingCode}
                    </p>
                  </div>
                  <div className="flex items-start sm:justify-end">
                    <Badge variant={shipment.status === 'DELIVERED' ? 'success' : 'signal'}>
                      {formatBadgeLabel(shipment.status)}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-4">
                  <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    {t('timelineTitle')}
                  </h2>
                  <ol className="space-y-4 border-l border-hairline pl-5">
                    {shipment.events.map((event) => (
                      <li key={event.id} className="relative space-y-1">
                        <span
                          className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border border-ink bg-canvas"
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-ink">
                            {event.status}
                          </span>
                          {event.location ? (
                            <span className="font-mono text-[10px] text-ink-muted">
                              {event.location}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-ink-secondary">
                          {event.description}
                        </p>
                        <p className="font-mono text-[10px] text-ink-muted">
                          {new Date(event.occurredAt).toLocaleString(
                            locale === 'bn' ? 'bn-BD' : 'en-US',
                          )}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              </Surface>
            ))
          )}
        </div>
      )}
    </div>
  );
}
