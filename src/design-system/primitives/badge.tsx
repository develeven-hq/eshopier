import type { HTMLAttributes } from 'react';
import { cn } from '@/shared';

export type BadgeVariant = 'neutral' | 'accent' | 'signal' | 'success';

const VARIANT_CLASSES: Readonly<Record<BadgeVariant, string>> = {
  neutral: 'bg-subtle text-ink-secondary border-hairline',
  accent: 'bg-elevated text-accent border-accent/30',
  signal: 'bg-elevated text-signal border-signal/30',
  success: 'bg-elevated text-success border-success/30',
};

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
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
