import { Dialog as RadixDialog } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cx, focusRing } from '../cx.js';
import { XIcon } from '../icons.js';

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export interface DialogContentProps extends Omit<
  ComponentProps<typeof RadixDialog.Content>,
  'title'
> {
  title: ReactNode;
  description?: ReactNode;
  /** Accessible name of the close button, in the page language. */
  closeLabel: string;
}

/**
 * A modal dialog. Focus moves inside when it opens, Tab stays inside, Escape closes it and
 * focus returns to the button that opened it.
 */
export function DialogContent({
  title,
  description,
  closeLabel,
  children,
  className,
  ...props
}: DialogContentProps) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-scrim p-4">
        <RadixDialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cx(
            'relative w-full max-w-lg rounded-lg border border-line bg-ground p-6 text-ink shadow-raised outline-none',
            className,
          )}
          {...props}
        >
          <RadixDialog.Title className="pe-8 font-display text-xl font-semibold">
            {title}
          </RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className="mt-1 text-sm text-muted">
              {description}
            </RadixDialog.Description>
          ) : null}
          <div className="mt-5">{children}</div>
          <RadixDialog.Close
            aria-label={closeLabel}
            className={cx(
              'absolute top-4 end-4 rounded-sm p-1 text-muted hover:bg-surface hover:text-ink',
              focusRing,
            )}
          >
            <XIcon className="size-5" />
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Overlay>
    </RadixDialog.Portal>
  );
}

export interface SheetContentProps extends Omit<
  ComponentProps<typeof RadixDialog.Content>,
  'title'
> {
  /** Names the panel for screen readers. */
  title: string;
  closeLabel: string;
}

/**
 * A panel that slides in from the start of the line (the left in English, the right in Arabic),
 * used for the navigation on small screens. Built on Dialog, so focus and Escape behave the same.
 */
export function SheetContent({
  title,
  closeLabel,
  children,
  className,
  ...props
}: SheetContentProps) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
      <RadixDialog.Content
        aria-describedby={undefined}
        className={cx(
          'fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-e border-line bg-ground p-4 text-ink shadow-raised outline-none',
          className,
        )}
        {...props}
      >
        <RadixDialog.Title className="sr-only">{title}</RadixDialog.Title>
        <RadixDialog.Close
          aria-label={closeLabel}
          className={cx(
            'absolute top-4 end-4 rounded-sm p-1 text-muted hover:bg-surface hover:text-ink',
            focusRing,
          )}
        >
          <XIcon className="size-5" />
        </RadixDialog.Close>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

/** Actions at the end of a dialog, aligned to the end of the line in both directions. */
export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('mt-6 flex flex-wrap justify-end gap-3', className)} {...props} />;
}
