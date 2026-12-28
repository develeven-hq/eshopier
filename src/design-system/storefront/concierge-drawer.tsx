'use client';

import { MessageSquare, Send, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '@/design-system/primitives';
import { Link } from '@/i18n/navigation';
import { formatMoney, type Money } from '@/shared';

interface ConciergeProduct {
  id: string;
  slug: string;
  title: string;
  defaultSku: string;
  price: Money;
}

interface ConciergeMessage {
  role: 'user' | 'assistant';
  text: string;
  products?: ConciergeProduct[];
  citedOrderNumber?: string | null;
}

export function ConciergeDrawer() {
  const t = useTranslations('concierge');
  const locale = useLocale() === 'bn' ? 'bn' : 'en';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ConciergeMessage[]>([
    { role: 'assistant', text: t('greeting') },
  ]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setBusy(true);

    try {
      const res = await fetch('/api/v1/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, locale }),
      });
      const data = (await res.json()) as {
        reply?: string;
        matchedProducts?: ConciergeProduct[];
        citedOrderNumber?: string | null;
        message?: string;
      };
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply ?? data.message ?? 'Service unavailable.',
          ...(data.matchedProducts ? { products: data.matchedProducts } : {}),
          ...(data.citedOrderNumber
            ? { citedOrderNumber: data.citedOrderNumber }
            : {}),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Unable to reach concierge right now.' },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex h-10 items-center gap-2 rounded-full border border-ink bg-ink px-4 font-mono text-xs uppercase tracking-wider text-canvas shadow-md transition-opacity hover:opacity-90 cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          {t('buttonLabel')}
        </button>
      ) : null}

      {open ? (
        <div className="fixed bottom-5 right-5 z-50 flex h-[500px] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-border-strong bg-canvas shadow-xl">
          <div className="flex items-center justify-between border-b border-hairline bg-elevated px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-ink">{t('title')}</p>
              <p className="text-[10px] text-ink-muted">{t('subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('close')}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-hairline text-ink-secondary hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={
                  msg.role === 'user'
                    ? 'ml-8 rounded-xl border border-ink bg-ink p-3 text-xs text-canvas'
                    : 'mr-4 space-y-2 rounded-xl border border-hairline bg-elevated p-3 text-xs text-ink'
                }
              >
                <p className="leading-relaxed">{msg.text}</p>
                {msg.products && msg.products.length > 0 ? (
                  <div className="space-y-1.5 border-t border-hairline pt-2">
                    {msg.products.map((prod) => (
                      <Link
                        key={prod.id}
                        href={`/products/${prod.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between rounded-lg border border-hairline bg-subtle px-2.5 py-1.5 transition-colors hover:border-ink"
                      >
                        <span className="truncate font-medium text-ink">
                          {prod.title}
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-[10px] text-ink-secondary">
                          {formatMoney(prod.price, locale)}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : null}
                {msg.citedOrderNumber ? (
                  <Link
                    href={`/track/${msg.citedOrderNumber}`}
                    onClick={() => setOpen(false)}
                    className="inline-block font-mono text-[11px] text-accent underline"
                  >
                    {t('trackOrder')} ({msg.citedOrderNumber})
                  </Link>
                ) : null}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSend}
            className="flex gap-2 border-t border-hairline bg-elevated p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('placeholder')}
              className="h-9 flex-1 rounded-lg border border-hairline bg-canvas px-3 text-xs text-ink focus:border-ink focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={busy} aria-label={t('send')}>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </form>
        </div>
      ) : null}
    </>
  );
}
