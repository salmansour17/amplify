import { Avatar as RadixAvatar } from 'radix-ui';
import { cx } from '../cx.js';

export type AvatarSize = 'sm' | 'md' | 'lg';

const sizes: Record<AvatarSize, string> = {
  sm: 'size-7 text-xs',
  md: 'size-9 text-sm',
  lg: 'size-12 text-base',
};

export interface AvatarProps {
  /** The person's or brand's name: the image's alternative text and the source of the initials. */
  name: string;
  src?: string;
  size?: AvatarSize;
  className?: string;
}

/** First letters of the first two words, in either script. */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => (word ? String.fromCodePoint(word.codePointAt(0) ?? 0) : ''))
    .join('')
    .toLocaleUpperCase();
}

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  return (
    <RadixAvatar.Root
      className={cx(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-blush align-middle select-none',
        sizes[size],
        className,
      )}
    >
      {src ? <RadixAvatar.Image src={src} alt={name} className="size-full object-cover" /> : null}
      <RadixAvatar.Fallback
        delayMs={src ? 300 : undefined}
        className="font-semibold text-primary"
        aria-label={name}
        role="img"
      >
        {initialsOf(name)}
      </RadixAvatar.Fallback>
    </RadixAvatar.Root>
  );
}
