// M19b: the app's keyboard shortcuts, in one place. The menus show these
// as hints and Help > Keyboard shortcuts lists them; App.tsx's key handler
// (and the older handlers for F6, F, Ctrl+S and Esc) carry them out.

export const SHORTCUTS = {
  newFile: 'Ctrl+N',
  open: 'Ctrl+O',
  save: 'Ctrl+S',
  saveAs: 'Ctrl+Shift+S',
  quit: 'Ctrl+Q',
  undo: 'Ctrl+Z',
  redo: 'Ctrl+Y',
  delete: 'Del',
  selectAll: 'Ctrl+A',
  find: 'Ctrl+F',
  focus: 'F',
  render: 'F6',
  settings: 'Ctrl+,',
  fullScreen: 'F11',
  devTools: 'Ctrl+Shift+I',
  menuBar: 'F10',
} as const;

export interface ShortcutRow {
  keys: string;
  what: string;
}

export const SHORTCUT_SECTIONS: { title: string; rows: ShortcutRow[] }[] = [
  {
    title: 'File',
    rows: [
      { keys: SHORTCUTS.newFile, what: 'New file' },
      { keys: SHORTCUTS.open, what: 'Open a .scad file' },
      { keys: SHORTCUTS.save, what: 'Save' },
      { keys: SHORTCUTS.saveAs, what: 'Save as' },
      { keys: SHORTCUTS.quit, what: 'Quit' },
    ],
  },
  {
    title: 'Edit',
    rows: [
      { keys: SHORTCUTS.undo, what: 'Undo (code and visual edits alike)' },
      { keys: `${SHORTCUTS.redo} or Ctrl+Shift+Z`, what: 'Redo' },
      { keys: SHORTCUTS.delete, what: 'Delete the selected parts (in the 3D view)' },
      { keys: SHORTCUTS.selectAll, what: 'Select every part at this level (in the 3D view)' },
      { keys: SHORTCUTS.find, what: 'Find in the code' },
      { keys: 'Esc', what: 'Close a tool window, leave a sketch, or step out one level' },
    ],
  },
  {
    title: 'View',
    rows: [
      { keys: SHORTCUTS.focus, what: 'Focus: frame the selected parts' },
      { keys: SHORTCUTS.render, what: 'Render everything at full detail' },
      { keys: SHORTCUTS.fullScreen, what: 'Full screen' },
      { keys: SHORTCUTS.settings, what: 'Settings' },
    ],
  },
  {
    title: 'Menus',
    rows: [
      { keys: 'Alt+F, Alt+E, Alt+V, Alt+I, Alt+S, Alt+R, Alt+H', what: 'Open the File, Edit, View, Insert, Sketch, Render or Help menu' },
      { keys: SHORTCUTS.menuBar, what: 'Move to the menu bar (then arrow keys, Enter)' },
      { keys: 'Right-click a part', what: 'Its menu: focus, open, modifiers, delete' },
    ],
  },
];

// The menu each Alt+letter opens.
export const MENU_ACCESS_KEYS: Record<string, string> = {
  f: 'File',
  e: 'Edit',
  v: 'View',
  i: 'Insert',
  s: 'Sketch',
  r: 'Render',
  h: 'Help',
};

// Whether a key event comes from somewhere that types text (the code
// editor, a field), where the app's single-key and editing shortcuts must
// not fire.
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el?.closest?.('.monaco-editor, input, textarea, select, [contenteditable="true"], [role="textbox"], [role="combobox"]');
}
