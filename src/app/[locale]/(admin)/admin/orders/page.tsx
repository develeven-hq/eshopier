import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { OrderDispatchControls, OrderRefundButton } from '@/design-system/admin';
import { Badge, formatBadgeLabel, Surface } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { listAdminOrders } from '@/modules/orders';
import { listOrderShipments } from '@/modules/shipping';
import { formatMoney } from '@/shared';

export default async function AdminOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [tAdmin, orders] = await Promise.all([
    getTranslations('admin'),
    listAdminOrders(50),
  ]);

  const enriched = await Promise.all(
    orders.map(async (order) => ({
      order,
      shipments: await listOrderShipments(order.id),
    })),
  );

  return (
    <div className="space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('ordersTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tAdmin('ordersSubtitle')}
        </p>
      </header>

      {enriched.length === 0 ? (
        <Surface tone="subtle" className="p-8 text-sm text-ink-secondary">
          {tAdmin('noOrders')}
        </Surface>
      ) : (
        <div className="space-y-4">
          {enriched.map(({ order, shipments }) => {
            const physicalGroup = order.fulfillmentGroups.find(
              (g) => g.type === 'PHYSICAL',
            );
            const activeShipment = shipments[0] ?? null;

            return (
              <Surface key={order.id} tone="elevated" className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-3">
                  <div>
                    <Link
                      href={`/orders/${order.orderNumber}`}
                      className="font-mono text-sm font-semibold text-ink hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {order.customerEmail} · {order.paymentProvider}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="neutral">{formatBadgeLabel(order.status)}</Badge>
                    <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                      {formatMoney(
                        { amountMinor: order.totalMinor, currency: order.currencyCode },
                        locale as 'en' | 'bn',
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-2">
                    {order.fulfillmentGroups.map((group) => (
                      <Badge
                        key={group.id}
                        variant={group.type === 'DIGITAL' ? 'accent' : 'neutral'}
                      >
                        {formatBadgeLabel(group.type)}: {formatBadgeLabel(group.status)}
                      </Badge>
                    ))}
                    {activeShipment ? (
                      <Link href={`/track/${order.orderNumber}`}>
                        <Badge variant="signal">
                          {activeShipment.carrier} · {activeShipment.trackingCode} ({formatBadgeLabel(activeShipment.status)})
                        </Badge>
                      </Link>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {physicalGroup ? (
                      <OrderDispatchControls
                        orderId={order.id}
                        fulfillmentGroupId={physicalGroup.id}
                        existingShipmentId={activeShipment?.id ?? null}
                        existingShipmentStatus={activeShipment?.status ?? null}
                      />
                    ) : null}
                    <OrderRefundButton
                      orderNumber={order.orderNumber}
                      status={order.status}
                    />
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
      )}
    </div>
  );
}
