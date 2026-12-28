import { Badge, Surface } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';
import { formatMoney, type Money } from '@/shared';

export interface ProductCardViewProps {
  readonly slug: string;
  readonly type: 'PHYSICAL' | 'DIGITAL';
  readonly brand: string;
  readonly badgeLabel: string | null;
  readonly categoryName: string;
  readonly title: string;
  readonly subtitle: string;
  readonly imageUrl: string;
  readonly imageAlt: string;
  readonly defaultSku: string;
  readonly variantCount: number;
  readonly price: Money;
  readonly compareAtPrice: Money | null;
  readonly stockLabel: string;
  readonly stockTone: 'neutral' | 'accent' | 'signal' | 'success';
  readonly variantsLabel: string;
  readonly locale: 'en' | 'bn';
}

export function ProductCard({
  slug,
  type,
  brand,
  badgeLabel,
  categoryName,
  title,
  subtitle,
  imageUrl,
  imageAlt,
  defaultSku,
  price,
  compareAtPrice,
  stockLabel,
  stockTone,
  variantsLabel,
  locale,
}: ProductCardViewProps) {
  return (
    <Link href={`/products/${slug}`} className="group block h-full">
      <Surface
        tone="elevated"
        className="flex h-full flex-col transition-colors duration-150 group-hover:border-ink"
      >
        <div className="relative aspect-[4/3] overflow-hidden border-b border-hairline bg-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={imageAlt}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <Badge variant={type === 'DIGITAL' ? 'accent' : 'neutral'}>
              {type}
            </Badge>
            {badgeLabel ? <Badge variant="signal">{badgeLabel}</Badge> : null}
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              <span className="truncate">{categoryName}</span>
              <span className="shrink-0">{defaultSku}</span>
            </div>
            <h3 className="mt-2 text-sm font-semibold tracking-tight text-ink">
              {title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
              {subtitle}
            </p>
          </div>

          <div className="mt-4 space-y-2 border-t border-hairline pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-sm font-semibold text-ink">
                  {formatMoney(price, locale)}
                </span>
                {compareAtPrice ? (
                  <span className="text-xs text-ink-muted line-through">
                    {formatMoney(compareAtPrice, locale)}
                  </span>
                ) : null}
              </div>
              <Badge variant={stockTone}>{stockLabel}</Badge>
            </div>
            <div className="flex items-center justify-between font-mono text-[10px] text-ink-muted">
              <span>{brand}</span>
              <span>{variantsLabel}</span>
            </div>
          </div>
        </div>
      </Surface>
    </Link>
  );
}
