import { getTranslations } from 'next-intl/server';

export interface SiteFooterProps {
  readonly brandName: string;
  readonly organization: string;
  readonly supportEmail: string;
}

export async function SiteFooter({
  brandName,
  organization,
  supportEmail,
}: SiteFooterProps) {
  const t = await getTranslations('footer');

  return (
    <footer className="border-t border-hairline bg-canvas">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight text-ink">
            {brandName}{' '}
            <span className="font-mono text-[11px] font-normal text-ink-muted">
              by {organization}
            </span>
          </p>
          <p className="text-xs text-ink-secondary">{t('description')}</p>
        </div>

        <div className="flex flex-col items-start gap-1 text-xs text-ink-muted sm:items-end">
          <a
            href={`mailto:${supportEmail}`}
            className="font-mono transition-colors hover:text-ink"
          >
            {t('contact')}: {supportEmail}
          </a>
          <p>{t('rights')}</p>
        </div>
      </div>
    </footer>
  );
}
