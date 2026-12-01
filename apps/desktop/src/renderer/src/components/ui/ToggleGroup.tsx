import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './Button';

// M19a segmented choice: Move / Rotate / Scale, Local / World, Union /
// Difference / Intersection, Linear / Rotate, ... Each option is a button
// with aria-pressed, in a group named by `label`; Left/Right move between
// options (and choose), like a radio group.

export interface ToggleOption<T> {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
  // Accessible name when the label isn't plain text.
  ariaLabel?: string;
}

export interface ToggleGroupProps<T> {
  label: string;
  value: T | null;
  options: ToggleOption<T>[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
  // Stretch to the row's width.
  fill?: boolean;
  className?: string;
}

export function ToggleGroup<T extends string | number>({ label, value, options, onChange, size = 'md', disabled, fill, className }: ToggleGroupProps<T>) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const enabled = options.filter((o) => !o.disabled && !disabled);
    const at = enabled.findIndex((o) => o.value === value);
    const next = enabled[(at + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    if (!next) return;
    e.preventDefault();
    onChange(next.value);
    const buttons = ref.current?.querySelectorAll<HTMLButtonElement>('button');
    buttons?.[options.indexOf(next)]?.focus();
  };
  return (
    <span ref={ref} role="group" aria-label={label} className={cx('ui-segmented', size === 'sm' && 'ui-segmented--sm', fill && 'ui-segmented--fill', className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          className="ui-segmented__item"
          aria-pressed={o.value === value}
          aria-label={o.ariaLabel}
          title={o.title}
          disabled={disabled || o.disabled}
          onClick={() => onChange(o.value)}
          onKeyDown={onKeyDown}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}
