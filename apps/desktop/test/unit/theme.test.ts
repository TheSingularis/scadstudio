import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isDarkTheme, isThemeSetting, resolveTheme, toHexColor } from '../../src/renderer/src/theme';

describe('theme setting', () => {
  it('resolves Match system to Graphite or Paper', () => {
    expect(resolveTheme('system', true)).toBe('graphite');
    expect(resolveTheme('system', false)).toBe('paper');
    expect(resolveTheme('blueprint', false)).toBe('blueprint');
    expect(resolveTheme('paper', true)).toBe('paper');
  });

  it('knows which themes are dark and which settings exist', () => {
    expect(isDarkTheme('graphite')).toBe(true);
    expect(isDarkTheme('blueprint')).toBe(true);
    expect(isDarkTheme('paper')).toBe(false);
    expect(isThemeSetting('system')).toBe(true);
    expect(isThemeSetting('solarized')).toBe(false);
    expect(isThemeSetting(undefined)).toBe(false);
  });

  it('turns CSS colors into the hex Monaco takes', () => {
    expect(toHexColor('#ABC')).toBe('#aabbcc');
    expect(toHexColor(' #1F2024 ')).toBe('#1f2024');
    expect(toHexColor('rgb(255, 0, 16)')).toBe('#ff0010');
    expect(toHexColor('rgba(232, 163, 61, 0.5)')).toBe('#e8a33d80');
    expect(toHexColor('steelblue')).toBe('steelblue');
  });
});

// The contrast promise in tokens.css: text at least 4.5:1 on the surfaces
// it sits on, control outlines at least 3:1 (WCAG AA), in every theme.
function themeTokens(): Record<string, Record<string, string>> {
  const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/tokens.css'), 'utf8');
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/\[data-theme='(\w+)'\]\s*\{([^}]*)\}/g)) {
    const vars: Record<string, string> = {};
    for (const v of m[2].matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[v[1]] = v[2].trim();
    out[m[1]] = vars;
  }
  return out;
}

function luminance(hex: string): number {
  const h = toHexColor(hex).slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('theme tokens', () => {
  const themes = themeTokens();
  it('defines all three themes with the same tokens', () => {
    expect(Object.keys(themes).sort()).toEqual(['blueprint', 'graphite', 'paper']);
    const keys = Object.keys(themes.graphite).sort();
    expect(Object.keys(themes.paper).sort()).toEqual(keys);
    expect(Object.keys(themes.blueprint).sort()).toEqual(keys);
  });

  for (const [name, t] of Object.entries(themes)) {
    it(`${name}: text and outlines meet WCAG AA`, () => {
      for (const bg of ['--bg-app', '--bg-panel', '--bg-raised', '--bg-field']) {
        expect(contrast(t['--text'], t[bg]), `--text on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t['--text-muted'], t[bg]), `--text-muted on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t['--accent-text'], t[bg]), `--accent-text on ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t['--border-control'], t[bg]), `--border-control on ${bg}`).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(t['--on-accent'], t['--accent']), '--on-accent on --accent').toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--danger'], t['--bg-panel']), '--danger on --bg-panel').toBeGreaterThanOrEqual(4.5);
    });
  }
});
