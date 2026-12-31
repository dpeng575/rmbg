// Captures the popup-region state screenshots from pimg.app into spec/img/popup-<state>-<viewport>.png
// and dumps the computed styles used in spec/popup.md (out/popup-css.json).
// Usage: node scripts/capture-popup.mjs [state|all] [viewport]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import * as H from '../tests/helpers/popup.mjs';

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
  const ti = { project: { name: 'capture', use: { hasTouch: !!vp.hasTouch, viewport: vp.viewport } } };
  try { return await fn(page, ti); } catch (e) { console.error(vp.name, e.message); } finally { await ctx.close(); }
}
const save = async (page, state, vp) => {
  const f = path.join(OUT, `popup-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const STYLE = ['display', 'position', 'zIndex', 'width', 'height', 'maxHeight', 'padding', 'margin', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'backgroundImage', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'gap', 'boxShadow', 'gridTemplateColumns', 'overflowY', 'textTransform'];
async function styles(page, map) {
  return page.evaluate(([map, P]) => {
    const out = {};
    for (const [k, s] of Object.entries(map)) {
      const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) { out[k] = null; continue; }
      const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
      P.forEach((p) => (o[p] = c[p])); out[k] = o;
    }
    return out;
  }, [map, STYLE]);
}

const browser = await chromium.launch();
const css = {};
for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  const small = vp.viewport.width <= 720;
  css[vp.name] = {};
  if (want('presets')) await withPage(browser, vp, async (page, ti) => {
    await H.openPresetsPopup(page, ti, 'pimg');
    await page.waitForTimeout(500);
    await save(page, 'presets', vp);
    css[vp.name].presets = await styles(page, { box: '.pc-presets', head: '.pc-presets-h', title: '.pc-presets-h b', search: '.pc-psearch', list: '.pc-plist', group: '.pc-pg', grid: '.pc-pgrid', item: '.pc-pi', itemIcon: '.pc-pi i', itemName: '.pc-pi b', itemSize: '.pc-pi small', chip: '[data-act="presets"]' });
    // searched state
    await H.pressEl(page, ti, page.locator(H.P.psearch));
    await page.keyboard.type('passport', { delay: 30 });
    await page.waitForTimeout(400);
    await save(page, 'presets-search', vp);
  });
  if (want('done')) await withPage(browser, vp, async (page, ti) => {
    await H.openDonePopup(page, ti, 'pimg');
    await page.waitForTimeout(600);
    await save(page, 'done', vp);
    css[vp.name].done = await styles(page, { wrap: '.pc-res', card: '.pc-res-card', title: '.pc-res-card > .pc-h', close: '[data-act="res-close"]', sum: '.pc-res-sum', list: '.pc-res-list', row: '.pc-res-list li', thumb: '.pc-res-list img', name: '.pc-res-list b', size: '.pc-res-list span', rowDl: '[data-r-dl]', acts: '.pc-res-acts', zip: '[data-act="res-zip"]', zipLabel: '[data-act="res-zip"] span', each: '[data-act="res-each"]' });
  });
  if (want('done-long')) await withPage(browser, vp, async (page, ti) => {
    const dir = path.join(process.cwd(), 'out', 'popup-fx'); fs.mkdirSync(dir, { recursive: true });
    const src = ['light-1200x800.png', 'dark-800x1200.png', 'mid-900x900.png'];
    const imgs = Array.from({ length: 12 }, (_, i) => { const f = path.join(dir, `pic-${String(i + 1).padStart(2, '0')}.png`); if (!fs.existsSync(f)) fs.copyFileSync(path.join(process.cwd(), 'fixtures', src[i % 3]), f); return path.relative(path.join(process.cwd(), 'fixtures'), f); });
    await H.openDonePopup(page, ti, 'pimg', { images: imgs });
    const l = await H.rect(page, H.P.doneRow);
    await H.scrollAt(page, ti, l.x + l.w / 2, l.y + 20, 400);
    await page.waitForTimeout(400);
    await save(page, 'done-scrolled', vp);
  });
  if (want('adjust')) await withPage(browser, vp, async (page, ti) => {
    await H.openAdjustPopup(page, ti, 'pimg');
    await page.waitForTimeout(500);
    await save(page, 'adjust', vp);
    css[vp.name].adjust = await styles(page, { wrap: '.pc-dlg', card: '.pc-dlg-in', title: '.pc-dlg-in header b', close: '.pc-dlg-x', p: '.pc-dlg-p', tool: '.pc-dlg-tools button', grid: '.pc-frs', tile: '.pc-fr', stage: '.pc-fr-st', box: '.pc-fr-box', range: '.pc-fr input', done: '.pc-dlg [data-fa="ok"]' });
  });
  if (want('help') && !small) await withPage(browser, vp, async (page, ti) => {
    await H.openHelp(page, ti, 'pimg');
    await page.waitForTimeout(400);
    await save(page, 'help', vp);
    css[vp.name].help = await styles(page, { btn: '[data-act="help"]', wrap: '.pc-help', card: '.pc-help-card', title: '.pc-help-card .pc-h', close: '.pc-help .pc-help-x', dl: '.pc-help dl', dt: '.pc-help dt', dd: '.pc-help dd', kbd: '.pc-help kbd' });
  });
}
fs.mkdirSync(path.join(process.cwd(), 'out'), { recursive: true });
const cssFile = path.join(process.cwd(), 'out', 'popup-css.json');
let prev = {}; try { prev = JSON.parse(fs.readFileSync(cssFile, 'utf8')); } catch {}
for (const [k, v] of Object.entries(css)) prev[k] = { ...(prev[k] || {}), ...v };
fs.writeFileSync(cssFile, JSON.stringify(prev, null, 1));
await browser.close();
