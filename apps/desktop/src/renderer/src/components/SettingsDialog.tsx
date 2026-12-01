import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/Button';
import { CloseIcon } from './ui/icons';
import { Select, SearchSelect, type SelectGroup } from './ui/Select';
import { ValueField } from './ui/ValueField';
import { THEME_CHOICES, type ThemeSetting } from '../theme';
import type { FontEntry } from '../fontOptions';

// M19a: Settings is a dialog with a section list (Appearance, Editor,
// Rendering) beside one scrolling page; the list follows the scroll.
//
// M15: Settings > Editor sets the code editor's font and size, like a code
// editor's own settings (decided with Jordan 2026-11-25). Fonts used in
// models are not here: they are written in the code (text(font=...)) and
// picked from the Text panel.

export interface EditorFontSettings {
  editorFontFamily: string;
  editorFontSize: number;
}

// M18: Settings > Rendering (decided with Jordan 2026-11-27).
export type PreviewMode = 'auto' | 'always' | 'off';
export interface AppSettingsState extends EditorFontSettings {
  previewMode: PreviewMode;
  previewSegments: number;
  // M19a: Settings > Appearance.
  theme: ThemeSetting;
}

const PREVIEW_MODE_LABELS: { mode: PreviewMode; label: string }[] = [
  { mode: 'auto', label: 'Auto: only slow parts (2 s or more)' },
  { mode: 'always', label: 'Always' },
  { mode: 'off', label: 'Off: always full detail' },
];
const PREVIEW_SEGMENT_LABELS: { segments: number; label: string }[] = [
  { segments: 16, label: '16 segments (fastest)' },
  { segments: 24, label: '24 segments' },
  { segments: 32, label: '32 segments (closest to the real shape)' },
];

interface SettingsDialogProps {
  settings: AppSettingsState;
  onChange: (patch: Partial<AppSettingsState>) => void;
  onClose: () => void;
}

// Installed families, code (monospaced) fonts first.
export function editorFontChoices(entries: FontEntry[]): { monospace: string[]; other: string[] } {
  const mono = new Set<string>();
  const all = new Set<string>();
  for (const e of entries) {
    if (e.source !== 'system') continue;
    all.add(e.family);
    if (e.monospace) mono.add(e.family);
  }
  const sort = (xs: Iterable<string>) => [...xs].sort((a, b) => a.localeCompare(b));
  return { monospace: sort(mono), other: sort([...all].filter((f) => !mono.has(f))) };
}

const SECTIONS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'editor', label: 'Editor' },
  { id: 'rendering', label: 'Rendering' },
] as const;

function SettingRow({ label, children, hint }: { label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="settings__row">
      <span className="settings__label">{label}</span>
      <div className="settings__control">
        {children}
        {hint && <div className="settings__hint">{hint}</div>}
      </div>
    </div>
  );
}

export function SettingsDialog({ settings, onChange, onClose }: SettingsDialogProps) {
  const [fonts, setFonts] = useState<FontEntry[] | null>(null);
  const [active, setActive] = useState<string>('appearance');
  const bodyRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    void window.scadstudio
      .listFonts('')
      .then((list) => !cancelled && setFonts(list))
      .catch(() => !cancelled && setFonts([]));
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A popup open inside the dialog closes first (it stops the event).
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const choices = editorFontChoices(fonts ?? []);
  const known = settings.editorFontFamily === '' || choices.monospace.includes(settings.editorFontFamily) || choices.other.includes(settings.editorFontFamily);
  const fontGroupsForSelect: SelectGroup<string>[] = [
    { label: 'Built in', options: [{ value: '', label: 'Default' }] },
    ...(choices.monospace.length > 0 ? [{ label: 'Code fonts (monospaced)', options: choices.monospace.map((f) => ({ value: f, label: f, render: <span style={{ fontFamily: `"${f}"` }}>{f}</span> })) }] : []),
    ...(choices.other.length > 0 ? [{ label: 'Other installed fonts', options: choices.other.map((f) => ({ value: f, label: f, render: <span style={{ fontFamily: `"${f}"` }}>{f}</span> })) }] : []),
  ];

  // The section list follows the scroll position, and scrolls to a section.
  const onScroll = () => {
    const body = bodyRef.current;
    if (!body) return;
    let current: string = SECTIONS[0].id;
    for (const sec of SECTIONS) {
      const el = body.querySelector<HTMLElement>(`[data-section="${sec.id}"]`);
      if (el && el.offsetTop - body.offsetTop <= body.scrollTop + 24) current = sec.id;
    }
    setActive(current);
  };
  const goTo = (id: string) => {
    const body = bodyRef.current;
    const el = body?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!body || !el) return;
    body.scrollTo({ top: el.offsetTop - body.offsetTop, behavior: 'smooth' });
    setActive(id);
  };

  return (
    <div
      role="presentation"
      className="settings-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Settings" className="settings">
        <div className="settings__head">
          <strong className="settings__title">Settings</strong>
          <Button variant="ghost" iconOnly onClick={onClose} aria-label="Close settings" title="Close (Esc)">
            <CloseIcon />
          </Button>
        </div>
        <div className="settings__main">
          <nav className="settings__nav" aria-label="Settings sections">
            {SECTIONS.map((sec) => (
              <button key={sec.id} type="button" className="settings__nav-item" aria-current={active === sec.id ? 'true' : undefined} onClick={() => goTo(sec.id)}>
                {sec.label}
              </button>
            ))}
          </nav>
          <div className="settings__body" ref={bodyRef} onScroll={onScroll}>
            <section data-section="appearance" aria-label="Appearance" className="settings__section">
              <h3 className="ui-section-head">Appearance</h3>
              <SettingRow label="Theme" hint={THEME_CHOICES.find((t) => t.value === settings.theme)?.description}>
                <Select<ThemeSetting>
                  aria-label="Theme"
                  value={settings.theme}
                  width={240}
                  options={THEME_CHOICES.map((t) => ({ value: t.value, label: t.label }))}
                  onChange={(theme) => onChange({ theme })}
                />
              </SettingRow>
            </section>
            <section data-section="editor" aria-label="Editor" className="settings__section">
              <h3 className="ui-section-head">Editor</h3>
              <SettingRow label="Editor font">
                <SearchSelect
                  aria-label="Editor font"
                  value={settings.editorFontFamily}
                  width={240}
                  disabled={fonts === null}
                  groups={fontGroupsForSelect}
                  fallbackLabel={known ? undefined : `${settings.editorFontFamily} (not installed)`}
                  placeholder="Filter fonts"
                  onChange={(editorFontFamily) => onChange({ editorFontFamily })}
                />
              </SettingRow>
              <SettingRow label="Editor font size">
                <ValueField
                  aria-label="Editor font size"
                  value={String(settings.editorFontSize)}
                  width={72}
                  min={8}
                  max={40}
                  onCommit={(text) => {
                    const n = Number(text);
                    if (Number.isFinite(n) && n >= 8 && n <= 40) onChange({ editorFontSize: Math.round(n) });
                  }}
                />
              </SettingRow>
              <div
                className="settings__preview"
                style={{ fontFamily: settings.editorFontFamily ? `"${settings.editorFontFamily}", monospace` : 'monospace', fontSize: settings.editorFontSize }}
              >
                translate([0, 0, 1]) cube(10);
              </div>
              <div className="settings__hint">Fonts used in models are set in the code with text(font=&quot;...&quot;); pick them from the Text tool&apos;s panel.</div>
            </section>
            <section data-section="rendering" aria-label="Rendering" className="settings__section">
              <h3 className="ui-section-head">Rendering</h3>
              <SettingRow label="Quick preview">
                <Select<PreviewMode>
                  aria-label="Quick preview"
                  value={settings.previewMode}
                  width={280}
                  options={PREVIEW_MODE_LABELS.map(({ mode, label }) => ({ value: mode, label }))}
                  onChange={(previewMode) => onChange({ previewMode })}
                />
              </SettingRow>
              <SettingRow label="Preview detail">
                <Select<number>
                  aria-label="Preview detail"
                  value={settings.previewSegments}
                  width={280}
                  disabled={settings.previewMode === 'off'}
                  options={PREVIEW_SEGMENT_LABELS.map(({ segments, label }) => ({ value: segments, label }))}
                  onChange={(previewSegments) => onChange({ previewSegments })}
                />
              </SettingRow>
              <div className="settings__hint">
                A preview draws curves with fewer segments while you edit, so slow models update quickly. Render (F6) draws everything at full detail.
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
