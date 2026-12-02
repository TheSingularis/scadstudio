// Playwright fixtures for driving the built Electron app headlessly.
//
// Every test gets a fresh app (`scad`), launched with software GL so it runs
// under Xvfb on CI. All interaction is real input through Chromium's input
// pipeline (page.mouse / page.keyboard / locator.click), and assertions read
// what a user would see: editor text, the status line, toolbar state.
//
// The only app hooks used are the two that already exist for manual
// verification: window.__testSetSource (App.tsx) to load a document without
// typing it, and window.__testEditor (Editor.tsx) to read the editor text.
import { _electron as electron, test as base, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './png';

export const DESKTOP_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
export const SPIKE_FIXTURES_DIR = resolve(DESKTOP_DIR, '../../spikes/fixtures');
export const FONT_FIXTURES_DIR = resolve(DESKTOP_DIR, 'test/fixtures/fonts');

const LAUNCH_ARGS = ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class ScadApp {
  readonly consoleLines: string[] = [];
  readonly pageErrors: string[] = [];

  constructor(
    readonly app: ElectronApplication,
    readonly page: Page,
  ) {
    page.on('console', (m) => this.consoleLines.push(`${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => this.pageErrors.push(String(e)));
  }

  button(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: typeof name === 'string' });
  }

  /** M19b: a menu row (menuitem, menuitemradio or menuitemcheckbox) by its name, in the open menus. */
  menuRow(name: string): Locator {
    const page = this.page;
    return page
      .getByRole('menuitem', { name, exact: true })
      .or(page.getByRole('menuitemradio', { name, exact: true }))
      .or(page.getByRole('menuitemcheckbox', { name, exact: true }))
      .last();
  }

  /**
   * M19b: open `menu` in the menu bar and walk `path` (submenus, then the
   * row), returning the last row without clicking it.
   */
  async menuItem(menu: string, ...path: string[]): Promise<Locator> {
    await this.page.getByRole('menubar').getByRole('menuitem', { name: menu, exact: true }).click();
    for (const name of path.slice(0, -1)) await this.menuRow(name).hover();
    const row = this.menuRow(path[path.length - 1]);
    await expect(row).toBeVisible();
    return row;
  }

  /** M19b: choose File > Open… (or any row) from the menu bar. */
  async menu(menu: string, ...path: string[]): Promise<void> {
    await (await this.menuItem(menu, ...path)).click();
  }

  /** M19b: File > Open… (stub the dialog first with stubDialogs). */
  async openFile(): Promise<void> {
    await this.menu('File', 'Open…');
  }

  /** M19b: the labeled toolbar. */
  toolbar(): Locator {
    return this.page.getByRole('toolbar', { name: 'Tools' });
  }

  /** M19b: start a sketch on a global plane from the toolbar's Sketch dropdown. */
  async sketchOn(plane: 'XY' | 'XZ' | 'YZ'): Promise<void> {
    await this.toolbar().getByRole('button', { name: 'Sketch', exact: true }).click();
    await this.menuRow(`${plane} plane`).click();
  }

  /**
   * M19b: start a tool window. From the toolbar when the selection shows it
   * there (the 2D/3D group), otherwise from its menu (Insert, or Edit for
   * Distance and Align).
   */
  async useTool(name: 'Extrude' | 'Revolve' | 'Boolean' | 'Pattern' | 'Distance' | 'Align'): Promise<void> {
    const button = this.toolbar().getByRole('button', { name, exact: true });
    if (await button.isVisible()) return button.click();
    await this.menu(name === 'Distance' || name === 'Align' ? 'Edit' : 'Insert', `${name}…`);
  }

  /** M19a: pick an option from a themed dropdown (Select / SearchSelect) by its label. */
  async chooseOption(trigger: Locator, option: string): Promise<void> {
    await trigger.click();
    const popup = this.page.getByRole('listbox').last();
    // A searchable one (the font picker): filter first, so long lists don't need scrolling.
    const filter = this.page.getByLabel(/^Filter /);
    if (await filter.count()) await filter.last().fill(option);
    await popup.getByRole('option', { name: option, exact: true }).click();
    await expect(popup).toBeHidden();
  }

  /** The status text at the right of the top bar ("Rendered", "Rendering...", ...). */
  async status(): Promise<string> {
    return this.page.evaluate(
      () => document.querySelector('[data-testid=render-status]')?.textContent ?? '',
    );
  }

  async source(): Promise<string> {
    return this.page.evaluate(() => (window as unknown as { __testEditor: { getValue(): string } }).__testEditor.getValue());
  }

  /**
   * Run `action`, then wait for the render it triggers to finish. Watches the
   * status line for "Rendering" so an earlier "Rendered" can't satisfy the wait.
   */
  async rendersAfter(action: () => Promise<unknown>, timeout = 60_000): Promise<string> {
    await this.page.evaluate(() => {
      const w = window as unknown as { __e2eSawRendering: boolean; __e2eObserver?: MutationObserver };
      w.__e2eSawRendering = false;
      w.__e2eObserver?.disconnect();
      const el = document.querySelector('[data-testid=render-status]');
      if (!el) return;
      w.__e2eObserver = new MutationObserver(() => {
        if (el.textContent?.includes('Rendering')) w.__e2eSawRendering = true;
      });
      w.__e2eObserver.observe(el, { childList: true, characterData: true, subtree: true });
    });
    await action();
    // Every document the tests load has nodes, so a render always passes
    // through "Rendering..."; the 3 s fallback only covers a missed frame.
    const started = Date.now();
    await this.page.waitForFunction(
      (t0) => (window as unknown as { __e2eSawRendering: boolean }).__e2eSawRendering || Date.now() - t0 > 3000,
      started,
      { timeout },
    );
    await expect.poll(() => this.status(), { timeout }).toMatch(/Rendered|Render failed/);
    return this.status();
  }

  /** Load a whole document (no typing), wait for it to render, and re-fit the camera. */
  async load(source: string, { fit = true } = {}): Promise<string> {
    const status = await this.rendersAfter(() =>
      this.page.evaluate((s) => (window as unknown as { __testSetSource(v: string): void }).__testSetSource(s), source),
    );
    if (fit) await this.resetView();
    return status;
  }

  async resetView(): Promise<void> {
    await this.button('Reset View').click();
    await this.page.waitForTimeout(1200); // camera fit animation
  }

  /** The 3D viewport's canvas (the largest canvas on the page). */
  async viewport(): Promise<Box> {
    const boxes = await this.page.locator('canvas').evaluateAll((cs) =>
      cs.map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    );
    return boxes.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  }

  async viewportCenter(): Promise<{ x: number; y: number }> {
    const v = await this.viewport();
    return { x: v.x + v.width / 2, y: v.y + v.height / 2 };
  }

  /** Click a point in the viewport, as an offset in px from its centre. */
  async clickViewport(dx = 0, dy = 0, modifiers: ('Shift' | 'Control' | 'Alt')[] = []): Promise<void> {
    const c = await this.viewportCenter();
    for (const m of modifiers) await this.page.keyboard.down(m);
    await this.page.mouse.click(c.x + dx, c.y + dy);
    for (const m of modifiers) await this.page.keyboard.up(m);
    await this.page.waitForTimeout(400);
  }

  /** A real press-move-release drag in viewport-centre-relative px. */
  async dragViewport(from: { dx: number; dy: number }, to: { dx: number; dy: number }, steps = 12): Promise<void> {
    const c = await this.viewportCenter();
    await this.page.mouse.move(c.x + from.dx, c.y + from.dy);
    await this.page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await this.page.mouse.move(c.x + from.dx + ((to.dx - from.dx) * i) / steps, c.y + from.dy + ((to.dy - from.dy) * i) / steps);
      await this.page.waitForTimeout(25);
    }
    await this.page.mouse.up();
  }

  /** Name of the selected node's call in the parameter panel, or null when nothing is selected. */
  async selectedCall(): Promise<string | null> {
    if (!(await this.button('Mirror X').isVisible())) return null;
    // M10b: the Properties window's title is the selected call's name.
    const title = (await this.propertiesWindow().getByTestId('window-title-bar').locator('strong').textContent()) ?? '';
    return /^[A-Za-z_$][\w$]*$/.test(title) ? title : '';
  }

  /** The toolbar's Position X/Y/Z fields for the selected node. */
  positionInputs() {
    return this.page.locator('input[aria-label^="Position "]');
  }

  /** Click on a line of the editor (1-based), which selects the node there. */
  async clickEditorLine(line: number): Promise<void> {
    await this.page.locator('.monaco-editor .view-line').nth(line - 1).click({ position: { x: 4, y: 5 } });
    await this.page.waitForTimeout(200);
  }

  /** M10b: the open tool window (Boolean, Extrude, Distance, Align, Pattern). */
  toolWindow() {
    return this.page.getByTestId('tool-window');
  }

  /** M10b: the selected part's Properties window. */
  propertiesWindow() {
    return this.page.getByTestId('properties-window');
  }

  /** M10b: open the Boolean window on `op` (the toolbar button opens on the last one used). */
  async startBoolean(op: 'Union' | 'Difference' | 'Intersection'): Promise<void> {
    await this.useTool('Boolean');
    await this.toolWindow().getByRole('group', { name: 'Boolean operation' }).getByRole('button', { name: op, exact: true }).click();
  }

  /** M10b: open the Extrude window on Linear or Rotate. */
  async startExtrude(kind: 'Linear' | 'Rotate' = 'Linear'): Promise<void> {
    await this.useTool(kind === 'Rotate' ? 'Revolve' : 'Extrude');
    await this.toolWindow().getByRole('group', { name: 'Extrude kind' }).getByRole('button', { name: kind, exact: true }).click();
  }

  /** M10b: Apply the open tool window and wait for the render it starts. */
  async applyTool(): Promise<string> {
    return this.rendersAfter(() => this.toolWindow().getByRole('button', { name: /^(Apply|Insert new)$/ }).click());
  }

  /** M10b: grid snap is off by default; sketch tests that expect whole-number points turn it on. */
  async setGridSnap(on: boolean): Promise<void> {
    const box = this.page.getByRole('checkbox', { name: 'Grid' });
    if ((await box.isChecked()) !== on) await box.click();
  }

  /** Put the caret at the very end of the editor and type with real key presses. */
  async typeAtEnd(text: string): Promise<void> {
    await this.page.locator('.monaco-editor .view-lines').click();
    await this.page.keyboard.press('Control+End');
    await this.page.keyboard.type(text, { delay: 5 });
  }

  /** M18: Settings > Rendering > Quick preview, through the real dialog. */
  async setQuickPreview(mode: 'auto' | 'always' | 'off'): Promise<void> {
    await this.button('Settings').click();
    await this.chooseOption(this.page.getByLabel('Quick preview'), { auto: 'Auto: only slow parts (2 s or more)', always: 'Always', off: 'Off: always full detail' }[mode]);
    await this.button('Close settings').click();
  }

  /** M18: the viewport's Preview / Full badge ('preview', 'full', or null when hidden). */
  async renderDetail(): Promise<string | null> {
    const badge = this.page.getByTestId('render-detail');
    return (await badge.count()) === 0 ? null : badge.getAttribute('data-detail');
  }

  /** Make Electron's native open/save dialogs return `filePath` without showing UI. */
  async stubDialogs(paths: { open?: string; save?: string }): Promise<void> {
    await this.app.evaluate(({ dialog }, p) => {
      if (p.open) {
        dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [p.open!] })) as typeof dialog.showOpenDialog;
        dialog.showOpenDialogSync = (() => [p.open!]) as typeof dialog.showOpenDialogSync;
      }
      if (p.save) {
        dialog.showSaveDialog = (async () => ({ canceled: false, filePath: p.save })) as typeof dialog.showSaveDialog;
        dialog.showSaveDialogSync = (() => p.save) as typeof dialog.showSaveDialogSync;
      }
    }, paths);
  }

  /**
   * Centroid (viewport-centre-relative px) of the pixels in the viewport that
   * are a pure gizmo axis colour: TransformControls draws X red, Y green,
   * Z blue. Used to find a gizmo handle without hard-coding screen positions.
   */
  async axisHandle(axis: 'x' | 'y' | 'z'): Promise<{ dx: number; dy: number; count: number }> {
    const v = await this.viewport();
    const img = decodePng(await this.canvasShot(v));
    const ch = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const i = (y * img.width + x) * 4;
        const others = [0, 1, 2].filter((k) => k !== ch).map((k) => img.data[i + k]);
        if (img.data[i + ch] > 180 && others.every((o) => o < 70)) {
          sx += x;
          sy += y;
          n++;
        }
      }
    }
    // Screenshot pixels may be scaled relative to CSS px.
    const kx = v.width / img.width;
    const ky = v.height / img.height;
    return n === 0 ? { dx: NaN, dy: NaN, count: 0 } : { dx: (sx / n) * kx - v.width / 2, dy: (sy / n) * ky - v.height / 2, count: n };
  }

  /** PNG of the viewport only, for before/after comparisons. */
  async viewportShot(): Promise<Buffer> {
    return this.canvasShot(await this.viewport());
  }

  /**
   * M10b: the 3D view's own pixels. The floating windows over it are hidden
   * for the capture (and only then), so pixel counts and centroids measure
   * the model, not a window that happens to cover part of it.
   */
  private async canvasShot(clip: Box): Promise<Buffer> {
    await this.page.evaluate(() => document.querySelectorAll<HTMLElement>('[data-floating-window]').forEach((el) => (el.style.visibility = 'hidden')));
    try {
      return await this.page.screenshot({ clip });
    } finally {
      await this.page.evaluate(() => document.querySelectorAll<HTMLElement>('[data-floating-window]').forEach((el) => (el.style.visibility = '')));
    }
  }
}

export const test = base.extend<{ scad: ScadApp; tmpDir: string }>({
  scad: async ({}, use, testInfo) => {
    const app = await electron.launch({
      args: [join(DESKTOP_DIR, 'out/main/index.js'), ...LAUNCH_ARGS],
      cwd: DESKTOP_DIR,
      env: {
        ...process.env,
        ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
        // A fresh settings folder per launch, and a known set of
        // "installed" fonts (M15).
        SCADSTUDIO_USER_DATA: mkdtempSync(join(tmpdir(), 'scadstudio-userdata-')),
        SCADSTUDIO_SYSTEM_FONT_DIRS: process.env['SCADSTUDIO_SYSTEM_FONT_DIRS'] ?? FONT_FIXTURES_DIR,
      },
    });
    const page = await app.firstWindow();
    // M10b: tool and Properties windows float over the viewport's top-left
    // corner; at 1600 px the viewport's centre (where most tests click) is
    // clear of them, as on a typical desktop screen. CI's Xvfb is 1920x1080.
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1600, 900));
    const scad = new ScadApp(app, page);
    await expect.poll(() => scad.status(), { timeout: 90_000 }).toMatch(/^Rendered/);
    await use(scad);
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach('screenshot', { body: await page.screenshot(), contentType: 'image/png' }).catch(() => {});
      await testInfo.attach('console', { body: scad.consoleLines.join('\n'), contentType: 'text/plain' });
    }
    // Force-quit: once the document is edited, a normal close may stop at
    // an "unsaved changes?" prompt and never finish.
    await app.evaluate(({ app: electronApp }) => electronApp.exit(0)).catch(() => {});
    await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  },
  tmpDir: async ({}, use) => {
    await use(mkdtempSync(join(tmpdir(), 'scadstudio-e2e-')));
  },
});

export { expect };

/** `[audit H3] title`, matching the Vitest suites' naming. */
export function audit(id: string, title: string): string {
  return `[audit ${id}] ${title}`;
}
