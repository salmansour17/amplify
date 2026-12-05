import { Tabs as RadixTabs } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cx, focusRing } from '../cx.js';

/** Tabs follow the reading direction: the arrow keys move the way the text flows. */
export const Tabs = RadixTabs.Root;

export function TabsList({ className, ...props }: ComponentProps<typeof RadixTabs.List>) {
  return (
    <RadixTabs.List
      className={cx('inline-flex items-center gap-1 rounded-md bg-surface p-1', className)}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof RadixTabs.Trigger>) {
  return (
    <RadixTabs.Trigger
      className={cx(
        'rounded-sm px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-ink',
        'data-[state=active]:bg-ground data-[state=active]:text-ink data-[state=active]:shadow-card',
        focusRing,
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof RadixTabs.Content>) {
  return <RadixTabs.Content className={cx('mt-4 rounded-sm', focusRing, className)} {...props} />;
}
