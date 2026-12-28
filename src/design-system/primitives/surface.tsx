import type { HTMLAttributes } from 'react';
import { cn } from '@/shared';

export type SurfaceTone = 'canvas' | 'elevated' | 'subtle';

const TONE_CLASSES: Readonly<Record<SurfaceTone, string>> = {
  canvas: 'bg-canvas',
  elevated: 'bg-elevated',
  subtle: 'bg-subtle',
};

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  readonly tone?: SurfaceTone;
  readonly bordered?: boolean;
}

export function Surface({
  tone = 'elevated',
  bordered = true,
  className,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={cn(
        TONE_CLASSES[tone],
        bordered && 'border border-hairline',
        className,
      )}
      {...props}
    />
  );
}
