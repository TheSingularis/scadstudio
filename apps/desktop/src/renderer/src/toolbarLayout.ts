// M19b: the rules behind the labeled toolbar (PLAN.md "Menus and the
// toolbar"), kept free of React so they can be unit tested.
//
// 1. Which tools the third group shows follows the selection, like Onshape:
//    a 2D part (sketch, square, circle, text) gets the 2D profile tools, a
//    3D part the 3D part tools, nothing selected gets neither. A part is 2D
//    when it only rendered through the 2D retry (NodeMesh.flat), the same
//    test M10b's Extrude rule uses.
// 2. When the window is too narrow for every labeled tool, the least-used
//    tools of a group fold into a "More" menu at that group's end, rather
//    than dropping the labels.

export type SelectionKind = 'none' | '2d' | '3d';

export function selectionKind(primaryIndex: number | null, meshes: readonly { index: number; flat?: boolean }[]): SelectionKind {
  if (primaryIndex === null) return 'none';
  const mesh = meshes.find((m) => m.index === primaryIndex);
  // Not rendered (yet, or it failed): nothing is known about it.
  if (!mesh) return 'none';
  return mesh.flat ? '2d' : '3d';
}

export type ContextToolId = 'extrude' | 'revolve' | 'offset' | 'editSketch' | 'boolean' | 'pattern' | 'distance' | 'align';

export interface ContextToolFlags {
  // The working level can be edited at all (not a library, not baked).
  editable: boolean;
  // Transforms can be written at this level (Distance/Align/Pattern).
  transformEditable: boolean;
  // The selected part is a sketch the app can reopen (Edit Sketch).
  sketchProfile: boolean;
  // ... and is not extruded or offset yet (Offset).
  offsetAllowed: boolean;
}

// The contextual group, in toolbar order. Tools that don't fit the
// selection are left out (hidden, not greyed), so the bar stays short; the
// menus always list every tool.
export function contextTools(kind: SelectionKind, flags: ContextToolFlags): ContextToolId[] {
  if (!flags.editable || kind === 'none') return [];
  if (kind === '2d') {
    const tools: ContextToolId[] = ['extrude', 'revolve'];
    if (flags.offsetAllowed) tools.push('offset');
    if (flags.sketchProfile) tools.push('editSketch');
    return tools;
  }
  const tools: ContextToolId[] = ['boolean'];
  if (flags.transformEditable) tools.push('pattern');
  // An extruded sketch is 3D, and its sketch can still be reopened.
  if (flags.sketchProfile) tools.push('editSketch');
  // Last, so the Experimental badge after them sits next to them.
  if (flags.transformEditable) tools.push('distance', 'align');
  return tools;
}

export interface FitItem {
  id: string;
  group: string;
  // Width in px, including its share of the gap.
  width: number;
  // Higher stays longer. Infinity never folds.
  priority: number;
}

export interface FitOptions {
  available: number;
  // Width of a group's "More" button, added once the group folds anything.
  moreWidth: number;
  // Space taken by things that never fold (dividers, padding, other controls).
  fixed?: number;
}

// The ids that fold into their group's "More" menu so the rest fits in
// `available` px. Folds the lowest priority first (the later item first on
// a tie, so a group folds from its end); stops as soon as it fits, or when
// only unfoldable items are left.
export function fitToolbar(items: readonly FitItem[], { available, moreWidth, fixed = 0 }: FitOptions): Set<string> {
  const folded = new Set<string>();
  const foldedGroups = new Set<string>();
  let total = fixed + items.reduce((sum, item) => sum + item.width, 0);
  if (total <= available) return folded;
  const order = items
    .map((item, position) => ({ item, position }))
    .filter(({ item }) => Number.isFinite(item.priority))
    .sort((a, b) => a.item.priority - b.item.priority || b.position - a.position);
  for (const { item } of order) {
    if (total <= available) break;
    folded.add(item.id);
    total -= item.width;
    if (!foldedGroups.has(item.group)) {
      foldedGroups.add(item.group);
      total += moreWidth;
    }
  }
  return folded;
}

// Recently opened files, newest first, kept in localStorage (a per-machine
// convenience; losing it loses nothing).
export const RECENT_FILES_MAX = 8;

export function pushRecent(list: readonly string[], path: string, max = RECENT_FILES_MAX): string[] {
  return [path, ...list.filter((p) => p !== path)].slice(0, max);
}

export function parseRecent(text: string | null): string[] {
  if (!text) return [];
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string').slice(0, RECENT_FILES_MAX) : [];
  } catch {
    return [];
  }
}

// The text a statement's deletion removes: the statement plus, when it is
// alone on its lines, the whole lines (indent and line break), so deleting
// a part leaves no blank line behind.
export function statementDeletionRange(source: string, start: number, end: number): { start: number; end: number } {
  let s = start;
  while (s > 0 && (source[s - 1] === ' ' || source[s - 1] === '\t')) s--;
  let e = end;
  while (e < source.length && (source[e] === ' ' || source[e] === '\t')) e++;
  const ownLine = (s === 0 || source[s - 1] === '\n') && (e === source.length || source[e] === '\n' || source[e] === '\r');
  if (!ownLine) return { start, end };
  if (source[e] === '\r') e++;
  if (source[e] === '\n') e++;
  return { start: s, end: e };
}

// Deletes the given statements (any order, not overlapping) from `source`.
export function deleteStatements(source: string, ranges: readonly { start: number; end: number }[]): string {
  const sorted = ranges.map((r) => statementDeletionRange(source, r.start, r.end)).sort((a, b) => b.start - a.start);
  let out = source;
  for (const r of sorted) out = out.slice(0, r.start) + out.slice(r.end);
  return out;
}
