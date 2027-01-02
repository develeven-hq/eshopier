'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge, Button, formatBadgeLabel, Surface } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';
import { formatMoney } from '@/shared';

export interface AdminProductItem {
  readonly id: string;
  readonly slug: string;
  readonly type: 'PHYSICAL' | 'DIGITAL';
  readonly status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  readonly featured: boolean;
  readonly brand: string;
  readonly badgeLabel: string | null;
  readonly categoryId: string;
  readonly categoryName: string;
  readonly titleEn: string;
  readonly titleBn: string;
  readonly defaultVariantId: string;
  readonly defaultSku: string;
  readonly priceUsdMinor: number;
  readonly onHand: number;
  readonly reserved: number;
}

export interface AdminCategoryOption {
  readonly id: string;
  readonly name: string;
}

export function ProductManager({
  products,
  categories,
  locale,
}: {
  readonly products: readonly AdminProductItem[];
  readonly categories: readonly AdminCategoryOption[];
  readonly locale: 'en' | 'bn';
}) {
  const t = useTranslations('admin');
  const router = useRouter();

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [slug, setSlug] = useState('');
  const [brand, setBrand] = useState('eShopier Studio');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [type, setType] = useState<'PHYSICAL' | 'DIGITAL'>('PHYSICAL');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE'>('ACTIVE');
  const [titleEn, setTitleEn] = useState('');
  const [subtitleEn, setSubtitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [subtitleBn, setSubtitleBn] = useState('');
  const [sku, setSku] = useState('');
  const [priceUsd, setPriceUsd] = useState('99.00');
  const [initialStock, setInitialStock] = useState('10');
  const [imageUrl, setImageUrl] = useState('/products/k-75-keyboard.jpg');

  const [rowDrafts, setRowDrafts] = useState<
    Record<string, { status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'; featured: boolean; priceUsd: string; onHand: string }>
  >(() => {
    const initial: Record<
      string,
      { status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'; featured: boolean; priceUsd: string; onHand: string }
    > = {};
    for (const p of products) {
      initial[p.id] = {
        status: p.status,
        featured: p.featured,
        priceUsd: (p.priceUsdMinor / 100).toFixed(2),
        onHand: String(p.onHand),
      };
    }
    return initial;
  });

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set('file', file);
      formData.set('access', 'public');
      const res = await fetch('/api/v1/admin/uploads', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json()) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setError(data.message ?? 'Upload failed');
        return;
      }
      setImageUrl(data.url);
      setNotice(t('uploadSuccess'));
    } catch {
      setError('Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);

    try {
      const priceMinor = Math.max(0, Math.round(Number(priceUsd) * 100));
      const res = await fetch('/api/v1/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          categoryId,
          type,
          status,
          featured: false,
          brand: brand.trim(),
          specs: {},
          en: {
            title: titleEn.trim(),
            subtitle: subtitleEn.trim(),
            description: subtitleEn.trim(),
          },
          bn: {
            title: (titleBn || titleEn).trim(),
            subtitle: (subtitleBn || subtitleEn).trim(),
            description: (subtitleBn || subtitleEn).trim(),
          },
          variant: {
            sku: sku.trim().toUpperCase(),
            name: 'Standard',
            priceUsdMinor: priceMinor,
            initialStock: Math.max(0, Math.floor(Number(initialStock) || 0)),
          },
          imageUrl: imageUrl.trim() || '/products/k-75-keyboard.jpg',
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Failed to create product');
        return;
      }
      setShowCreate(false);
      setSlug('');
      setTitleEn('');
      setSubtitleEn('');
      setTitleBn('');
      setSubtitleBn('');
      setSku('');
      setNotice(t('productSaved'));
      router.refresh();
    } catch {
      setError('Failed to create product');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveRow(product: AdminProductItem) {
    const draft = rowDrafts[product.id];
    if (!draft) return;
    setBusyId(product.id);
    setError(null);
    setNotice(null);
    try {
      const priceMinor = Math.max(0, Math.round(Number(draft.priceUsd) * 100));
      const onHandNum = Math.max(0, Math.floor(Number(draft.onHand) || 0));
      const res = await fetch(`/api/v1/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: draft.status,
          featured: draft.featured,
          variantId: product.defaultVariantId,
          priceUsdMinor: priceMinor,
          ...(product.type === 'PHYSICAL' ? { onHand: onHandNum } : {}),
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Failed to update product');
        return;
      }
      setNotice(t('productSaved'));
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchive(productId: string) {
    setBusyId(productId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${productId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Failed to archive product');
        return;
      }
      setNotice(t('productArchived'));
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
          {products.length} {t('productsLabel')}
        </p>
        <Button size="sm" onClick={() => setShowCreate((prev) => !prev)}>
          {showCreate ? t('closeForm') : t('newProductBtn')}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-signal/30 bg-subtle px-4 py-2.5 text-xs text-signal">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-success/30 bg-subtle px-4 py-2.5 text-xs text-success">
          {notice}
        </p>
      ) : null}

      {showCreate ? (
        <Surface tone="elevated" className="p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <h2 className="text-sm font-semibold text-ink">{t('newProductBtn')}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Slug
                </span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="a-09-macropad"
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  SKU
                </span>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="A09-BLK-01"
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs uppercase text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {t('brandLabel')}
                </span>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {t('categoryLabel')}
                </span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-2 text-xs text-ink"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {t('typeLabel')}
                </span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as 'PHYSICAL' | 'DIGITAL')}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
                >
                  <option value="PHYSICAL">Physical</option>
                  <option value="DIGITAL">Digital</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {t('priceUsdLabel')}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  {t('stockLabel')}
                </span>
                <input
                  type="number"
                  min="0"
                  disabled={type === 'DIGITAL'}
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink disabled:opacity-50"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Title (EN)
                </span>
                <input
                  type="text"
                  required
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Title (BN)
                </span>
                <input
                  type="text"
                  value={titleBn}
                  onChange={(e) => setTitleBn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Subtitle (EN)
                </span>
                <input
                  type="text"
                  required
                  value={subtitleEn}
                  onChange={(e) => setSubtitleEn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Subtitle (BN)
                </span>
                <input
                  type="text"
                  value={subtitleBn}
                  onChange={(e) => setSubtitleBn(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-[240px] flex-1 space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Image URL
                </span>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="h-9 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
                />
              </label>
              <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-hairline bg-elevated px-3 text-xs font-medium text-ink hover:border-ink">
                <span>{uploading ? t('uploading') : t('uploadImageBtn')}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => void handleUpload(e.target.files?.[0])}
                />
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'ACTIVE')}
                className="h-9 rounded-lg border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
              >
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
              </select>
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? t('savingProduct') : t('createProductSubmit')}
              </Button>
            </div>
          </form>
        </Surface>
      ) : null}

      <div className="space-y-3">
        {products.map((product) => {
          const draft = rowDrafts[product.id] ?? {
            status: product.status,
            featured: product.featured,
            priceUsd: (product.priceUsdMinor / 100).toFixed(2),
            onHand: String(product.onHand),
          };
          const busy = busyId === product.id;

          return (
            <Surface key={product.id} tone="elevated" className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {locale === 'bn' ? product.titleBn : product.titleEn}
                    </span>
                    <Badge variant={product.type === 'DIGITAL' ? 'accent' : 'neutral'}>
                      {formatBadgeLabel(product.type)}
                    </Badge>
                    <Badge
                      variant={
                        product.status === 'ACTIVE'
                          ? 'success'
                          : product.status === 'DRAFT'
                            ? 'signal'
                            : 'neutral'
                      }
                    >
                      {formatBadgeLabel(product.status)}
                    </Badge>
                  </div>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {product.defaultSku} · {product.categoryName} ·{' '}
                    {formatMoney(
                      { amountMinor: product.priceUsdMinor, currency: 'USD' },
                      locale,
                    )}
                    {product.type === 'PHYSICAL'
                      ? ` · ${product.onHand - product.reserved} avail`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setRowDrafts((prev) => ({
                        ...prev,
                        [product.id]: {
                          ...draft,
                          status: e.target.value as 'DRAFT' | 'ACTIVE' | 'ARCHIVED',
                        },
                      }))
                    }
                    className="h-8 rounded-lg border border-hairline bg-canvas px-2 text-xs text-ink"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DRAFT">Draft</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                  <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-2.5 text-xs text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={draft.featured}
                      onChange={(e) =>
                        setRowDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, featured: e.target.checked },
                        }))
                      }
                    />
                    Featured
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.priceUsd}
                    onChange={(e) =>
                      setRowDrafts((prev) => ({
                        ...prev,
                        [product.id]: { ...draft, priceUsd: e.target.value },
                      }))
                    }
                    aria-label={t('priceUsdLabel')}
                    className="h-8 w-24 rounded-lg border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
                  />
                  {product.type === 'PHYSICAL' ? (
                    <input
                      type="number"
                      min="0"
                      value={draft.onHand}
                      onChange={(e) =>
                        setRowDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, onHand: e.target.value },
                        }))
                      }
                      aria-label={t('stockLabel')}
                      className="h-8 w-20 rounded-lg border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
                    />
                  ) : null}
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleSaveRow(product)}
                  >
                    {t('saveBtn')}
                  </Button>
                  {product.status !== 'ARCHIVED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleArchive(product.id)}
                    >
                      {t('archiveBtn')}
                    </Button>
                  ) : null}
                </div>
              </div>
            </Surface>
          );
        })}
      </div>
    </div>
  );
}
