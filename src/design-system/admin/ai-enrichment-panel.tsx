'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Surface } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';

interface EnrichedDraft {
  en: {
    title: string;
    subtitle: string;
    description: string;
    seoTitle: string;
    seoDescription: string;
    tags: string[];
  };
  bn: {
    title: string;
    subtitle: string;
    description: string;
    seoTitle: string;
    seoDescription: string;
    tags: string[];
  };
  suggestedSpecs: Record<string, string>;
  source: string;
}

export function AiEnrichmentPanel({
  categories = [],
}: {
  readonly categories?: readonly { readonly id: string; readonly name: string }[];
}) {
  const t = useTranslations('admin');
  const [rawTitle, setRawTitle] = useState('');
  const [rawNotes, setRawNotes] = useState('');
  const [productType, setProductType] = useState<'PHYSICAL' | 'DIGITAL'>('PHYSICAL');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<EnrichedDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveCategoryId, setSaveCategoryId] = useState(categories[0]?.id ?? '');
  const [saveSku, setSaveSku] = useState('');
  const [savePriceUsd, setSavePriceUsd] = useState('99.00');
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSavedSlug(null);
    try {
      const res = await fetch('/api/v1/admin/ai/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawTitle, rawNotes, productType }),
      });
      const data = (await res.json()) as { draft?: EnrichedDraft; message?: string };
      if (!res.ok || !data.draft) {
        setError(data.message ?? 'Enrichment failed');
        return;
      }
      setDraft(data.draft);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDraft() {
    if (!draft || !saveCategoryId || !saveSku.trim()) return;
    setSavingDraft(true);
    setError(null);
    try {
      const slug = draft.en.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
      const res = await fetch('/api/v1/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: slug || `draft-${Date.now()}`,
          categoryId: saveCategoryId,
          type: productType,
          status: 'DRAFT',
          featured: false,
          brand: 'eShopier Studio',
          specs: draft.suggestedSpecs,
          en: draft.en,
          bn: draft.bn,
          variant: {
            sku: saveSku.trim().toUpperCase(),
            name: 'Standard',
            priceUsdMinor: Math.max(0, Math.round(Number(savePriceUsd) * 100)),
            initialStock: 10,
          },
          imageUrl: '/products/k-75-keyboard.jpg',
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Failed to save draft');
        return;
      }
      setSavedSlug(slug || 'draft');
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <Surface tone="elevated" className="space-y-5 p-6">
      <h2 className="text-base font-semibold text-ink">{t('enrichTitle')}</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {t('enrichRawTitle')}
            </span>
            <input
              type="text"
              required
              value={rawTitle}
              onChange={(e) => setRawTitle(e.target.value)}
              placeholder="e.g. A-09 CNC Macropad"
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Type
            </span>
            <select
              value={productType}
              onChange={(e) => setProductType(e.target.value as 'PHYSICAL' | 'DIGITAL')}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs text-ink"
            >
              <option value="PHYSICAL">PHYSICAL</option>
              <option value="DIGITAL">DIGITAL</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('enrichRawNotes')}
          </span>
          <textarea
            required
            rows={3}
            value={rawNotes}
            onChange={(e) => setRawNotes(e.target.value)}
            placeholder="9-key rotary encoder, anodized black aluminum, hot-swap PCB, USB-C..."
            className="w-full rounded-lg border border-hairline bg-canvas p-3 text-sm text-ink focus:border-ink focus:outline-none"
          />
        </label>

        {error ? (
          <p className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={busy}>
          {busy ? t('enrichGenerating') : t('enrichSubmit')}
        </Button>
      </form>

      {draft ? (
        <div className="space-y-4 border-t border-hairline pt-5">
          <div className="flex items-center gap-2">
            <Badge variant="accent">{draft.source}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Surface tone="subtle" className="space-y-2 p-4 text-xs">
              <p className="font-mono text-[10px] uppercase text-ink-muted">EN</p>
              <p className="font-semibold text-ink">{draft.en.title}</p>
              <p className="text-ink-secondary">{draft.en.subtitle}</p>
              <p className="font-mono text-[10px] text-ink-muted">
                {draft.en.tags.join(' · ')}
              </p>
            </Surface>
            <Surface tone="subtle" className="space-y-2 p-4 text-xs">
              <p className="font-mono text-[10px] uppercase text-ink-muted">BN</p>
              <p className="font-semibold text-ink">{draft.bn.title}</p>
              <p className="text-ink-secondary">{draft.bn.subtitle}</p>
              <p className="font-mono text-[10px] text-ink-muted">
                {draft.bn.tags.join(' · ')}
              </p>
            </Surface>
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
              <select
                value={saveCategoryId}
                onChange={(e) => setSaveCategoryId(e.target.value)}
                className="h-9 rounded-lg border border-hairline bg-canvas px-2 text-xs text-ink"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={saveSku}
                onChange={(e) => setSaveSku(e.target.value)}
                placeholder="SKU (e.g. A09-BLK)"
                className="h-9 w-40 rounded-lg border border-hairline bg-canvas px-3 font-mono text-xs uppercase text-ink"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={savePriceUsd}
                onChange={(e) => setSavePriceUsd(e.target.value)}
                className="h-9 w-24 rounded-lg border border-hairline bg-canvas px-2 font-mono text-xs text-ink"
              />
              <Button
                size="sm"
                disabled={savingDraft || !saveSku.trim()}
                onClick={() => void handleSaveDraft()}
              >
                {savingDraft ? t('savingProduct') : t('saveDraftBtn')}
              </Button>
              {savedSlug ? (
                <Link
                  href="/admin/products"
                  className="text-xs font-medium text-success underline underline-offset-4"
                >
                  {t('draftSavedLink')}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Surface>
  );
}
