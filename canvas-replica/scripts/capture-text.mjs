// Captures the text-region state screenshots from pimg.app into spec/img/text-<state>-<viewport>.png
// and dumps the computed styles used in spec/text.md (out/text-css.json).
// Usage: node scripts/capture-text.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { A, open, addText, textSelected, press, box } from '../tests/helpers/text.mjs';

const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const testInfo = { project: { use: { hasTouch: !!vp.hasTouch } } };
  const S = { ...(await open(page, 'pimg')), page };
  try { return await fn(S, testInfo); } finally { await ctx.close(); }
}
const save = async (page, state, vp) => {
  const f = path.join(OUT, `text-${state}-${vp.name}.png`);
  await page.screenshot({ path: f });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
};

const browser = await chromium.launch();
const css = {};
for (const vp of VIEWPORTS) {
  // text-new: just added with the T button
  await withPage(browser, vp, async (S, ti) => { await addText(S, ti); await save(S.page, 'new', vp); });
  // text-editing: typing two lines into the focused text box
  await withPage(browser, vp, async (S, ti) => {
    await addText(S, ti);
    await S.page.keyboard.type('Hello');
    await S.page.keyboard.press('Enter');
    await S.page.keyboard.type('world');
    await S.page.waitForTimeout(500);
    await save(S.page, 'editing', vp);
  });
  // text-selected: deselected, then one click/tap on the text
  await withPage(browser, vp, async (S, ti) => {
    await textSelected(S, ti);
    await S.page.waitForTimeout(300);
    await save(S.page, 'selected', vp);
    if (vp.name === '1440x900' || vp.name === '390x844') {
      css[vp.name] = await S.page.evaluate(() => {
        const pick = (sel, props) => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); const o = { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; props.forEach((p) => (o[p] = c[p])); return o; };
        const P = ['display', 'width', 'height', 'padding', 'margin', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'backgroundImage', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'gap', 'boxShadow'];
        const out = {};
        for (const [k, s] of Object.entries({
          panel: '.pc-panel', textSec: '.pc-sec[data-for=text]', heading: '.pc-sec[data-for=text] .pc-h', ta: '[data-tk=s]', font: '[data-tk=font]', sizeWrap: '.pc-sec[data-for=text] .pc-num', sizeIn: '[data-tk=size]',
          weightSeg: '.pc-seg[data-tk=weight]', weightBtn: '.pc-seg[data-tk=weight] button', alignSeg: '.pc-seg[data-tk=align]', alignBtn: '.pc-seg[data-tk=align] button[data-v=center]', italic: '[data-tk=italic]',
          swatch: '.pc-sec[data-for=text] .pc-swb[data-tc]', fieldLabel: '.pc-sec[data-for=text] .pc-field>span', chk: '.pc-sec[data-for=text] .pc-chk', colorSm: '[data-tk=strokeColor]',
          dock: '.pc-dock', editPill: '.pc-grp[data-for=text] [data-act=text-edit]', dockBtn: '.pc-grp[data-for=text] [data-act=dup]', sep: '.pc-grp[data-for=text] .pc-sep--v', dl: '.pc-grp[data-for=text] [data-act=download]', settings: '.pc-grp[data-for=text] [data-act=panel]',
          exportSec: '.pc-sec[data-for=out]', tabs: '.pc-tabs',
        })) out[k] = pick(s, P);
        return out;
      });
    }
  });
  // text-panel: the text editor with styles applied (Bold, left, pink), scrolled to the export settings
  await withPage(browser, vp, async (S, ti) => {
    await textSelected(S, ti);
    if (vp.viewport.width < 720) await press(S.page, A.pimg.settings, ti);
    await S.page.waitForTimeout(300);
    for (const s of [A.pimg.weight(700), A.pimg.align('left'), A.pimg.swatch('#FF5C8A')]) {
      await S.page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'nearest' }), s);
      await press(S.page, s, ti);
    }
    await S.page.evaluate(() => { const p = document.querySelector('.pc-panel'); p.scrollTop = p.scrollHeight; });
    await S.page.waitForTimeout(400);
    await save(S.page, 'panel', vp);
    if (vp.name === '1440x900') css.exportSection = await S.page.evaluate(() => [...document.querySelectorAll('.pc-sec[data-for=out] > *')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => (e.className || e.tagName) + ': ' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)));
  });
}
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/text-css.json', JSON.stringify(css, null, 1));
await browser.close();
