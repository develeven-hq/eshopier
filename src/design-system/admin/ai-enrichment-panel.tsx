'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Surface } from '@/design-system/primitives';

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

export function AiEnrichmentPanel() {
  const t = useTranslations('admin');
  const [rawTitle, setRawTitle] = useState('');
  const [rawNotes, setRawNotes] = useState('');
  const [productType, setProductType] = useState<'PHYSICAL' | 'DIGITAL'>('PHYSICAL');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<EnrichedDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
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
        </div>
      ) : null}
    </Surface>
  );
}
