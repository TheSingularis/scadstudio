import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from './ui/Button';
import { MoreIcon } from './ui/icons';
import { MenuButton, type MenuEntry } from './ui/Menu';
import { fitToolbar, type FitItem } from '../toolbarLayout';

// M19b labeled toolbar (decided 2026-11-28, style #2): every tool is an
// icon with a short label under it, groups are separated by thin dividers,
// and when the window is too narrow the least-used tools of a group fold
// into a "More" menu at that group's end (toolbarLayout.ts fitToolbar).

export interface ToolItem {
  id: string;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  // A dropdown instead of a click (the Sketch tool's planes).
  menu?: MenuEntry[];
  pressed?: boolean;
  disabled?: boolean;
  // Tooltip: name, shortcut and a line of help.
  title?: string;
  // Higher stays visible longer when space runs out; Infinity never folds.
  priority?: number;
  // Wider than the standard button (a custom module's longer name).
  width?: number;
  italic?: boolean;
}

export interface ToolGroup {
  id: string;
  // The group's accessible name (role="group").
  label: string;
  items: ToolItem[];
  // Drawn in the accent: the contextual 2D/3D group.
  accent?: boolean;
  // Something that never folds, before or after the tools (a filter box, a
  // badge), with its width for the fit.
  leading?: ReactNode;
  leadingWidth?: number;
  trailing?: ReactNode;
  trailingWidth?: number;
}

export const TOOL_WIDTH = 54;
const GAP = 2;
const DIVIDER = 13;
const MORE_WIDTH = 34;
const PADDING = 16;

// Width for a tool whose label is longer than the standard button fits
// (labels are 10.5 px Inter, about 6 px a character).
export function labelWidth(label: string): number {
  return Math.max(TOOL_WIDTH, Math.min(104, Math.round(label.length * 6 + 14)));
}

export function ToolButton({ item, accent }: { item: ToolItem; accent?: boolean }) {
  const content = (
    <>
      <span className="tb-btn__icon">{item.icon}</span>
      <span className="tb-btn__label" style={item.italic ? { fontStyle: 'italic' } : undefined}>
        {item.label}
      </span>
    </>
  );
  const className = cx('tb-btn', accent && 'tb-btn--context');
  const style = item.width ? { width: item.width } : undefined;
  if (item.menu) {
    return (
      <MenuButton entries={item.menu} className={className} title={item.title} disabled={item.disabled} menuLabel={item.label}>
        {content}
      </MenuButton>
    );
  }
  return (
    <button type="button" className={className} style={style} aria-pressed={item.pressed} disabled={item.disabled} title={item.title} onClick={item.onClick}>
      {content}
    </button>
  );
}

function foldedEntry(item: ToolItem): MenuEntry {
  if (item.menu) return { kind: 'submenu', label: item.label, icon: item.icon, items: item.menu, disabled: item.disabled };
  return { label: item.label, icon: item.icon, onSelect: () => item.onClick?.(), disabled: item.disabled, title: item.title };
}

export function Toolbar({ groups, trailing, trailingWidth = 0, testId }: { groups: ToolGroup[]; trailing?: ReactNode; trailingWidth?: number; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(Number.POSITIVE_INFINITY);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setAvailable(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shown = groups.filter((g) => g.items.length > 0 || g.leading || g.trailing);
  const folded = useMemo(() => {
    const items: FitItem[] = shown.flatMap((g) =>
      g.items.map((item) => ({ id: `${g.id}/${item.id}`, group: g.id, width: (item.width ?? TOOL_WIDTH) + GAP, priority: item.priority ?? 5 })),
    );
    const fixed =
      PADDING + trailingWidth + Math.max(0, shown.length - 1) * DIVIDER + shown.reduce((sum, g) => sum + (g.leadingWidth ?? 0) + (g.trailingWidth ?? 0), 0);
    return fitToolbar(items, { available, moreWidth: MORE_WIDTH, fixed });
    // `shown` is rebuilt every render; its content is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available, trailingWidth, shown.map((g) => `${g.id}:${g.items.map((i) => `${i.id}~${i.width ?? ''}~${i.priority ?? ''}`).join(',')}:${g.leadingWidth}:${g.trailingWidth}`).join('|')]);

  return (
    <div ref={ref} className="app-toolbar" role="toolbar" aria-label="Tools" data-testid={testId}>
      {shown.map((g, gi) => {
        const visible = g.items.filter((item) => !folded.has(`${g.id}/${item.id}`));
        const hidden = g.items.filter((item) => folded.has(`${g.id}/${item.id}`));
        return (
          <Fragment key={g.id}>
            {gi > 0 && <span className="tb-divider" aria-hidden />}
            <div role="group" aria-label={g.label} className={cx('tb-group', g.accent && 'tb-group--context')}>
              {g.leading}
              {visible.map((item) => (
                <ToolButton key={item.id} item={item} accent={g.accent} />
              ))}
              {hidden.length > 0 && (
                <MenuButton
                  entries={hidden.map(foldedEntry)}
                  className="tb-btn tb-btn--more"
                  aria-label={`More ${g.label} tools`}
                  title={`More ${g.label} tools: ${hidden.map((h) => h.label).join(', ')}`}
                  menuLabel={`More ${g.label} tools`}
                >
                  <span className="tb-btn__icon">
                    <MoreIcon size={18} />
                  </span>
                  <span className="tb-btn__label">More</span>
                </MenuButton>
              )}
              {g.trailing}
            </div>
          </Fragment>
        );
      })}
      {trailing && <div className="tb-trailing">{trailing}</div>}
    </div>
  );
}
