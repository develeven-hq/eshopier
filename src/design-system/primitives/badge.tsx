import type { HTMLAttributes } from 'react';
import { cn } from '@/shared';

export type BadgeVariant = 'neutral' | 'accent' | 'signal' | 'success' | 'overlay';

const VARIANT_CLASSES: Readonly<Record<BadgeVariant, string>> = {
  neutral: 'border-hairline bg-subtle/80 text-ink-secondary',
  accent: 'border-accent/15 bg-accent/[0.06] text-accent-hover',
  signal: 'border-amber-700/15 bg-amber-500/[0.07] text-amber-800',
  success: 'border-emerald-700/15 bg-emerald-600/[0.07] text-emerald-800',
  overlay:
    'border-black/[0.06] bg-white/88 text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.06)] backdrop-blur-md',
};

export function formatBadgeLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return trimmed;
  // Convert harsh ALL_CAPS or ALL-CAPS labels to clean Title Case while preserving mixed-case text (and Bengali).
  if (/^[A-Z0-9\s_-]+$/.test(trimmed)) {
    return trimmed
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\b[a-z]/g, (char) => char.toUpperCase());
  }
  return trimmed;
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  readonly variant?: BadgeVariant;
}

export function Badge({
  variant = 'neutral',
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em] whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
