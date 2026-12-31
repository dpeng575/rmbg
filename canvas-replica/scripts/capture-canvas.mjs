// Captures the canvas-region state screenshots from pimg.app into spec/img/canvas-<state>-<viewport>.png
// and dumps computed styles used in spec/canvas.md (out/canvas-css.json).
// Usage: node scripts/capture-canvas.mjs [state|all] [viewport]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pinch, touchStart, touchMove, touchEnd } from '../lib/input.mjs';
import { Q, open, openCanvas, press, pressEl, drag, deselect, zoomStep, contextAt, shot, darkBox, redBox, selFrame, emptyPoint } from '../tests/helpers/canvas.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const onlyVp = process.argv[3];
const TWO = { images: ['light-1200x800.png'], extra: ['dark-800x1200.png'] };

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const ti = { project: { use: { hasTouch: !!vp.hasTouch, viewport: vp.viewport } } };
  try { return await fn(page, ti); } catch (e) { console.error(vp.name, e.message); } finally { await ctx.close(); }
}
const save = async (page, state, vp) => {
  const f = path.join(OUT, `canvas-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const want = (s) => !only || only === s;
const selDark = async (page, ti) => { const d = darkBox(await shot(page)); await press(page, ti, d.cx, d.cy); await page.waitForTimeout(300); };

const browser = await chromium.launch();
const css = {};
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  const touch = !!vp.hasTouch;
  if (want('empty')) await withPage(browser, vp, async (page) => {
    await open(page, 'pimg', { images: [] });
    await save(page, 'empty', vp);
    css[vp.name] = await page.evaluate(() => {
      const pick = (sel, props) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length) || document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; props.forEach((p) => (o[p] = c[p])); return o; };
      const P = ['width', 'height', 'padding', 'gap', 'fontSize', 'fontWeight', 'color', 'backgroundColor', 'backgroundImage', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'cursor', 'boxShadow'];
      const o = {};
      for (const [k, s] of Object.entries({ pc: '.pc', cv: 'canvas.pc-cv', rail: '.pc-rail', top: '.pc-top', railBtn: '.pc-rail .pc-b', zoom: '.pc-zoom', multi: '[data-act="multi"]', modeOn: '.pc-b.is-on', sep: '.pc-top .pc-sep--v', toast: '.pc-toast' })) o[k] = pick(s, P);
      return o;
    });
  });
  if (want('added')) await withPage(browser, vp, async (page) => {
    await open(page, 'pimg', { images: ['light-1200x800.png', 'dark-800x1200.png'] });
    await page.waitForTimeout(2600);
    await save(page, 'added', vp);
  });
  if (want('selected')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await selDark(page, ti);
    await save(page, 'selected', vp);
  });
  if (want('zoomed-in')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await selDark(page, ti);
    for (let i = 0; i < 2; i++) await zoomStep(page, ti, 1);
    await save(page, 'zoomed-in', vp);
  });
  if (want('zoomed-out')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await selDark(page, ti);
    for (let i = 0; i < 4; i++) await zoomStep(page, ti, -1);
    await save(page, 'zoomed-out', vp);
  });
  if (want('panning')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await deselect(page, ti);
    const e = await emptyPoint(page, ti);
    if (!touch) await pressEl(page, ti, page.locator(Q.modeHand));
    await drag(page, ti, e.x, e.y, e.x + 60, e.y + 40, async () => save(page, 'panning', vp));
  });
  if (want('snap-move')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await deselect(page, ti);
    const d = darkBox(await shot(page));
    await drag(page, ti, d.cx, d.cy, d.cx - 24, d.cy + 4, async () => save(page, 'snap-move', vp), { steps: 16 });
  });
  if (want('snap-resize')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await selDark(page, ti);
    const f = selFrame(await shot(page)); const z = f.h / 1200;
    await drag(page, ti, f.x + f.w, f.y + f.h, f.x + 533 * z + 3, f.y + 800 * z + 4, async () => save(page, 'snap-resize', vp), { steps: 18 });
  });
  if (want('marquee')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await deselect(page, ti);
    if (touch) await pressEl(page, ti, page.locator(Q.multi)); else await pressEl(page, ti, page.locator(Q.modeSelect));
    await page.waitForTimeout(2700);
    const r = redBox(await shot(page)); const z = r.w / 120;
    await drag(page, ti, r.x + 420 * z, r.y + 800 * z + 40, r.x + 180 * z, r.y + 640 * z, async () => save(page, 'marquee', vp), { steps: 16 });
  });
  if (want('multi')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await deselect(page, ti);
    await pressEl(page, ti, page.locator(Q.multi));
    const r = redBox(await shot(page)); await press(page, ti, r.x + r.w * 2.5, r.y + r.h * 2.5);
    await selDark(page, ti);
    await page.waitForTimeout(2700);
    await save(page, 'multi', vp);
  });
  if (want('menu')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await deselect(page, ti);
    const e = await emptyPoint(page, ti);
    await contextAt(page, ti, e.x, e.y);
    await save(page, 'menu', vp);
  });
  if (want('trash')) await withPage(browser, vp, async (page, ti) => {
    await openCanvas(page, ti, { site: 'pimg', ...TWO });
    await selDark(page, ti);
    if (touch) await pressEl(page, ti, page.locator('button[aria-label="Delete"]:visible')); else { await page.mouse.move(5, 450); await page.keyboard.press('Delete'); }
    await page.waitForTimeout(2700);
    await deselect(page, ti);
    await pressEl(page, ti, page.locator(Q.trash));
    await page.waitForTimeout(500);
    await save(page, 'trash', vp);
  });
}
if (Object.keys(css).length) { fs.mkdirSync('out', { recursive: true }); fs.writeFileSync('out/canvas-css.json', JSON.stringify(css, null, 1)); }
await browser.close();
