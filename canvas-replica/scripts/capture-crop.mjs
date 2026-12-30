// Captures the crop-region state screenshots into spec/img/crop-<state>-<viewport>.png and dumps the
// computed styles used in spec/crop.md (out/crop-css.json).
//   crop tool states  -> imglarger.com/cn/features/crop-image (deviations.md D3). Upload is local (blob: only);
//                        nothing but the crop dialog is touched — never Save / AI / upscale.
//   entry/exit + ratio -> pimg.app (crop entry/exit and the ratio chips stay 1:1 with pimg).
// Usage: node scripts/capture-crop.mjs [state-filter]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { IL, P, openIl, openEditor, ilRotateTo, ilDragBy, press, box } from '../tests/helpers/crop.mjs';
import { pinch } from '../lib/input.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const OUT = path.join(process.cwd(), 'spec', 'img');
const only = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync('out', { recursive: true });

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const ti = { project: { use: { hasTouch: !!vp.hasTouch } } };
  try { return await fn(page, ti); } catch (e) { console.log('FAILED', vp.name, e.message.split('\n')[0]); } finally { await ctx.close(); }
}
const save = async (page, state, vp) => {
  const f = path.join(OUT, `crop-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};
const want = (s) => !only || s.includes(only);

const STYLE = (sels) => {
  const P = ['display', 'width', 'height', 'padding', 'margin', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'gap', 'boxShadow', 'cursor', 'opacity'];
  const out = {};
  for (const [k, s] of Object.entries(sels)) {
    const e = document.querySelector(s); if (!e) { out[k] = null; continue; }
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] };
    P.forEach((p) => (o[p] = c[p])); o.text = (e.textContent || '').trim().slice(0, 40); out[k] = o;
  }
  return out;
};

const browser = await chromium.launch();
const css = {};
for (const vp of VIEWPORTS.filter((v) => !process.env.VP || v.name === process.env.VP)) {
  const touch = !!vp.hasTouch;
  // ---------- imglarger: the crop tool ----------
  if (want('entered')) await withPage(browser, vp, async (page) => {
    await openIl(page, 'light-1200x800.png');
    await save(page, 'entered', vp);
    css['il-' + vp.name] = await page.evaluate(STYLE, {
      root: IL.root, footer: IL.footer, range: IL.rotRange, value: IL.value, meter: IL.meter, resetBtn: IL.resetBtn,
      tabs: '.PinturaTabList', tabOn: '.PinturaTabList [aria-selected=true]', tabOff: '.PinturaTabList [aria-selected=false]',
      revert: IL.revert, toolbar: '.PinturaUtilHeader .PinturaToolbar', rotLeft: IL.rotLeft,
      hTL: IL.handle('tl'), hT: IL.handle('t'), hR: IL.handle('r'), hTR: IL.handle('tr'),
      dialog: '[role=dialog]', save: IL.save, cancel: IL.cancel,
    });
  });
  if (want('rotated')) await withPage(browser, vp, async (page, ti) => {
    await openIl(page, 'light-1200x800.png');
    const v = await ilRotateTo(page, ti, 15);
    console.log('  il rotated to', v);
    await page.waitForTimeout(500);
    await save(page, 'rotated-15deg', vp);
  });
  if (want('zoomed')) await withPage(browser, vp, async (page, ti) => {
    await openIl(page, 'light-1200x800.png');
    if (await box(page, IL.tabZoom).then((b) => b && b.visible)) {
      await press(page, ti, IL.tabZoom); await page.waitForTimeout(400);
      await ilDragBy(page, ti, -90, { steps: 10 });
    } else {
      // landscape phone: Pintura hides the Rotate/Zoom tabs (has-limited-space) — zoom is a pinch on the image
      const r = await box(page, IL.handle('tl')), b2 = await box(page, IL.handle('br'));
      await pinch(page, (r.cx + b2.cx) / 2, (r.cy + b2.cy) / 2, 40, 120);
    }
    await page.waitForTimeout(500);
    await save(page, 'zoomed', vp);
  });
  if (want('zoom-limit')) await withPage(browser, vp, async (page, ti) => {
    await openIl(page, 'light-1200x800.png');
    await ilRotateTo(page, ti, 15);
    if (await box(page, IL.tabZoom).then((b) => b && b.visible)) { await press(page, ti, IL.tabZoom); await page.waitForTimeout(500); }
    await save(page, 'zoom-limit', vp);
  });
  if (want('dark')) await withPage(browser, vp, async (page, ti) => {
    await openIl(page, 'dark-800x1200.png');
    await ilRotateTo(page, ti, 15);
    // keep a finger/mouse on the dial so the rotation guides (5 x 5) are drawn
    const r = await box(page, IL.rotRange);
    if (touch) { const { touchStart } = await import('../lib/input.mjs'); await touchStart(page, [{ x: r.cx, y: r.cy + 8 }]); }
    else { await page.mouse.move(r.cx, r.cy + 8); await page.mouse.down(); await page.mouse.move(r.cx - 2, r.cy + 8); }
    await page.waitForTimeout(400);
    await save(page, 'dark-image', vp);
  });
  // ---------- pimg: entry / exit and ratio chips ----------
  if (want('pimg-entered')) await withPage(browser, vp, async (page, ti) => {
    await openEditor(page, 'pimg', ti, 'light-1200x800.png');
    await save(page, 'pimg-entered', vp);
    css['pimg-' + vp.name] = await page.evaluate(STYLE, {
      cropGrp: P.cropGrp, hint: P.ratioLabel, chipOn: '.pc-grp[data-for="crop"] .pc-chip.is-on', chip: P.chip(1), sizes: '.pc-grp[data-for="crop"] .pc-chip--sizes',
      sep: P.cropsep, cancel: P.cancel, apply: P.apply, dock: P.dock, ratios: '.pc-grp[data-for="crop"] .pc-ratios',
    });
  });
  if (want('ratio')) await withPage(browser, vp, async (page, ti) => {
    await openEditor(page, 'pimg', ti, 'light-1200x800.png');
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ inline: 'center', block: 'end' }), P.chip(1));
    await page.waitForTimeout(300);
    await press(page, ti, P.chip(1));
    await page.waitForTimeout(400);
    await save(page, 'ratio-1x1', vp);
  });
}
if (!only && !process.env.VP) fs.writeFileSync('out/crop-css.json', JSON.stringify(css, null, 1));
else fs.writeFileSync('out/crop-css-partial.json', JSON.stringify(css, null, 1));
await browser.close();
