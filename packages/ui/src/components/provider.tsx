import { Direction, Tooltip as RadixTooltip } from 'radix-ui';
import type { ReactNode } from 'react';
import { ToastHost } from './toast.js';

export interface UiProviderProps {
  /** The page's reading direction; components such as Tabs and Select follow it. */
  dir: 'ltr' | 'rtl';
  /** Names for screen readers, in the page language. */
  labels: { notifications: string; dismiss: string };
  children: ReactNode;
}

/** Wrap the app once, near the root. Sets the reading direction, tooltips and toasts. */
export function UiProvider({ dir, labels, children }: UiProviderProps) {
  return (
    <Direction.Provider dir={dir}>
      <RadixTooltip.Provider delayDuration={300}>
        <ToastHost dir={dir} labels={labels}>
          {children}
        </ToastHost>
      </RadixTooltip.Provider>
    </Direction.Provider>
  );
}
