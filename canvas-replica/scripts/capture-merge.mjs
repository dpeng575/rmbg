// Captures the merge-region state screenshots from pimg.app into spec/img/merge-<state>-<viewport>.png.
// Fixtures: dark-800x1200 + mid-900x900 (nine = 9 alternating copies). Phone canvas states are taken with the sheet closed.
// Usage: node scripts/capture-merge.mjs [state|all] [viewport]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import * as H from '../tests/helpers/panel.mjs';
import * as M from '../tests/helpers/merge.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const PAIR = ['dark-800x1200.png', 'mid-900x900.png'];
const NINE = Array.from({ length: 9 }, (_, i) => PAIR[i % 2]);
const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const onlyVp = process.argv[3];
const want = (s) => !only || only === s;

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const ti = { project: { use: { hasTouch: !!vp.hasTouch, viewport: vp.viewport } } };
  try { return await fn(page, ti); } catch (e) { console.error(vp.name, e.message); } finally { await ctx.close(); }
}
const save = async (page, state, vp) => {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const f = path.join(OUT, `merge-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const settle = async (page, ti) => { if (H.NARROW(ti)) await H.closeSheet(page, ti, 'pimg'); await page.waitForTimeout(2600); };

const browser = await chromium.launch();
const jobs = [];
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  jobs.push((async () => {
    for (const [state, layout] of [['row', 'Side by side'], ['stack', 'Stack'], ['grid', 'Grid'], ['as-placed', 'As placed']]) {
      if (!want(state) || (layout === 'As placed' && vp.name === '390x844')) continue;
      await withPage(browser, vp, async (page, ti) => { await H.setupMerge(page, ti, 'pimg', { images: PAIR, layout }); await settle(page, ti); await save(page, state, vp); });
    }
    if (want('nine')) await withPage(browser, vp, async (page, ti) => { await H.setupMerge(page, ti, 'pimg', { images: NINE }); await settle(page, ti); await save(page, 'nine', vp); });
    if (want('border-white')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: NINE });
      await H.ensurePanel(page, ti, 'pimg');
      await H.pressBtn(page, ti, '.pc-panel', /^White background$/);
      await M.setRange(page, ti, 'pimg', 'Border', 200);
      await M.fit(page, ti, 'pimg'); await settle(page, ti); await save(page, 'border-white', vp);
    });
    if (want('rounded')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: PAIR });
      await M.setRange(page, ti, 'pimg', 'Gap', 60);
      await M.setRange(page, ti, 'pimg', 'Rounded corners', 80);
      await settle(page, ti); await save(page, 'rounded', vp);
    });
    if (want('bg-black')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: PAIR });
      await M.setRange(page, ti, 'pimg', 'Gap', 80);
      await H.pressBtn(page, ti, '.pc-panel', /^Black background$/);
      await settle(page, ti); await save(page, 'bg-black', vp);
    });
    if (want('checker')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: PAIR });
      await M.setRange(page, ti, 'pimg', 'Gap', 80);
      await M.setRange(page, ti, 'pimg', 'Border', 60);
      await settle(page, ti); await save(page, 'checker', vp);
    });
    if (want('settings')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: PAIR });
      await H.ensurePanel(page, ti, 'pimg');
      await page.waitForTimeout(2600);
      await save(page, 'settings', vp);
    });
    if (want('dragging')) await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg', { images: PAIR });
      await M.setRange(page, ti, 'pimg', 'Gap', 100);
      const g = await M.geometry(page, ti, 'pimg');
      await page.waitForTimeout(2600);
      const [a, b] = g.list; const u = M.union(a, b);
      const x = (a.r + b.x) / 2, y = a.y + a.h / 2, dx = -Math.round(Math.min(u.w * 0.45, Math.max(40, u.x - 20)));
      await H.dragPointer(page, ti, x, y, x + dx, y + 30, { steps: 16, during: () => save(page, 'dragging', vp) });
    });
    if (want('marquee') && vp.name === '1440x900') await withPage(browser, vp, async (page, ti) => {
      await H.open(page, 'pimg', { images: PAIR });
      await page.mouse.move(6, 450); await page.keyboard.press('v');
      await H.deselect(page, ti);
      const g = await M.geometry(page, ti, 'pimg'); const u = M.union(g.dark, g.mid);
      await page.waitForTimeout(2600);
      await H.dragPointer(page, ti, Math.max(90, u.x - 30), Math.max(90, u.y - 30), u.r + 15, u.b + 15, { steps: 20, during: () => save(page, 'marquee', vp) });
      await page.waitForTimeout(800);
      await save(page, 'marquee-done', vp);
    });
  })());
}
await Promise.all(jobs);
await browser.close();
