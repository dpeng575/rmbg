// Captures the board-region state screenshots from pimg.app into spec/img/board-<state>-<viewport>.png
// and dumps the computed styles used in spec/board.md (out/board-css.json).
// Usage: node scripts/capture-board.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { Q, setupBoard, addViaDock, fitAll, grab, frameOf, press, pressEl, drag, contextMenuAt } from '../tests/helpers/board.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null; // optional: one state only
const onlyVp = process.argv[3]; // optional: one viewport only

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const ti = { project: { use: { hasTouch: !!vp.hasTouch, viewport: vp.viewport } } };
  try { return await fn(page, ti); } catch (e) { console.error(vp.name, e.message); } finally { await ctx.close(); }
}
const save = async (page, state, vp, clip) => {
  const f = path.join(OUT, `board-${state}-${vp.name}.png`);
  await page.screenshot({ path: f, clip });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const want = (s) => !only || only === s;

const browser = await chromium.launch();
const css = {};
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  const W = vp.viewport.width, H = vp.viewport.height;
  // board-selected: right after "New board" (dark reference picture on the left)
  if (want('selected')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await page.waitForTimeout(2600); // let the "New board" toast fade
    await save(page, 'selected', vp);
    if (vp.name !== '844x390') css[vp.name] = await page.evaluate(() => {
      const pick = (sel, props) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length) || document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; props.forEach((p) => (o[p] = c[p])); return o; };
      const P = ['display', 'width', 'height', 'padding', 'margin', 'fontFamily', 'fontSize', 'fontWeight', 'color', 'backgroundColor', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'gap', 'boxShadow'];
      const out = {};
      for (const [k, s] of Object.entries({
        railBtn: '[data-act="board-new"]', dock: '.pc-dock', grp: '.pc-grp[data-for="board"]', dockBtn: '.pc-grp[data-for="board"] [data-act="board-dup"]', sep: '.pc-grp[data-for="board"] .pc-sep--v',
        dl: '.pc-grp[data-for="board"] [data-act="download"]', settings: '.pc-grp[data-for="board"] [data-act="panel"]', sec: '.pc-sec[data-for="board"]', h: '.pc-sec[data-for="board"] .pc-h',
        inW: '[data-bk="w"]', preset: '[data-bk="preset"]', seg: '.pc-seg[data-bk="mode"]', segBtn: '.pc-seg[data-bk="mode"] button', segOn: '.pc-seg[data-bk="mode"] button.is-on', swatch: '.pc-swb[data-c1]', swatchOn: '.pc-swb[data-c1].is-on',
        toast: '.pc-toast', canvas: 'canvas.pc-cv',
      })) out[k] = pick(s, P);
      return out;
    });
  });
  // board-empty: the board not selected (press the empty canvas)
  if (want('empty')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg', { fit: true });
    const f = frameOf(await grab(page));
    await press(page, ti, Math.max(8, f.x - 20), Math.min(H - 150, f.y + f.h + 30));
    await page.waitForTimeout(2600);
    await save(page, 'empty', vp);
  });
  // board-with-image: a picture added through "Add pictures to the board"
  if (want('with-image')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await addViaDock(page, ti);
    await page.waitForTimeout(2600);
    await save(page, 'with-image', vp);
  });
  // board-resizing (touch) / board-hover-handle (mouse): bottom-right handle mid-drag, or hovered
  if (want('resizing')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await page.waitForTimeout(2600);
    const f = frameOf(await grab(page));
    if (!vp.hasTouch) { // hover: resize cursor (cursor is not in screenshots, so also the drag state)
      await page.mouse.move(f.x + f.w, f.y + f.h);
      await page.waitForTimeout(200);
      css.hoverCursor = await page.evaluate(() => getComputedStyle(document.querySelector('canvas.pc-cv')).cursor);
    }
    await drag(page, ti, f.x + f.w, f.y + f.h, f.x + f.w * 0.8, f.y + f.h * 0.9, async () => save(page, 'resizing', vp));
  });
  // board-dock: the bottom toolbar of a selected board (phones: plus the Board settings sheet)
  if (want('dock')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await page.waitForTimeout(2600);
    const g = page.locator(Q.dockGroup).first();
    await g.scrollIntoViewIfNeeded();
    const b = await g.boundingBox();
    const y = Math.max(0, Math.round(b.y - 24)), h = Math.min(Math.round(b.height + 48), Math.round(H - y));
    await save(page, 'dock', vp, { x: 0, y, width: W, height: h });
    if (vp.hasTouch && W < 720) {
      await pressEl(page, ti, page.locator(Q.dockSettings));
      await page.waitForTimeout(600);
      await save(page, 'settings', vp);
    }
  });
  // board-menu: right-click / long-press on the board
  if (want('menu')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await page.waitForTimeout(2600);
    const f = frameOf(await grab(page));
    await contextMenuAt(page, ti, f.x + f.w * 0.3, f.y + f.h * 0.3);
    await page.waitForTimeout(300);
    await save(page, 'menu', vp);
  });
  // board-duplicated: Duplicate board → copy to the right, selected, everything fitted
  if (want('duplicated')) await withPage(browser, vp, async (page, ti) => {
    await setupBoard(page, ti, 'pimg');
    await addViaDock(page, ti);
    await fitAll(page, ti);
    const f = frameOf(await grab(page));
    // the picture is selected after adding (864×576 at y=252 on the 1080 board): press the empty band above it
    if (f.w / f.h > 1.3) { const z = f.w / 864; await press(page, ti, f.x + f.w * 0.5, f.y - 252 * z + 40 * z); }
    await pressEl(page, ti, page.locator(Q.dockDup));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1200);
    await save(page, 'duplicated', vp);
  });
}
fs.mkdirSync('out', { recursive: true });
if (Object.keys(css).length) fs.writeFileSync('out/board-css.json', JSON.stringify(css, null, 1));
await browser.close();
