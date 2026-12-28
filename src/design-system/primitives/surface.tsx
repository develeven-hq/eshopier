import type { HTMLAttributes } from 'react';
import { cn } from '@/shared';

export type SurfaceTone = 'canvas' | 'elevated' | 'subtle';
export type SurfaceRadius = 'none' | 'md' | 'lg' | 'xl';

const TONE_CLASSES: Readonly<Record<SurfaceTone, string>> = {
  canvas: 'bg-canvas',
  elevated: 'bg-elevated',
  subtle: 'bg-subtle',
};

const RADIUS_CLASSES: Readonly<Record<SurfaceRadius, string>> = {
  none: 'rounded-none',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
};

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  readonly tone?: SurfaceTone;
  readonly bordered?: boolean;
  readonly radius?: SurfaceRadius;
}

export function Surface({
  tone = 'elevated',
  bordered = true,
  radius = 'xl',
  className,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={cn(
        TONE_CLASSES[tone],
        RADIUS_CLASSES[radius],
        bordered && 'border border-hairline',
        className,
      )}
      {...props}
    />
  );
}
