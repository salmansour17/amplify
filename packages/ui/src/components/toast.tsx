import { Toast as RadixToast } from 'radix-ui';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { cx, focusRing } from '../cx.js';
import { AlertIcon, CheckCircleIcon, InfoIcon, XIcon } from '../icons.js';

export type ToastTone = 'neutral' | 'success' | 'warning';

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** How long it stays, in milliseconds. Default 5000. */
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  open: boolean;
}

type ShowToast = (options: ToastOptions) => void;

const ToastContext = createContext<ShowToast | null>(null);

/** Returns `toast(options)`, which shows a short message in the corner at the end of the line. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <UiProvider>');
  return show;
}

const toneIcon: Record<ToastTone, ReactNode> = {
  neutral: <InfoIcon className="size-5 text-muted" />,
  success: <CheckCircleIcon className="size-5 text-accent-strong" />,
  warning: <AlertIcon className="size-5 text-warning-strong" />,
};

export interface ToastHostProps {
  dir: 'ltr' | 'rtl';
  /** Names for screen readers, in the page language. */
  labels: { notifications: string; dismiss: string };
  children: ReactNode;
}

/**
 * Holds the toasts. Screen readers announce each one; F8 moves focus to them, Escape dismisses
 * the focused one, and a swipe towards the end of the line dismisses it on touch screens.
 */
export function ToastHost({ dir, labels, children }: ToastHostProps) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const show = useCallback<ShowToast>((options) => {
    setItems((current) => [
      ...current,
      { ...options, id: Date.now() + current.length, open: true },
    ]);
  }, []);

  const close = (id: number) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, open: false } : item)),
    );
  };
  const remove = (id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider
        label={labels.notifications}
        swipeDirection={dir === 'rtl' ? 'left' : 'right'}
      >
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            open={item.open}
            duration={item.duration ?? 5000}
            onOpenChange={(open) => {
              if (!open) close(item.id);
            }}
            onAnimationEnd={() => {
              if (!item.open) remove(item.id);
            }}
            className="grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border border-line bg-ground p-4 text-ink shadow-raised data-[state=closed]:hidden"
          >
            <span className="mt-0.5">{toneIcon[item.tone ?? 'neutral']}</span>
            <div className="flex flex-col gap-0.5">
              <RadixToast.Title className="text-sm font-semibold">{item.title}</RadixToast.Title>
              {item.description ? (
                <RadixToast.Description className="text-sm text-muted">
                  {item.description}
                </RadixToast.Description>
              ) : null}
            </div>
            <RadixToast.Close
              aria-label={labels.dismiss}
              className={cx(
                'rounded-sm p-0.5 text-muted hover:bg-surface hover:text-ink',
                focusRing,
              )}
            >
              <XIcon className="size-4" />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed bottom-0 end-0 z-[100] flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
