import type { ReactNode } from 'react';
import { cx } from '../cx.js';
import { AlertIcon, InboxIcon } from '../icons.js';

export interface EmptyStateProps {
  title: string;
  description?: string;
  /** Usually one Button that starts the first item. */
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

/** What a list or page shows before it has anything in it, and how to start. */
export function EmptyState({ title, description, action, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-ground px-6 py-10 text-center',
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-surface text-muted">
        {icon ?? <InboxIcon className="size-6" />}
      </div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  /** A sentence that says what to do about it. */
  description: string;
  /** Usually a "Try again" Button. */
  action?: ReactNode;
  className?: string;
}

/**
 * A problem that stops part of the page. Ink outline, an icon and a sentence on how to fix it:
 * because the brand is red, errors never rely on red.
 */
export function ErrorState({ title, description, action, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cx(
        'flex items-start gap-3 rounded-lg border-2 border-ink bg-ground p-4',
        className,
      )}
    >
      <AlertIcon className="mt-0.5 size-5 shrink-0 text-ink" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-ink">{title}</p>
        <p className="text-sm text-muted">{description}</p>
        {action ? <div className="mt-2">{action}</div> : null}
      </div>
    </div>
  );
}
