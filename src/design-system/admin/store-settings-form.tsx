'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button, Surface } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';

export interface StoreSettingsFormProps {
  readonly isAdmin: boolean;
  readonly initial: {
    readonly brandName: string;
    readonly organization: string;
    readonly supportEmail: string;
    readonly taglineEn: string;
    readonly taglineBn: string;
    readonly sandboxPaymentsEnabled: boolean;
  };
}

export function StoreSettingsForm({
  isAdmin,
  initial,
}: StoreSettingsFormProps) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [brandName, setBrandName] = useState(initial.brandName);
  const [organization, setOrganization] = useState(initial.organization);
  const [supportEmail, setSupportEmail] = useState(initial.supportEmail);
  const [taglineEn, setTaglineEn] = useState(initial.taglineEn);
  const [taglineBn, setTaglineBn] = useState(initial.taglineBn);
  const [sandbox, setSandbox] = useState(initial.sandboxPaymentsEnabled);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    setError(null);
    try {
      const res = await fetch('/api/v1/admin/store-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName,
          organization,
          supportEmail,
          taglineEn,
          taglineBn,
          sandboxPaymentsEnabled: sandbox,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Update failed');
        return;
      }
      setStatus(t('settingsSaved'));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface tone="elevated" className="p-6">
      {!isAdmin ? (
        <p className="mb-4 rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
          {t('settingsAdminOnly')}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {t('settingsBrand')}
            </span>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
            />
          </label>
          <label className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {t('settingsOrg')}
            </span>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('settingsEmail')}
          </span>
          <input
            type="email"
            required
            disabled={!isAdmin}
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('settingsTaglineEn')}
          </span>
          <input
            type="text"
            required
            disabled={!isAdmin}
            value={taglineEn}
            onChange={(e) => setTaglineEn(e.target.value)}
            className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {t('settingsTaglineBn')}
          </span>
          <input
            type="text"
            required
            disabled={!isAdmin}
            value={taglineBn}
            onChange={(e) => setTaglineBn(e.target.value)}
            className="h-10 w-full rounded-lg border border-hairline bg-canvas px-3 text-sm text-ink focus:border-ink focus:outline-none disabled:opacity-60"
          />
        </label>

        <label className="flex items-center gap-2.5 pt-1 text-xs text-ink">
          <input
            type="checkbox"
            disabled={!isAdmin}
            checked={sandbox}
            onChange={(e) => setSandbox(e.target.checked)}
            className="h-4 w-4 accent-ink"
          />
          {t('settingsSandbox')}
        </label>

        {status ? (
          <p className="rounded-lg border border-success/40 bg-subtle px-3 py-2 text-xs text-success">
            {status}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-lg border border-signal/40 bg-subtle px-3 py-2 text-xs text-signal">
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={!isAdmin || busy}>
          {t('settingsSave')}
        </Button>
      </form>
    </Surface>
  );
}
