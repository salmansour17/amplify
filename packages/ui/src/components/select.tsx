import { Select as RadixSelect } from 'radix-ui';
import { useId } from 'react';
import { cx, focusRing } from '../cx.js';
import { CheckIcon, ChevronDownIcon } from '../icons.js';
import { FieldMessage } from './input.js';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label: string;
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  hint?: string;
  /** A sentence that says how to fix the choice. */
  error?: string;
  /** Keep the label for screen readers only, when the context already makes it clear. */
  hideLabel?: boolean;
  className?: string;
}

/** A labelled dropdown. Opens with Enter, Space or the arrow keys; typing a letter jumps to an option. */
export function Select({
  label,
  options,
  placeholder,
  hint,
  error,
  hideLabel = false,
  className,
  ...rootProps
}: SelectProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <span id={labelId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-ink'}>
        {label}
      </span>
      <RadixSelect.Root {...rootProps}>
        <RadixSelect.Trigger
          aria-labelledby={labelId}
          aria-describedby={error || hint ? messageId : undefined}
          aria-invalid={error ? true : undefined}
          className={cx(
            'flex h-10 w-full items-center justify-between gap-2 rounded-md bg-ground px-3 text-start text-base text-ink',
            'data-placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50',
            error ? 'border-2 border-ink' : 'border border-line hover:border-muted',
            focusRing,
          )}
        >
          <RadixSelect.Value placeholder={placeholder} />
          <RadixSelect.Icon className="text-muted">
            <ChevronDownIcon className="size-4" />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-line bg-ground p-1 shadow-raised"
          >
            <RadixSelect.Viewport>
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled ?? false}
                  className="relative flex cursor-default items-center rounded-sm py-2 ps-8 pe-3 text-sm text-ink outline-none select-none data-disabled:opacity-50 data-highlighted:bg-blush"
                >
                  <RadixSelect.ItemIndicator className="absolute start-2 inline-flex text-accent-strong">
                    <CheckIcon className="size-4" />
                  </RadixSelect.ItemIndicator>
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      <FieldMessage id={messageId} hint={hint} error={error} />
    </div>
  );
}
