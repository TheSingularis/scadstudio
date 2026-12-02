import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './ui/Button';
import { CloseIcon } from './ui/icons';
import { Kbd } from './ui/misc';
import { BrandMark } from '../icons/cad';
import { SHORTCUT_SECTIONS } from '../shortcuts';

// M19b: the Help menu's two dialogs, in the Settings dialog's frame.

function SimpleDialog({ label, onClose, children, width = 560 }: { label: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      role="presentation"
      className="settings-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={label} className="settings help-dialog" style={{ width: `min(${width}px, calc(100vw - 32px))` }}>
        <div className="settings__head">
          <strong className="settings__title">{label}</strong>
          <Button variant="ghost" iconOnly onClick={onClose} aria-label={`Close ${label.toLowerCase()}`} title="Close (Esc)" autoFocus>
            <CloseIcon />
          </Button>
        </div>
        <div className="help-dialog__body">{children}</div>
      </div>
    </div>
  );
}

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <SimpleDialog label="Keyboard shortcuts" onClose={onClose}>
      {SHORTCUT_SECTIONS.map((section) => (
        <section key={section.title} className="help-dialog__section" aria-label={section.title}>
          <div className="ui-section-head">{section.title}</div>
          <table className="help-dialog__keys">
            <tbody>
              {section.rows.map((row) => (
                <tr key={row.keys + row.what}>
                  <td>
                    {row.keys.split(/(, | or )/).map((part, i) => (part === ', ' || part === ' or ' ? <span key={i}>{part}</span> : <Kbd key={i}>{part}</Kbd>))}
                  </td>
                  <td>{row.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </SimpleDialog>
  );
}

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const [info, setInfo] = useState<Awaited<ReturnType<Window['scadstudio']['appInfo']>> | null>(null);
  useEffect(() => {
    let live = true;
    void window.scadstudio
      .appInfo()
      .then((i) => live && setInfo(i))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return (
    <SimpleDialog label="About ScadStudio" onClose={onClose} width={440}>
      <div className="help-dialog__about">
        <BrandMark size={48} />
        <div>
          <div className="help-dialog__name">ScadStudio</div>
          <div className="ui-muted">Your model is the source code.</div>
        </div>
      </div>
      <dl className="help-dialog__facts">
        <dt>Version</dt>
        <dd data-testid="about-version">{info ? `beta-v${info.version}` : '…'}</dd>
        <dt>Electron</dt>
        <dd>{info?.electron ?? '…'}</dd>
        <dt>Chromium</dt>
        <dd>{info?.chrome ?? '…'}</dd>
        <dt>Platform</dt>
        <dd>{info?.platform ?? '…'}</dd>
      </dl>
      <p className="ui-muted">A visual CAD editor that reads and writes real OpenSCAD. Geometry by OpenSCAD (WebAssembly, Manifold). Licensed GPL-3.0-or-later.</p>
      <div className="help-dialog__actions">
        <Button onClick={() => window.scadstudio.openProjectPage('home')}>Project page</Button>
        <Button onClick={() => window.scadstudio.openProjectPage('releases')}>Releases</Button>
      </div>
    </SimpleDialog>
  );
}
