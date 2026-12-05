import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cx, focusRing } from '../cx.js';

export type ButtonVariant = 'primary' | 'approve' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ComponentProps<'button'> {
  /**
   * `primary` (pomegranate) is the one main action on a card; use it at most once per card.
   * `approve` (teal) is for decisions that say yes. Everything else is `secondary` or `ghost`.
   */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Render the child element (for example a link) with button styling instead of a <button>. */
  asChild?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-deep',
  approve: 'bg-accent-strong text-on-accent hover:bg-accent-strong/90',
  secondary: 'border border-line bg-ground text-ink hover:bg-surface',
  ghost: 'text-ink hover:bg-blush',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  asChild = false,
  type,
  className,
  ...props
}: ButtonProps) {
  const classes = cx(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors',
    'disabled:pointer-events-none disabled:opacity-50',
    focusRing,
    variants[variant],
    sizes[size],
    className,
  );
  if (asChild) return <Slot.Root className={classes} {...props} />;
  return <button type={type ?? 'button'} className={classes} {...props} />;
}
