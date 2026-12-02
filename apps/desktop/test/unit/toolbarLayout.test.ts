import { describe, expect, it } from 'vitest';
import { contextTools, deleteStatements, fitToolbar, parseRecent, pushRecent, selectionKind, statementDeletionRange, type ContextToolFlags } from '../../src/renderer/src/toolbarLayout';
import { tidyEntries, type MenuEntry } from '../../src/renderer/src/components/ui/Menu';

// M19b (PLAN.md "Menus and the toolbar"): the 2D/3D toolbar rule, folding
// tools into "More" when the window is narrow, the recent-files list and
// deleting a part's statement.

const ALL: ContextToolFlags = { editable: true, transformEditable: true, sketchProfile: false, offsetAllowed: false };
const meshes = [
  { index: 0, flat: false },
  { index: 1, flat: true },
  { index: 2 },
];

describe('selectionKind', () => {
  it('is none with nothing selected or an unrendered part', () => {
    expect(selectionKind(null, meshes)).toBe('none');
    expect(selectionKind(7, meshes)).toBe('none');
  });
  it('is 2d for a part that rendered through the 2D retry, else 3d', () => {
    expect(selectionKind(1, meshes)).toBe('2d');
    expect(selectionKind(0, meshes)).toBe('3d');
    expect(selectionKind(2, meshes)).toBe('3d');
  });
});

describe('contextTools', () => {
  it('shows nothing for no selection, or when the level is read-only', () => {
    expect(contextTools('none', ALL)).toEqual([]);
    expect(contextTools('3d', { ...ALL, editable: false })).toEqual([]);
  });
  it('2D: Extrude and Revolve, plus Offset and Edit Sketch for a sketch', () => {
    expect(contextTools('2d', ALL)).toEqual(['extrude', 'revolve']);
    expect(contextTools('2d', { ...ALL, sketchProfile: true, offsetAllowed: true })).toEqual(['extrude', 'revolve', 'offset', 'editSketch']);
  });
  it('3D: Boolean, Pattern, Distance, Align; Edit Sketch for an extruded sketch', () => {
    expect(contextTools('3d', ALL)).toEqual(['boolean', 'pattern', 'distance', 'align']);
    expect(contextTools('3d', { ...ALL, sketchProfile: true })).toEqual(['boolean', 'pattern', 'editSketch', 'distance', 'align']);
  });
  it('3D without transform edits (a baked frame): Boolean only', () => {
    expect(contextTools('3d', { ...ALL, transformEditable: false })).toEqual(['boolean']);
  });
});

describe('fitToolbar', () => {
  const items = [
    { id: 'a1', group: 'a', width: 50, priority: 8 },
    { id: 'a2', group: 'a', width: 50, priority: 4 },
    { id: 'a3', group: 'a', width: 50, priority: 4 },
    { id: 'b1', group: 'b', width: 50, priority: 9 },
    { id: 'b2', group: 'b', width: 50, priority: Number.POSITIVE_INFINITY },
  ];
  it('folds nothing when everything fits', () => {
    expect([...fitToolbar(items, { available: 250, moreWidth: 30 })]).toEqual([]);
  });
  it('folds the lowest priority first, the later one on a tie, and pays for the More button', () => {
    // 250 needed, 230 available: folding a3 saves 50 but adds 30 (More): 230.
    expect([...fitToolbar(items, { available: 230, moreWidth: 30 })]).toEqual(['a3']);
    // 200: a3 then a2 (same group, More paid once): 250 - 100 + 30 = 180.
    expect([...fitToolbar(items, { available: 200, moreWidth: 30 })]).toEqual(['a3', 'a2']);
  });
  it('counts fixed space and never folds an Infinity item', () => {
    const folded = fitToolbar(items, { available: 60, moreWidth: 30, fixed: 10 });
    expect(folded.has('b2')).toBe(false);
    expect(folded.size).toBe(4);
  });
});

describe('recent files', () => {
  it('puts the newest first, without duplicates, at most 8', () => {
    let list: string[] = [];
    for (let i = 0; i < 10; i++) list = pushRecent(list, `/f${i}.scad`);
    expect(list).toHaveLength(8);
    expect(list[0]).toBe('/f9.scad');
    expect(pushRecent(list, '/f5.scad').slice(0, 2)).toEqual(['/f5.scad', '/f9.scad']);
  });
  it('reads back only a list of strings', () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["/a.scad", 3, "/b.scad"]')).toEqual(['/a.scad', '/b.scad']);
  });
});

describe('deleting statements', () => {
  const src = 'a = 1;\ncube(2);\n    translate([1,0,0]) sphere(3);\ncylinder(h=1); cube(1);\n';
  it('takes a statement alone on its lines with its indent and line break', () => {
    const start = src.indexOf('translate');
    const end = src.indexOf('sphere(3);') + 'sphere(3);'.length;
    const r = statementDeletionRange(src, start, end);
    expect(src.slice(0, r.start) + src.slice(r.end)).toBe('a = 1;\ncube(2);\ncylinder(h=1); cube(1);\n');
  });
  it('takes only the statement when it shares its line', () => {
    const start = src.indexOf('cube(1);');
    expect(deleteStatements(src, [{ start, end: start + 'cube(1);'.length }])).toBe('a = 1;\ncube(2);\n    translate([1,0,0]) sphere(3);\ncylinder(h=1); \n');
  });
  it('deletes several at once, in any order', () => {
    const c = src.indexOf('cube(2);');
    const y = src.indexOf('cylinder');
    const out = deleteStatements(src, [
      { start: y, end: y + 'cylinder(h=1);'.length },
      { start: c, end: c + 'cube(2);'.length },
    ]);
    expect(out).toBe('a = 1;\n    translate([1,0,0]) sphere(3);\n cube(1);\n');
  });
});

describe('tidyEntries', () => {
  it('drops empty slots and separators at the ends or doubled', () => {
    const item = (label: string): MenuEntry => ({ label, onSelect: () => {} });
    const out = tidyEntries([{ kind: 'separator' }, item('A'), null, { kind: 'separator' }, false, { kind: 'separator' }, item('B'), { kind: 'separator' }]);
    expect(out.map((e) => (e.kind === 'separator' ? '-' : 'label' in e ? e.label : '?'))).toEqual(['A', '-', 'B']);
  });
});
