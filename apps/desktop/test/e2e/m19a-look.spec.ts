// M19a new look and controls (PLAN.md "Design language and base UI (M19)"):
// every theme renders the whole app in its own colors, the control gallery
// shows every control, and scrubbing a value by its label is one undo step.
import { mkdirSync } from 'node:fs';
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

const SAMPLE = 'width = 40;\ngap = 20;\n\ndifference() {\n    cube([width, 30, 10]);\n    translate([gap, 15, -1])\n        cylinder(h = 12, r = 6, $fn = 48);\n}\n';

// What the app's main surfaces are painted with right now.
async function paint(scad: ScadApp) {
  return scad.page.evaluate(() => {
    const css = (sel: string, prop: string) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).getPropertyValue(prop) : null;
    };
    const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return {
      theme: document.documentElement.dataset.theme,
      body: css('body', 'background-color'),
      topbar: css('.app-topbar', 'background-color'),
      editor: css('.monaco-editor .monaco-editor-background', 'background-color'),
      tokens: { app: token('--bg-app'), panel: token('--bg-panel'), editor: token('--bg-editor') },
    };
  });
}

// '#1f2024' as the 'rgb(31, 32, 36)' getComputedStyle reports.
function rgb(hex: string): string {
  const h = hex.replace('#', '');
  return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`;
}

test.describe('M19a new look', () => {
  test('Graphite is the default, and each theme paints the app, the editor and the dialogs', async ({ scad }) => {
    await scad.load(SAMPLE);
    await scad.clickEditorLine(5);
    await expect(scad.propertiesWindow()).toBeVisible();
    let p = await paint(scad);
    expect(p.theme).toBe('graphite');
    expect(p.body).toBe(rgb(p.tokens.app));
    expect(p.editor).toBe(rgb(p.tokens.editor));
    await scad.resetView();
    await shot(scad, 'theme-graphite');

    const seen = new Set<string>([p.tokens.app]);
    for (const [label, name] of [
      ['Paper', 'paper'],
      ['Blueprint', 'blueprint'],
    ] as const) {
      await scad.button('Settings').click();
      const dialog = scad.page.getByRole('dialog', { name: 'Settings' });
      await scad.chooseOption(dialog.getByLabel('Theme', { exact: true }), label);
      await expect.poll(async () => (await paint(scad)).theme).toBe(name);
      if (name === 'paper') await shot(scad, 'settings-paper');
      await dialog.getByRole('button', { name: 'Close settings' }).click();
      p = await paint(scad);
      // A different background, and the editor and the top bar follow it.
      expect(seen.has(p.tokens.app)).toBe(false);
      seen.add(p.tokens.app);
      expect(p.body).toBe(rgb(p.tokens.app));
      expect(p.topbar).toBe(rgb(p.tokens.panel));
      expect(p.editor).toBe(rgb(p.tokens.editor));
      await shot(scad, `theme-${name}`);
    }
    // The choice is kept for the next start.
    const saved = await scad.page.evaluate(() => (window as unknown as { scadstudio: { getSettings(): Promise<{ theme: string }> } }).scadstudio.getSettings());
    expect(saved.theme).toBe('blueprint');
    expect(scad.pageErrors).toEqual([]);
  });

  test('scrubbing a value by its label edits the code live, and is one undo step', async ({ scad }) => {
    await scad.load('cylinder(h = 20, r = 5);\n');
    await scad.clickEditorLine(1);
    const h = scad.page.getByLabel('Parameter h', { exact: true });
    await expect(h).toHaveValue('20');
    const label = scad.page.locator('.ui-value', { has: h }).locator('.ui-value__label');
    const box = (await label.boundingBox())!;
    // Whole pixels, so the step count can't round either way.
    const x0 = Math.round(box.x + 4);
    const y = Math.round(box.y + box.height / 2);
    await scad.rendersAfter(async () => {
      await scad.page.mouse.move(x0, y);
      await scad.page.mouse.down();
      // 4 px a step: 42 px right is +10, in small moves like a real drag.
      for (let dx = 4; dx <= 40; dx += 4) await scad.page.mouse.move(x0 + dx, y);
      await scad.page.mouse.move(x0 + 42, y);
      await scad.page.mouse.up();
    });
    await expect.poll(() => scad.source()).toBe('cylinder(h = 30, r = 5);\n');
    await expect(h).toHaveValue('30');
    // One Ctrl+Z in the editor takes the whole drag back.
    await scad.page.locator('.monaco-editor .view-lines').click();
    await scad.rendersAfter(() => scad.page.keyboard.press('Control+Z'));
    expect(await scad.source()).toBe('cylinder(h = 20, r = 5);\n');
  });

  test('arrow keys step a focused value; text that is not an expression is refused', async ({ scad }) => {
    await scad.load('cylinder(h = 20, r = 5);\n');
    await scad.clickEditorLine(1);
    const r = scad.page.getByLabel('Parameter r', { exact: true });
    await r.focus();
    await scad.rendersAfter(async () => {
      await scad.page.keyboard.press('ArrowUp');
      await scad.page.keyboard.press('Shift+ArrowUp');
    });
    await expect.poll(() => scad.source()).toBe('cylinder(h = 20, r = 16);\n');
    await r.fill('16 +');
    await r.press('Enter');
    await expect(scad.page.locator('.ui-field[data-invalid]')).toBeVisible();
    expect(await scad.source()).toBe('cylinder(h = 20, r = 16);\n');
    await r.press('Escape');
    await expect(r).toHaveValue('16');
    // Esc also clears the error (it used to come back as the field lost focus).
    await expect(scad.page.locator('.ui-field[data-invalid]')).toHaveCount(0);
    await expect(scad.page.getByText(/No variable named|not an expression/i)).toHaveCount(0);
  });

  // Drag a ValueField's label by dx whole pixels.
  async function scrubLabel(scad: ScadApp, field: ReturnType<ScadApp['page']['getByLabel']>, dx: number) {
    const label = field.locator('xpath=ancestor::span[contains(concat(" ", @class, " "), " ui-value ")][1]').locator('.ui-value__label');
    const box = (await label.boundingBox())!;
    const x0 = Math.round(box.x + Math.min(box.width - 2, 40));
    const y = Math.round(box.y + box.height / 2);
    await scad.page.mouse.move(x0, y);
    await scad.page.mouse.down();
    const dir = Math.sign(dx);
    for (let d = 4; d <= Math.abs(dx); d += 4) await scad.page.mouse.move(x0 + dir * d, y);
    await scad.page.mouse.move(x0 + dx + dir * 2, y);
    await scad.page.mouse.up();
  }

  test('scrubbing stops at 0 for a size, but not for a position', async ({ scad }) => {
    await scad.load('translate([0, 0, 0]) cylinder(h = 2, r = 5);\n');
    await scad.clickEditorLine(1);
    const h = scad.page.getByLabel('Parameter h', { exact: true });
    await scad.rendersAfter(() => scrubLabel(scad, h, -40));
    await expect.poll(() => scad.source()).toBe('translate([0, 0, 0]) cylinder(h = 0, r = 5);\n');
    // Arrow keys stop there too.
    await h.focus();
    await scad.page.keyboard.press('ArrowDown');
    await scad.page.keyboard.press('Enter');
    expect(await scad.source()).toBe('translate([0, 0, 0]) cylinder(h = 0, r = 5);\n');
  });

  test('a variable scrubs by dragging its name in the Variables panel; a click renames it', async ({ scad }) => {
    await scad.load('wall = 2;\ncube([10, 10, wall]);\n');
    const vars = scad.page.getByRole('complementary', { name: 'Variables' });
    const field = vars.getByLabel('Variable wall', { exact: true });
    await scad.rendersAfter(() => scrubLabel(scad, field, 20));
    await expect.poll(() => scad.source()).toBe('wall = 7;\ncube([10, 10, wall]);\n');
    await vars.getByRole('button', { name: 'wall', exact: true }).click();
    await expect(vars.getByLabel('New name for wall')).toBeVisible();
    await vars.getByLabel('New name for wall').press('Escape');
  });

  test('the control gallery shows every control in all three themes', async ({ scad }) => {
    await scad.page.evaluate(() => {
      location.search = '?gallery';
    });
    await expect(scad.page.getByTestId('gallery-graphite')).toBeVisible({ timeout: 30_000 });
    for (const t of ['graphite', 'paper', 'blueprint']) {
      const sheet = scad.page.getByTestId(`gallery-${t}`);
      await expect(sheet).toBeVisible();
      await expect(sheet.getByTestId(`gallery-invalid-${t}`).locator('.ui-field')).toHaveAttribute('data-invalid', 'true');
      await expect(sheet.getByRole('group', { name: 'Boolean operation' })).toBeVisible();
    }
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      await scad.page.screenshot({ path: join(SHOTS, 'gallery.png'), fullPage: true });
    }
  });
});
