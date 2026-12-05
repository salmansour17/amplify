import { Label } from 'radix-ui';
import { useId } from 'react';
import type { ComponentProps } from 'react';
import { cx, focusRing } from '../cx.js';
import { AlertIcon } from '../icons.js';

export interface InputProps extends ComponentProps<'input'> {
  /** Marks the value as wrong: a strong ink border, never red alone. */
  invalid?: boolean;
}

export function Input({ invalid = false, className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cx(
        'h-10 w-full rounded-md bg-ground px-3 text-base text-ink placeholder:text-muted',
        'disabled:cursor-not-allowed disabled:opacity-50',
        invalid ? 'border-2 border-ink' : 'border border-line hover:border-muted',
        focusRing,
        className,
      )}
      {...props}
    />
  );
}

export interface FieldMessageProps {
  id: string;
  hint?: string | undefined;
  error?: string | undefined;
}

/** A hint under a field, or an error that says how to fix it, with an icon so it does not rely on colour. */
export function FieldMessage({ id, hint, error }: FieldMessageProps) {
  if (error) {
    return (
      <p id={id} className="flex items-start gap-1.5 text-sm font-medium text-ink">
        <AlertIcon className="mt-px size-4 shrink-0" />
        <span>{error}</span>
      </p>
    );
  }
  if (hint) {
    return (
      <p id={id} className="text-sm text-muted">
        {hint}
      </p>
    );
  }
  return null;
}

export interface TextFieldProps extends Omit<InputProps, 'invalid'> {
  label: string;
  hint?: string;
  /** A sentence that says how to fix the value. Shown instead of the hint. */
  error?: string;
}

/** An input with its label, hint and error wired together for screen readers. */
export function TextField({ label, hint, error, id, className, ...props }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const hasMessage = Boolean(error ?? hint);

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <Label.Root htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </Label.Root>
      <Input
        id={inputId}
        invalid={Boolean(error)}
        aria-describedby={hasMessage ? messageId : undefined}
        {...props}
      />
      <FieldMessage id={messageId} hint={hint} error={error} />
    </div>
  );
}
