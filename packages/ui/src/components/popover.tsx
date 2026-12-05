import { Popover as RadixPopover } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cx } from '../cx.js';

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverAnchor = RadixPopover.Anchor;
export const PopoverClose = RadixPopover.Close;

/** A floating card next to its trigger. Escape or a click outside closes it; focus returns to the trigger. */
export function PopoverContent({
  className,
  sideOffset = 8,
  ...props
}: ComponentProps<typeof RadixPopover.Content>) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        sideOffset={sideOffset}
        className={cx(
          'z-50 w-72 rounded-lg border border-line bg-ground p-4 text-sm text-ink shadow-raised outline-none',
          className,
        )}
        {...props}
      />
    </RadixPopover.Portal>
  );
}
