import { useEffect, useState } from 'react';

// M19a: the color theme (PLAN.md "Themes", decided with Jordan 2026-11-28).
// Graphite is the default; Paper (light) and Blueprint are options, and
// "Match system" follows the OS (Graphite when it is dark, Paper when it is
// light). The colors themselves live in styles/tokens.css, keyed on
// <html data-theme>; switching is instant (CSS variables plus Monaco's
// setTheme), no reload.

export type ThemeName = 'graphite' | 'paper' | 'blueprint';
export type ThemeSetting = ThemeName | 'system';

export const THEME_CHOICES: { value: ThemeSetting; label: string; description: string }[] = [
  { value: 'graphite', label: 'Graphite', description: 'Dark, with amber for what is active (the default)' },
  { value: 'paper', label: 'Paper', description: 'Light' },
  { value: 'blueprint', label: 'Blueprint', description: 'Blue-tinted dark, with a blue accent' },
  { value: 'system', label: 'Match system', description: 'Graphite when the system is dark, Paper when it is light' },
];

export function isThemeSetting(v: unknown): v is ThemeSetting {
  return v === 'graphite' || v === 'paper' || v === 'blueprint' || v === 'system';
}

export function resolveTheme(setting: ThemeSetting, systemDark: boolean): ThemeName {
  if (setting === 'system') return systemDark ? 'graphite' : 'paper';
  return setting;
}

export function isDarkTheme(name: ThemeName): boolean {
  return name !== 'paper';
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemIsDark(): boolean {
  return typeof matchMedia === 'function' ? matchMedia(DARK_QUERY).matches : true;
}

// The theme in effect for a setting, following OS changes while it is
// "Match system". Also writes it to <html data-theme>.
export function useAppliedTheme(setting: ThemeSetting): ThemeName {
  const [dark, setDark] = useState(systemIsDark);
  useEffect(() => {
    if (setting !== 'system' || typeof matchMedia !== 'function') return;
    const mq = matchMedia(DARK_QUERY);
    const onChange = () => setDark(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setting]);
  const name = resolveTheme(setting, dark);
  // Before paint, so nothing flashes in the old colors.
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme !== name) {
    document.documentElement.dataset.theme = name;
  }
  return name;
}

// A token's current value (after the theme above has been applied).
export function readToken(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// '#abc', '#aabbcc', 'rgba(r, g, b, a)' or 'rgb(r, g, b)' as '#rrggbb' or
// '#rrggbbaa' (what Monaco's theme colors take). Unknown text comes back
// unchanged.
export function toHexColor(css: string): string {
  const s = css.trim();
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return s.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(s)) return `#${[...s.slice(1)].map((c) => c + c).join('')}`.toLowerCase();
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (!m) return s;
  const hex = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, '0');
  const alpha = m[4] === undefined ? '' : hex(Number(m[4]) * 255);
  return `#${hex(Number(m[1]))}${hex(Number(m[2]))}${hex(Number(m[3]))}${alpha}`;
}

// Monaco wants rule colors without '#' or alpha.
function ruleColor(token: string): string {
  return toHexColor(readToken(token)).slice(1, 7);
}

export const MONACO_THEME_IDS: Record<ThemeName, string> = {
  graphite: 'scadstudio-graphite',
  paper: 'scadstudio-paper',
  blueprint: 'scadstudio-blueprint',
};

export interface MonacoThemeData {
  base: 'vs' | 'vs-dark';
  inherit: boolean;
  rules: { token: string; foreground?: string; fontStyle?: string }[];
  colors: Record<string, string>;
}

// The Monaco theme for whatever theme is applied now, built from the same
// tokens as the rest of the app.
export function monacoThemeData(name: ThemeName): MonacoThemeData {
  const c = (token: string) => toHexColor(readToken(token));
  return {
    base: isDarkTheme(name) ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: ruleColor('--syntax-identifier') },
      { token: 'keyword', foreground: ruleColor('--syntax-keyword') },
      { token: 'type.identifier', foreground: ruleColor('--syntax-builtin') },
      { token: 'identifier', foreground: ruleColor('--syntax-identifier') },
      { token: 'number', foreground: ruleColor('--syntax-number') },
      { token: 'number.float', foreground: ruleColor('--syntax-number') },
      { token: 'string', foreground: ruleColor('--syntax-string') },
      { token: 'comment', foreground: ruleColor('--syntax-comment'), fontStyle: 'italic' },
      { token: 'variable.predefined', foreground: ruleColor('--syntax-special') },
      { token: 'annotation', foreground: ruleColor('--accent-text') },
      { token: 'delimiter', foreground: ruleColor('--syntax-punctuation') },
      { token: 'operator', foreground: ruleColor('--syntax-punctuation') },
    ],
    colors: {
      'editor.background': c('--bg-editor'),
      'editor.foreground': c('--syntax-identifier'),
      'editorLineNumber.foreground': c('--text-faint'),
      'editorLineNumber.activeForeground': c('--text-muted'),
      'editor.lineHighlightBackground': c('--editor-line-selected'),
      'editor.lineHighlightBorder': c('--editor-line-selected'),
      'editor.selectionBackground': c('--editor-selection'),
      'editor.inactiveSelectionBackground': c('--editor-selection'),
      'editorCursor.foreground': c('--accent'),
      'editorIndentGuide.background1': c('--border'),
      'editorWidget.background': c('--bg-raised'),
      'editorWidget.border': c('--border-window'),
      'input.background': c('--bg-field'),
      'input.border': c('--border-control'),
      'focusBorder': c('--accent'),
      'scrollbarSlider.background': c('--border-button'),
      'scrollbarSlider.hoverBackground': c('--border-control'),
    },
  };
}

// Viewport colors three.js needs as values (the grid; the background is the
// pane's CSS gradient behind a transparent canvas).
export function viewportColors(): { grid: string; gridMajor: string } {
  return { grid: readToken('--viewport-grid') || 'gray', gridMajor: readToken('--viewport-grid-major') || 'gray' };
}
