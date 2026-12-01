import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

// M19a Button (PLAN.md "Control set"):
// - primary: amber fill, one per window (Apply, Save)
// - secondary: outlined, the default
// - ghost: no border until hover (window title buttons, inline actions)
// - danger: Delete
// - link: inline text action (a breadcrumb step, "Line 4")
// `pressed` makes it a toggle (aria-pressed), drawn in the accent.

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: ReactNode;
  // A shortcut hint after the label, like "F6".
  shortcut?: string;
  pressed?: boolean;
  // Square, icon only (give it an aria-label).
  iconOnly?: boolean;
}

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, shortcut, pressed, iconOnly, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={cx('ui-btn', `ui-btn--${variant}`, size === 'sm' && 'ui-btn--sm', iconOnly && 'ui-btn--icon', className)}
      {...rest}
    >
      {icon && (
        <span className="ui-btn__icon" aria-hidden>
          {icon}
        </span>
      )}
      {children}
      {shortcut && (
        <kbd className="ui-kbd" aria-hidden>
          {shortcut}
        </kbd>
      )}
    </button>
  );
});
