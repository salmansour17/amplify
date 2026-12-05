import { useId } from 'react';
import type { ComponentProps } from 'react';
import { cx } from '../cx.js';

export interface LogoMarkProps extends Omit<ComponentProps<'svg'>, 'children'> {
  /** Accessible name. Leave out when the wordmark or other text already names Amplify. */
  label?: string;
}

/**
 * The Partners mark: you (pomegranate) and your co-founder (teal), the overlap in ink.
 * Drawn with the colour tokens, so it switches to the dark version by itself.
 */
export function LogoMark({ label, className, ...props }: LogoMarkProps) {
  const clipId = `${useId()}-overlap`;
  return (
    <svg
      viewBox="0 0 48 48"
      className={cx('size-7 shrink-0', className)}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      {...props}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="18.5" cy="24" r="13" />
        </clipPath>
      </defs>
      <circle cx="18.5" cy="24" r="13" fill="var(--amp-color-primary)" />
      <circle cx="29.5" cy="24" r="13" fill="var(--amp-color-accent)" />
      <circle cx="29.5" cy="24" r="13" fill="var(--amp-color-ink)" clipPath={`url(#${clipId})`} />
    </svg>
  );
}

export interface LogoProps {
  /** The wordmark in the page language: "amplify" or "أمبليفاي". */
  name: string;
  className?: string;
}

/** Mark and wordmark together. The wordmark is Alexandria 600, lowercase. */
export function Logo({ name, className }: LogoProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2 font-display text-lg font-semibold tracking-[-0.02em] text-ink',
        className,
      )}
    >
      <LogoMark />
      {name}
    </span>
  );
}
