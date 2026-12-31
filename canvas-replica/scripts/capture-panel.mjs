// Captures the panel-region state screenshots from pimg.app into spec/img/panel-<state>-<viewport>.png
// and dumps the computed styles used in spec/panel.md (out/panel-css.json).
// Usage: node scripts/capture-panel.mjs [state|all] [viewport]
// Never presses anything paid: "Process" runs pimg's local, free batch (resize + crop) and its result popup is closed.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import * as H from '../tests/helpers/panel.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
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
  const f = path.join(OUT, `panel-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const merged = async (page, ti) => { await H.setupMerge(page, ti, 'pimg'); await H.ensurePanel(page, ti, 'pimg'); };

const browser = await chromium.launch();
const css = {};
const jobs = [];
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  jobs.push((async () => {
    if (want('merge-tab')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await page.waitForTimeout(1500);
      await save(page, 'merge-tab', vp);
      css[vp.name] = await page.evaluate(() => {
        const pick = (sel, props) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; props.forEach((p) => (o[p] = c[p])); return o; };
        const P = ['position', 'width', 'height', 'maxHeight', 'padding', 'margin', 'fontSize', 'fontWeight', 'color', 'backgroundColor', 'borderTopWidth', 'borderBottom', 'borderTopColor', 'borderRadius', 'gap', 'boxShadow', 'overflowY', 'overscrollBehaviorY'];
        const out = {};
        for (const [k, s] of Object.entries({
          panel: '.pc-panel', tabs: '.pc-tabs', tab: '.pc-tabs button', tabOn: '.pc-tabs button.is-on', sec: '.pc-sec[data-for=multi]', h: '.pc-sec[data-for=multi] .pc-h', hSpan: '.pc-sec[data-for=multi] .pc-h span',
          field: '.pc-sec[data-for=multi] .pc-field > span', out: '.pc-field output', sel: '.pc-sel', seg: '.pc-seg', segBtn: '.pc-seg button', segOn: '.pc-seg button.is-on', range: '.pc-range', swb: '.pc-swb', swbOn: '.pc-swb.is-on',
          overlay: '[data-act=overlay]', outSec: '.pc-sec--out', meta: '.pc-out', acts: '.pc-acts', dl: '.pc-acts .pc-pill--go', copy: '.pc-acts .pc-pill:not(.pc-pill--go)',
        })) out[k] = pick(s, P);
        return out;
      });
    });
    if (want('scrolled-end')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await H.scrollPanelToEnd(page, ti, 'pimg');
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(800);
      await save(page, 'scrolled-end', vp);
    });
    if (want('batch-tab')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await H.switchTab(page, ti, 'pimg', /^Batch$/);
      await page.waitForTimeout(1200);
      await save(page, 'batch-tab', vp);
      if (vp.name === '1440x900') css.batch = await page.evaluate(() => {
        const pick = (sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], font: c.fontSize + ' ' + c.fontWeight, color: c.color, bg: c.backgroundColor, border: c.borderTop, radius: c.borderRadius, padding: c.padding }; };
        return { rcp: pick('.pc-rcp'), step: pick('.pc-bstep'), stepNum: pick('.pc-bstep-h b'), stepBtn: pick('.pc-bstep-h button'), add: pick('[data-act=badd]'), run: pick('.pc-run'), sub: pick('.pc-h--sub'), meta: pick('.pc-meta--top') };
      });
    });
    if (want('addstep-menu')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await H.switchTab(page, ti, 'pimg', /^Batch$/);
      await H.pressBtn(page, ti, '.pc-panel', /^\+ ?Add step$/);
      await page.waitForTimeout(600);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await save(page, 'addstep-menu', vp);
    });
    if (want('adjust-each')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await H.switchTab(page, ti, 'pimg', /^Batch$/);
      await H.pressBtn(page, ti, '.pc-panel', /^\+ ?Add step$/);
      await H.pressBtn(page, ti, '.pc-panel', /^Crop to ratio or size$/);
      await H.pressBtn(page, ti, '.pc-panel', /^Adjust each picture$/);
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await save(page, 'adjust-each', vp);
    });
    if (want('process-popup')) await withPage(browser, vp, async (page, ti) => {
      await merged(page, ti);
      await H.switchTab(page, ti, 'pimg', /^Batch$/);
      await H.pressBtn(page, ti, '.pc-panel', /^\+ ?Add step$/);
      await H.pressBtn(page, ti, '.pc-panel', /^Crop to ratio or size$/);
      await H.pressBtn(page, ti, '.pc-panel', /^Process 2 pictures$/);
      await page.waitForTimeout(3500);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await save(page, 'process-popup', vp);
    });
    if (want('edit-tab')) await withPage(browser, vp, async (page, ti) => {
      await H.setupOne(page, ti, 'pimg');
      await H.ensurePanel(page, ti, 'pimg');
      await page.waitForTimeout(1200);
      await save(page, 'edit-tab', vp);
    });
    if (want('sheet-closed') && vp.name === '390x844') await withPage(browser, vp, async (page, ti) => {
      await H.setupMerge(page, ti, 'pimg');
      await page.waitForTimeout(2500);
      await save(page, 'sheet-closed', vp);
    });
  })());
}
await Promise.all(jobs);
fs.mkdirSync('out', { recursive: true });
if (Object.keys(css).length) fs.writeFileSync('out/panel-css.json', JSON.stringify(css, null, 1));
await browser.close();
