import type { Node } from 'web-tree-sitter';
import { parseScadSync } from './scadParser';

// M19a: the logic behind the ValueField control (PLAN.md "Control set").
// One field for every numeric parameter, position and pattern value. It
// holds OpenSCAD source text, so a value can be a number, a variable name
// or any expression, and it looks different for each:
//
// - literal     `10`              a plain number (or true/false)
// - variable    `width`           the name as a chip, its value beside it
// - expression  `width / 2 + 1`   the result at rest, the text when focused
// - unset       (nothing passed)  the default, faint
//
// Invalid text (not one expression, or an unknown name where the field
// knows every name in scope) is never written to the file.

export type ValueKind = 'literal' | 'variable' | 'expression' | 'unset';

const NUMBER = /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i;
const NAME = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*$/;
const RESERVED = new Set(['true', 'false', 'undef', 'PI']);

export function isNumberText(text: string): boolean {
  return NUMBER.test(text);
}

export function classifyValue(text: string | null): { kind: ValueKind; name?: string } {
  if (text === null) return { kind: 'unset' };
  if (text.trim() === '') return { kind: 'unset' };
  if (NUMBER.test(text) || /^\s*(true|false)\s*$/.test(text)) return { kind: 'literal' };
  const m = NAME.exec(text);
  if (m && !RESERVED.has(m[1])) return { kind: 'variable', name: m[1] };
  return { kind: 'expression' };
}

// Arrow keys and the wheel: 1, Shift 10, Alt 0.1.
export function stepSize(mods: { shiftKey?: boolean; altKey?: boolean }): number {
  if (mods.shiftKey) return 10;
  if (mods.altKey) return 0.1;
  return 1;
}

function decimals(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const s = String(n);
  if (s.includes('e-')) return Number(s.split('e-')[1]);
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : s.length - dot - 1;
}

// `text` (a number) moved by `delta`, written with no more decimals than
// the value and the step need (so 0.1 + 0.2 reads 0.3).
export function stepNumberText(text: string, delta: number, bounds?: { min?: number; max?: number }): string | null {
  if (!NUMBER.test(text)) return null;
  const value = Number(text);
  let next = value + delta;
  if (bounds?.min !== undefined) next = Math.max(bounds.min, next);
  if (bounds?.max !== undefined) next = Math.min(bounds.max, next);
  const places = Math.min(6, Math.max(decimals(value), decimals(delta)));
  const rounded = Number(next.toFixed(places));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

// Dragging a field's label: how far the value moves for a drag of `dx`
// CSS pixels, in whole steps (one step per 4 px).
export const SCRUB_PX_PER_STEP = 4;
export function scrubSteps(dx: number): number {
  return Math.trunc(dx / SCRUB_PX_PER_STEP);
}

// Names an expression reads (not function names, named-argument names or
// member names). null when the expression binds names of its own (let, a
// list comprehension, a function literal), since then a name may be local.
function readNames(value: Node): string[] | null {
  const out: string[] = [];
  let local = false;
  const walk = (n: Node) => {
    if (n.type === 'let_expression' || n.type === 'list_comprehension' || n.type === 'function_lit' || n.type === 'function_literal') local = true;
    if (n.type === 'identifier') {
      const p = n.parent;
      const isCallee = p?.type === 'call_expression' && p.childForFieldName('function')?.equals(n);
      const isArgName = p?.type === 'argument' && p.childForFieldName('name')?.equals(n);
      const isMember = p?.type === 'member_expression' && !p.namedChild(0)?.equals(n);
      if (!isCallee && !isArgName && !isMember) out.push(n.text);
    }
    for (const c of n.namedChildren) if (c) walk(c);
  };
  walk(value);
  return local ? null : out;
}

const BUILTIN_NAMES = new Set(['PI', 'undef', 'true', 'false']);

// Why `text` can't be written, or null when it can. `known` is every name
// the field's scope can see; pass null where that isn't known (inside a
// module or loop), and only the syntax is checked.
export function valueProblem(text: string, known: ReadonlySet<string> | null): string | null {
  if (text.trim() === '') return 'Type a number, a variable or an expression';
  if (NUMBER.test(text)) return null;
  const tree = parseScadSync(`__m19_value = ${text};`);
  if (!tree) return null;
  try {
    const root = tree.rootNode;
    const stmt = root.namedChildren[0];
    if (root.hasError || root.namedChildCount !== 1 || !stmt) return 'Not a valid expression';
    const assignment = stmt.type === 'statement' ? stmt.namedChild(0) : stmt;
    const value = assignment?.childForFieldName('value');
    if (!value || assignment?.type !== 'assignment_statement') return 'Not a valid expression';
    if (!known) return null;
    const names = readNames(value);
    if (!names) return null;
    const unknown = names.find((n) => !known.has(n) && !BUILTIN_NAMES.has(n));
    return unknown ? `Unknown name ${unknown}` : null;
  } finally {
    tree.delete();
  }
}

// Variable names that complete what is being typed (the last word of it).
export function nameSuggestions(text: string, names: readonly string[], limit = 8): { prefix: string; matches: string[] } | null {
  const m = /([A-Za-z_][A-Za-z0-9_]*)$/.exec(text);
  if (!m) return null;
  // Not the tail of a number like 1e5.
  const before = text.slice(0, m.index);
  if (/[\d.]$/.test(before)) return null;
  const prefix = m[1].toLowerCase();
  const matches = names.filter((n) => n.toLowerCase().startsWith(prefix) && n !== m[1]).slice(0, limit);
  return matches.length > 0 ? { prefix: m[1], matches } : null;
}

export function applySuggestion(text: string, prefix: string, name: string): string {
  return text.slice(0, text.length - prefix.length) + name;
}
