import type { ComponentProps } from 'react';
import { cx } from '../cx.js';

/**
 * `brand` for pomegranate moments, `success` (teal) for approved and live, `warning` for waiting
 * and missing data, `attention` (ink outline) for problems: never red alone.
 */
export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'attention';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-surface text-muted',
  brand: 'bg-blush text-primary',
  success: 'bg-accent-soft text-accent-strong',
  warning: 'bg-warning-soft text-warning-strong',
  attention: 'border border-ink text-ink',
};

export interface BadgeProps extends ComponentProps<'span'> {
  tone?: BadgeTone;
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
