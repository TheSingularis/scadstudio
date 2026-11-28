import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './Button';
import { ErrorIcon, InfoIcon, WarningIcon } from './icons';

// M19a small controls: Switch, Callout, Badge, Kbd, and the app-wide
// tooltip.

// A setting that is on or off (Settings). Parameter booleans use the
// themed checkbox instead.
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="ui-switch" onClick={() => onChange(!checked)}>
      <span className="ui-switch__thumb" />
    </button>
  );
}

export type CalloutTone = 'info' | 'warning' | 'error';

// A note inside a window or panel.
export function Callout({ tone = 'info', children, role, testId, className }: { tone?: CalloutTone; children: ReactNode; role?: string; testId?: string; className?: string }) {
  const Icon = tone === 'error' ? ErrorIcon : tone === 'warning' ? WarningIcon : InfoIcon;
  return (
    <div role={role ?? (tone === 'error' ? 'alert' : 'note')} data-testid={testId} className={cx('ui-callout', `ui-callout--${tone}`, className)}>
      <Icon className="ui-callout__icon" />
      <div className="ui-callout__body">{children}</div>
    </div>
  );
}

export function Badge({ tone = 'count', children, title, testId, role }: { tone?: 'count' | 'experimental' | 'accent'; children: ReactNode; title?: string; testId?: string; role?: string }) {
  return (
    <span className={cx('ui-badge', `ui-badge--${tone}`)} title={title} data-testid={testId} role={role}>
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ui-kbd">{children}</kbd>;
}

// ---- Tooltips --------------------------------------------------------------
//
// One style for every tooltip (PLAN.md: 500 ms delay, the name, the
// shortcut and a line of help). Controls keep writing plain `title`
// attributes; this layer shows them in the app's look instead of the OS's.
// While a tooltip is up the element's title moves to data-ui-title (so the
// OS one doesn't show too) and comes back as soon as the pointer leaves.

const TOOLTIP_DELAY_MS = 500;

export function TooltipLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const owner = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const restore = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const el = owner.current;
      if (el && el.dataset.uiTitle !== undefined) {
        if (!el.hasAttribute('title')) el.setAttribute('title', el.dataset.uiTitle);
        delete el.dataset.uiTitle;
        if (el.dataset.uiTitleLabel !== undefined) {
          el.removeAttribute('aria-label');
          delete el.dataset.uiTitleLabel;
        }
      }
      owner.current = null;
      setTip(null);
    };
    const onOver = (e: PointerEvent) => {
      const target = e.target instanceof Element ? (e.target.closest('[title]') as HTMLElement | null) : null;
      if (target === owner.current) return;
      if (owner.current && target && owner.current.contains(target) === false) restore();
      if (!target) return;
      // Monaco and the 3D view draw their own hovers.
      if (target.closest('.monaco-editor, canvas')) return;
      const text = target.getAttribute('title');
      if (!text) return;
      restore();
      owner.current = target;
      target.dataset.uiTitle = text;
      target.removeAttribute('title');
      // The title was this control's accessible name: keep it named.
      if (!target.hasAttribute('aria-label') && !target.textContent?.trim()) {
        target.setAttribute('aria-label', text);
        target.dataset.uiTitleLabel = '';
      }
      timer.current = setTimeout(() => {
        if (owner.current !== target || !target.isConnected) return;
        const r = target.getBoundingClientRect();
        const below = r.top < 80;
        setTip({ text, x: Math.min(Math.max(8, r.left + r.width / 2), window.innerWidth - 8), y: below ? r.bottom + 6 : r.top - 6, below });
      }, TOOLTIP_DELAY_MS);
    };
    const onOut = (e: PointerEvent) => {
      const el = owner.current;
      if (!el) return;
      const to = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (to && el.contains(to)) return;
      restore();
    };
    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('pointerout', onOut, true);
    document.addEventListener('pointerdown', restore, true);
    document.addEventListener('keydown', restore, true);
    window.addEventListener('blur', restore);
    return () => {
      restore();
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('pointerout', onOut, true);
      document.removeEventListener('pointerdown', restore, true);
      document.removeEventListener('keydown', restore, true);
      window.removeEventListener('blur', restore);
    };
  }, []);

  if (!tip) return null;
  const [first, ...rest] = tip.text.split('\n');
  return createPortal(
    <div role="tooltip" className={cx('ui-tooltip', tip.below && 'ui-tooltip--below')} style={{ left: tip.x, top: tip.y }}>
      <span className="ui-tooltip__title">{first}</span>
      {rest.length > 0 && <span className="ui-tooltip__help">{rest.join('\n')}</span>}
    </div>,
    document.body,
  );
}
