// M19b menus and the labeled toolbar (PLAN.md "Menus and the toolbar"):
// the in-window menu bar (mouse and keyboard), File > New / Open Recent,
// the toolbar's 2D/3D group following the selection, tools folding into
// "More" in a narrow window, right-click on a part, Delete and Undo, and
// the Help dialogs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type ScadApp } from './fixtures';

// Screenshots for the PR / Jordan, when asked for (SCADSTUDIO_SHOTS=dir).
const SHOTS = process.env['SCADSTUDIO_SHOTS'];
async function shot(scad: ScadApp, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await scad.page.waitForTimeout(400);
  await scad.page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

const PARTS = 'cube([10, 10, 10]);\ntranslate([20, 0, 0]) sphere(r=6, $fn=32);\ntranslate([0, 25, 0]) square([8, 4]);\n';

// Answer the main process's "unsaved changes" question with a button.
async function answerUnsaved(scad: ScadApp, button: 'Save' | "Don't Save" | 'Cancel') {
  const response = ['Save', "Don't Save", 'Cancel'].indexOf(button);
  await scad.app.evaluate(({ dialog }, r) => {
    dialog.showMessageBox = (async () => ({ response: r, checkboxChecked: false })) as typeof dialog.showMessageBox;
  }, response);
}

function group(scad: ScadApp, name: string) {
  return scad.toolbar().getByRole('group', { name, exact: true });
}

test.describe('M19b menus and labeled toolbar', () => {
  test('the menu bar replaces the default menu, and its rows run commands', async ({ scad }) => {
    await scad.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1280, 800));
    // Electron's own menu is gone (it had none of the app's commands).
    expect(await scad.app.evaluate(({ Menu }) => Menu.getApplicationMenu())).toBeNull();
    const bar = scad.page.getByRole('menubar');
    for (const name of ['File', 'Edit', 'View', 'Insert', 'Sketch', 'Render', 'Help']) {
      await expect(bar.getByRole('menuitem', { name, exact: true })).toBeVisible();
    }
    await scad.load(PARTS);
    const file = await scad.menuItem('File', 'Open…');
    await expect(scad.menuRow('Save')).toBeVisible();
    await expect(file).toBeVisible();
    await shot(scad, '2-file-menu');
    await scad.page.keyboard.press('Escape');

    // View > Shading > Wireframe, as a radio row.
    await scad.menu('View', 'Wireframe');
    await expect(scad.page.getByLabel('Shading mode')).toHaveAttribute('data-value', 'wireframe');
    await scad.menu('View', 'Shaded');
    // Insert > Cube appends and selects a cube.
    const before = await scad.source();
    await scad.rendersAfter(() => scad.menu('Insert', 'Cube'));
    const after = await scad.source();
    expect(after.startsWith(before.trimEnd())).toBe(true);
    expect(after).toMatch(/\ncube\(\[10, 10, 10\]\);\n$/);
    await expect(group(scad, '3D part')).toBeVisible();
    // View > Theme > Paper.
    await scad.menu('View', 'Theme', 'Paper');
    await expect.poll(() => scad.page.evaluate(() => document.documentElement.dataset.theme)).toBe('paper');
    await shot(scad, '3-paper-insert-menu');
    await scad.menu('View', 'Theme', 'Graphite');
  });

  test('menus work from the keyboard: Alt+letter, F10 and the arrow keys', async ({ scad }) => {
    await scad.load(PARTS);
    await scad.page.locator('.monaco-editor .view-lines').click();
    // Alt+H opens Help; the arrow keys reach a row; Enter runs it.
    // Alt+H opens Help with its first row highlighted; Enter runs it.
    await scad.page.keyboard.press('Alt+h');
    await expect(scad.page.getByRole('menu', { name: 'Help' })).toBeVisible();
    await scad.page.keyboard.press('Enter');
    await expect(scad.page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await expect(scad.page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toContainText('Find in the code');
    await shot(scad, '9-keyboard-shortcuts');
    await scad.page.keyboard.press('Escape');
    await expect(scad.page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
    // F10 moves to the menu bar; ArrowRight walks it; ArrowDown opens.
    await scad.page.keyboard.press('F10');
    await expect(scad.page.getByRole('menubar').getByRole('menuitem', { name: 'File', exact: true })).toBeFocused();
    await scad.page.keyboard.press('ArrowRight');
    await scad.page.keyboard.press('ArrowRight');
    await expect(scad.page.getByRole('menubar').getByRole('menuitem', { name: 'View', exact: true })).toBeFocused();
    await scad.page.keyboard.press('ArrowDown');
    await expect(scad.page.getByRole('menu', { name: 'View' })).toBeVisible();
    await scad.page.keyboard.press('Escape');
    await expect(scad.page.getByRole('menu', { name: 'View' })).toBeHidden();
  });

  test('File > New, Open Recent and Reload from Disk', async ({ scad, tmpDir }) => {
    const a = join(tmpDir, 'first.scad');
    writeFileSync(a, 'cube(4);\n');
    await scad.stubDialogs({ open: a });
    await scad.rendersAfter(() => scad.openFile());
    await expect(scad.page.getByTestId('file-name')).toHaveText('first.scad');
    // Ctrl+N: an empty, untitled document (nothing unsaved, so no question).
    await scad.page.locator('.monaco-editor .view-lines').click();
    await scad.page.keyboard.press('Control+n');
    await expect(scad.page.getByTestId('file-name')).toHaveText('Untitled');
    expect(await scad.source()).toBe('');
    // Open Recent lists the file; choosing it opens it again.
    await scad.rendersAfter(() => scad.menu('File', 'Open Recent', 'first.scad'));
    await expect(scad.page.getByTestId('file-name')).toHaveText('first.scad');
    expect(await scad.source()).toBe('cube(4);\n');
    // Changed on disk: Reload from Disk reads it again.
    writeFileSync(a, 'sphere(3);\n');
    await scad.rendersAfter(() => scad.menu('File', 'Reload from Disk'));
    expect(await scad.source()).toBe('sphere(3);\n');
    // New over unsaved changes asks first; Cancel keeps them.
    await scad.typeAtEnd('cube(1);\n');
    await answerUnsaved(scad, 'Cancel');
    await scad.menu('File', 'New');
    await scad.page.waitForTimeout(500);
    expect(await scad.source()).toBe('sphere(3);\ncube(1);\n');
  });

  test('the toolbar follows the selection: 2D profile tools, 3D part tools, or neither', async ({ scad }) => {
    await scad.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1280, 800));
    await scad.load(PARTS);
    await expect(group(scad, 'Insert')).toBeVisible();
    await expect(group(scad, 'Sketch')).toBeVisible();
    await expect(group(scad, '2D profile')).toHaveCount(0);
    await expect(group(scad, '3D part')).toHaveCount(0);
    await shot(scad, '4-toolbar-nothing-selected');

    await scad.clickEditorLine(1); // the cube
    const three = group(scad, '3D part');
    for (const name of ['Boolean', 'Pattern', 'Distance', 'Align']) await expect(three.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(scad.page.getByTestId('constrain-experimental')).toBeVisible();
    await expect(scad.toolbar().getByRole('button', { name: 'Extrude', exact: true })).toHaveCount(0);
    await shot(scad, '5-toolbar-3d-part');

    await scad.clickEditorLine(3); // the square
    const two = group(scad, '2D profile');
    for (const name of ['Extrude', 'Revolve']) await expect(two.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(scad.toolbar().getByRole('button', { name: 'Boolean', exact: true })).toHaveCount(0);
    await shot(scad, '6-toolbar-2d-profile');

    // Revolve opens the Extrude window on Rotate.
    await two.getByRole('button', { name: 'Revolve', exact: true }).click();
    await expect(scad.toolWindow().getByRole('group', { name: 'Extrude kind' }).getByRole('button', { name: 'Rotate', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await scad.page.keyboard.press('Escape');
  });

  test('a narrow window folds the least-used tools into a More menu', async ({ scad }) => {
    await scad.load(PARTS);
    await scad.clickEditorLine(1);
    await scad.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(760, 700));
    await scad.page.waitForTimeout(400);
    // Still one row, and every control stays inside the window.
    const boxes = await scad.page.evaluate(() =>
      [...document.querySelectorAll('[role="toolbar"][aria-label="Tools"] button')].map((b) => {
        const r = b.getBoundingClientRect();
        return { right: r.right, mid: r.top + r.height / 2 };
      }),
    );
    expect(Math.max(...boxes.map((b) => b.right))).toBeLessThanOrEqual(760);
    expect(Math.max(...boxes.map((b) => b.mid)) - Math.min(...boxes.map((b) => b.mid))).toBeLessThan(8);
    const more = scad.toolbar().getByRole('button', { name: /^More .* tools$/ });
    expect(await more.count()).toBeGreaterThan(0);
    // Text is the least used insert tool: it folds before Cube.
    await expect(group(scad, 'Insert').getByRole('button', { name: 'Cube', exact: true })).toBeVisible();
    await expect(group(scad, 'Insert').getByRole('button', { name: 'Text', exact: true })).toHaveCount(0);
    await group(scad, 'Insert').getByRole('button', { name: 'More Insert tools' }).click();
    await shot(scad, '7-narrow-more-menu');
    const before = await scad.source();
    await scad.rendersAfter(() => scad.menuRow('Text').click());
    const after = await scad.source();
    expect(after.startsWith(before.trimEnd())).toBe(true);
    expect(after).toContain('text(');
  });

  test('right-click on a part: its menu, Delete, and Undo brings it back', async ({ scad }) => {
    await scad.load('cube(20, center=true);\ntranslate([14, 0, 0]) sphere(r=2, $fn=24);\n');
    await scad.page.mouse.move(0, 0);
    const c = await scad.viewportCenter();
    // A right-drag still pans (no menu).
    await scad.page.mouse.move(c.x + 60, c.y + 60);
    await scad.page.mouse.down({ button: 'right' });
    await scad.page.mouse.move(c.x + 90, c.y + 80, { steps: 5 });
    await scad.page.mouse.up({ button: 'right' });
    await expect(scad.page.getByTestId('context-menu')).toHaveCount(0);
    await scad.resetView();
    // A right-click on the cube selects it and opens its menu there.
    await scad.page.mouse.click(c.x, c.y, { button: 'right' });
    const menu = scad.page.getByTestId('context-menu');
    await expect(menu).toBeVisible();
    expect(await scad.selectedCall()).toBe('cube');
    for (const name of ['Focus', 'Boolean…', 'Delete']) await expect(scad.menuRow(name)).toBeVisible();
    await expect(scad.menuRow('Highlight #')).toBeVisible();
    await shot(scad, '8-right-click-menu');
    await scad.rendersAfter(() => scad.menuRow('Delete').click());
    expect(await scad.source()).toBe('translate([14, 0, 0]) sphere(r=2, $fn=24);\n');
    // Undo (Ctrl+Z from the 3D view) brings it back.
    await scad.page.mouse.move(c.x - 200, c.y + 200);
    await scad.rendersAfter(() => scad.page.keyboard.press('Control+z'));
    expect(await scad.source()).toBe('cube(20, center=true);\ntranslate([14, 0, 0]) sphere(r=2, $fn=24);\n');
    // Del with the sphere selected deletes it (once the keys are not the
    // code editor's: a click in the 3D view leaves focus there).
    await scad.clickEditorLine(2);
    await scad.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await scad.rendersAfter(() => scad.page.keyboard.press('Delete'));
    expect(await scad.source()).toBe('cube(20, center=true);\n');
  });

  test('Help > About names the version', async ({ scad }) => {
    await scad.menu('Help', 'About ScadStudio');
    const about = scad.page.getByRole('dialog', { name: 'About ScadStudio' });
    await expect(about).toBeVisible();
    const version = await scad.app.evaluate(({ app }) => app.getVersion());
    await expect(scad.page.getByTestId('about-version')).toHaveText(`beta-v${version}`);
    await shot(scad, '10-about');
    await about.getByRole('button', { name: 'Close about scadstudio' }).click();
    await expect(about).toBeHidden();
  });

  test('screenshots of each theme with the new top bar and toolbar', async ({ scad }) => {
    test.skip(!SHOTS, 'only when screenshots are asked for');
    await scad.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1280, 800));
    await scad.load(PARTS);
    await scad.clickEditorLine(1);
    await shot(scad, '1-graphite-3d-selected');
    for (const theme of ['Paper', 'Blueprint', 'Graphite']) {
      await scad.page.getByRole('button', { name: 'Theme' }).click();
      await scad.menuRow(theme).click();
      await scad.page.waitForTimeout(300);
      if (theme !== 'Graphite') await shot(scad, `1-${theme.toLowerCase()}-3d-selected`);
    }
    await scad.sketchOn('XY');
    await shot(scad, '11-sketch-toolbar');
  });
});
