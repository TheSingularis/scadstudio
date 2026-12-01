A new look and new controls. Unsigned Linux AppImage and Windows portable exe attached.

What is new since beta-v0.1.9:

- **Three themes.** Graphite (dark, amber, the default), Paper (light) and Blueprint (blue), plus Match system, in Settings > Appearance. The switch is instant and covers the editor, the 3D view's background and grid, the nav cube and the file dialogs. Your choice is kept.
- **Designed controls everywhere.** Buttons, segmented choices, dropdowns with type-to-find (the font picker has a filter box), a color picker with named swatches, and themed tooltips replace the plain browser controls. Text is Inter, values and code are Fira Code, both bundled.
- **Value fields.** Every number field shows what it holds: a number, a variable as a chip with its value, or an expression as ƒ with its result. ↑/↓ steps by 1 (Shift 10, Alt 0.1); the wheel works only while the field has the cursor. Drag a field's label to scrub the value live; one Ctrl+Z undoes the whole drag. Sizes stop at 0. Text that isn't a valid expression, or names an unknown variable, is refused in red and never written. ƒx inside the field makes a variable, goes to one or detaches it.
- **Variables panel.** Each row is the name, its value field, a usage count and a ⋯ menu (Go to line, Used on lines, Rename, Delete). Drag a name to scrub its value; click it to rename. Click the count to see the lines that use it.
- **Tool windows and Properties.** Part slots show each part in its highlight color, the tool's numbers update the preview as you type, and Apply is the one highlighted button.
- **Settings** is a sectioned dialog: Appearance, Editor and Rendering.
