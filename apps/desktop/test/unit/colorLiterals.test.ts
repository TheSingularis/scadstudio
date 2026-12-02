import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// M19a guard (PLAN.md "Design language and base UI (M19)", step 7): renderer
// components take their colors from the theme tokens in styles/tokens.css,
// never from a hex or rgb() literal, so every theme reaches every control.
//
// The exceptions are model colors: what a part looks like in the viewport
// (its default blue, the selection amber, the boolean roles, the snap
// markers) is the same in every theme (M10a), so those constants stay in
// code. Each one is listed here by file; a new literal anywhere else fails.

const ROOT = join(__dirname, '../../src/renderer/src');

const ALLOWED: Record<string, string[]> = {
  // Mesh, highlight, edge, light and snap-marker colors (three.js materials).
  'components/Viewport.tsx': [
    '#4a90d9',
    '#e8a33d',
    '#d9534f',
    '#a855f7',
    '#ffffff',
    '#7d828a',
    '#8a8f98',
    '#1b1b1b',
    '#000000',
    '#2da44e',
    '#1f9fb4',
    '#555555',
  ],
  // The nav cube's hover tint, the same in every theme.
  'components/NavCube.tsx': ['#8fbbe8'],
  // A part with no color() draws in the default mesh blue (Viewport.tsx).
  'App.tsx': ['#4a90d9'],
  // M19b: the app's mark in the top bar (brand Part amber and Ghost blue).
  'icons/cad.tsx': ['#e8a33d', '#4a90d9'],
};

const LITERAL = /(?<![&\w])#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return name.endsWith('.tsx') ? [path] : [];
  });
}

describe('renderer color literals', () => {
  it('only the listed model colors are written as literals in .tsx files', () => {
    const problems: string[] = [];
    for (const file of tsxFiles(ROOT)) {
      const rel = relative(ROOT, file).split('\\').join('/');
      const allowed = new Set((ALLOWED[rel] ?? []).map((c) => c.toLowerCase()));
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          for (const m of line.matchAll(LITERAL)) {
            if (!allowed.has(m[0].toLowerCase())) problems.push(`${rel}:${i + 1}: ${m[0]} (use a token from styles/tokens.css)`);
          }
        });
    }
    expect(problems).toEqual([]);
  });

  it('every allowlisted literal is still used (stale entries go)', () => {
    for (const [rel, colors] of Object.entries(ALLOWED)) {
      const text = readFileSync(join(ROOT, rel), 'utf8').toLowerCase();
      for (const c of colors) expect(text, `${rel} no longer has ${c}`).toContain(`'${c}'`);
    }
  });
});
