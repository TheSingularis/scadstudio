import { Menu } from '@base-ui/react/menu';
import { Menubar } from '@base-ui/react/menubar';
import { forwardRef, useMemo, type ReactNode } from 'react';
import { cx } from './Button';
import { CheckIcon, ChevronRightIcon } from './icons';

// M19b menus (PLAN.md "Menus and the toolbar"): one declarative shape for
// every menu in the app, drawn three ways from the same entries:
// - AppMenubar: the in-window menu bar (File, Edit, View, ...);
// - MenuButton: a dropdown from a button (the toolbar's Sketch and More);
// - PointMenu: a menu at a point (right-click on a part).
// Base UI does the keyboard, focus and ARIA (menubar, menu, menuitem,
// menuitemradio, menuitemcheckbox); the look is ours (styles/ui.css).

export type MenuEntry =
  | {
      kind?: 'item';
      label: string;
      onSelect: () => void;
      // Shown right-aligned, like "Ctrl+S". Only a hint: the key itself is
      // handled by the app's shortcut handler.
      shortcut?: string;
      icon?: ReactNode;
      disabled?: boolean;
      danger?: boolean;
      // Tooltip: why it's disabled, or a line of help.
      title?: string;
    }
  | { kind: 'separator' }
  | { kind: 'label'; label: string }
  | { kind: 'submenu'; label: string; icon?: ReactNode; items: MenuEntry[]; disabled?: boolean }
  | { kind: 'radio'; value: string; options: { value: string; label: string; disabled?: boolean }[]; onChange: (value: string) => void }
  | { kind: 'check'; label: string; checked: boolean; onChange: (checked: boolean) => void; shortcut?: string; disabled?: boolean };

// Drops separators at the ends and doubled ones (entries come and go with
// the selection, so a group can end up empty).
export function tidyEntries(entries: readonly (MenuEntry | null | false | undefined)[]): MenuEntry[] {
  const out: MenuEntry[] = [];
  for (const e of entries) {
    if (!e) continue;
    if (e.kind === 'separator' && (out.length === 0 || out[out.length - 1].kind === 'separator')) continue;
    out.push(e);
  }
  while (out.length && out[out.length - 1].kind === 'separator') out.pop();
  return out;
}

function Shortcut({ keys }: { keys?: string }) {
  return keys ? (
    <kbd className="ui-menu__shortcut" aria-hidden>
      {keys}
    </kbd>
  ) : null;
}

export function MenuEntries({ entries }: { entries: readonly MenuEntry[] }) {
  return (
    <>
      {entries.map((entry, i) => {
        switch (entry.kind) {
          case 'separator':
            return <Menu.Separator key={i} className="ui-menu__separator" />;
          case 'label':
            return (
              <div key={i} className="ui-menu__label" role="presentation">
                {entry.label}
              </div>
            );
          case 'submenu':
            return (
              <Menu.SubmenuRoot key={entry.label} disabled={entry.disabled}>
                <Menu.SubmenuTrigger className="ui-menu__item" disabled={entry.disabled}>
                  <span className="ui-menu__icon">{entry.icon}</span>
                  <span className="ui-menu__text">{entry.label}</span>
                  <ChevronRightIcon className="ui-menu__chevron" />
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner className="ui-positioner" sideOffset={2} alignOffset={-5}>
                    <Menu.Popup className="ui-popup ui-menu">
                      <MenuEntries entries={entry.items} />
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            );
          case 'radio':
            return (
              <Menu.RadioGroup key={i} value={entry.value} onValueChange={(v) => entry.onChange(String(v))}>
                {entry.options.map((o) => (
                  <Menu.RadioItem key={o.value} value={o.value} disabled={o.disabled} className="ui-menu__item" closeOnClick>
                    <span className="ui-menu__icon">
                      <Menu.RadioItemIndicator>
                        <CheckIcon />
                      </Menu.RadioItemIndicator>
                    </span>
                    <span className="ui-menu__text">{o.label}</span>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            );
          case 'check':
            return (
              <Menu.CheckboxItem
                key={entry.label}
                checked={entry.checked}
                onCheckedChange={(v) => entry.onChange(v)}
                disabled={entry.disabled}
                className="ui-menu__item"
                closeOnClick
              >
                <span className="ui-menu__icon">
                  <Menu.CheckboxItemIndicator>
                    <CheckIcon />
                  </Menu.CheckboxItemIndicator>
                </span>
                <span className="ui-menu__text">{entry.label}</span>
                <Shortcut keys={entry.shortcut} />
              </Menu.CheckboxItem>
            );
          default:
            return (
              <Menu.Item
                key={`${entry.label}:${i}`}
                className={cx('ui-menu__item', entry.danger && 'ui-menu__item--danger')}
                disabled={entry.disabled}
                title={entry.title}
                onClick={entry.onSelect}
              >
                <span className="ui-menu__icon">{entry.icon}</span>
                <span className="ui-menu__text">{entry.label}</span>
                <Shortcut keys={entry.shortcut} />
              </Menu.Item>
            );
        }
      })}
    </>
  );
}

export interface TopMenu {
  label: string;
  entries: MenuEntry[];
}

// The in-window menu bar. Each trigger carries data-menu (its label) so the
// app's Alt+letter handler can open it.
export function AppMenubar({ menus }: { menus: readonly TopMenu[] }) {
  return (
    <Menubar className="app-menubar" aria-label="Menu bar">
      {menus.map((m) => (
        <Menu.Root key={m.label}>
          <Menu.Trigger className="app-menubar__trigger" data-menu={m.label}>
            {m.label}
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="ui-positioner" sideOffset={2} align="start">
              <Menu.Popup className="ui-popup ui-menu ui-menu--bar" aria-label={m.label}>
                <MenuEntries entries={m.entries} />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </Menubar>
  );
}

// A dropdown opened from a button. `trigger` is the button's content; the
// rest of the props go on the button.
export const MenuButton = forwardRef<
  HTMLButtonElement,
  {
    entries: readonly MenuEntry[];
    children: ReactNode;
    className?: string;
    title?: string;
    'aria-label'?: string;
    disabled?: boolean;
    align?: 'start' | 'end';
    menuLabel?: string;
  }
>(function MenuButton({ entries, children, className, title, align = 'start', menuLabel, disabled, ...rest }, ref) {
  return (
    <Menu.Root>
      <Menu.Trigger ref={ref} className={className} title={title} aria-label={rest['aria-label']} disabled={disabled}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="ui-positioner" sideOffset={4} align={align}>
          <Menu.Popup className="ui-popup ui-menu" aria-label={menuLabel}>
            <MenuEntries entries={entries} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
});

// A menu at a point on screen (right-click). Open while `at` is set;
// closing (Esc, a click outside, choosing an item) calls onClose.
export function PointMenu({
  at,
  entries,
  onClose,
  label,
}: {
  at: { x: number; y: number } | null;
  entries: readonly MenuEntry[];
  onClose: () => void;
  label: string;
}) {
  const anchor = useMemo(
    () => (at ? { getBoundingClientRect: () => DOMRect.fromRect({ x: at.x, y: at.y, width: 0, height: 0 }) } : null),
    [at],
  );
  return (
    <Menu.Root
      open={at !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Menu.Portal>
        <Menu.Positioner className="ui-positioner" anchor={anchor} side="bottom" align="start" sideOffset={2}>
          <Menu.Popup className="ui-popup ui-menu" aria-label={label} data-testid="context-menu">
            <MenuEntries entries={entries} />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
