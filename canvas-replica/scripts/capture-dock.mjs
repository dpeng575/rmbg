// Captures the dock-region screenshots from pimg.app into spec/img/dock-<state>-<viewport>.png and dumps what every
// toolbar shows (order, tooltips, sizes, colours) to out/dock-pimg.json for spec/dock.md.
// Usage: node scripts/capture-dock.mjs [state|all] [viewport]      (site defaults to pimg; SITE=draft reads the draft)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { UI, goState, readBar, clipOf, hoverTip, revealDock } from '../tests/helpers/dock.mjs';

const SITE = process.env.SITE || 'pimg';
const VIEWPORTS = [
  { name: '1440x900', viewport: { width: 1440, height: 900 } },
  { name: '390x844', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  { name: '844x390', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
];
const STATES = ['none', 'one', 'multi', 'board', 'text', 'crop'];
const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync('out', { recursive: true });
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const onlyVp = process.argv[3];
const jsonFile = path.join('out', `dock-${SITE}.json`);
const data = fs.existsSync(jsonFile) ? JSON.parse(fs.readFileSync(jsonFile, 'utf8')) : {};

const ui = UI[SITE];
const browser = await chromium.launch();
async function withPage(vp, fn) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: 1, hasTouch: !!vp.hasTouch, isMobile: !!vp.isMobile });
  const page = await ctx.newPage();
  const ti = { project: { use: { hasTouch: !!vp.hasTouch, viewport: vp.viewport } } };
  try { return await fn(page, ti); } catch (e) { console.error(vp.name, e.message); } finally { await ctx.close(); }
}
async function save(page, name, clip) {
  if (SITE !== 'pimg') return;
  const f = path.join(OUT, `dock-${name}.png`);
  await page.screenshot({ path: f, clip });
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
}

for (const vp of VIEWPORTS.filter((v) => !onlyVp || v.name === onlyVp)) {
  const W = vp.viewport.width, H = vp.viewport.height;
  data[vp.name] = data[vp.name] || {};
  for (const state of STATES.filter((s) => !only || only === s || (only === 'bars' && s === 'none'))) {
    await withPage(vp, async (page, ti) => {
      const r = await goState(page, ti, SITE, state);
      const scrolled = await revealDock(page, ui);
      await page.waitForTimeout(300);
      const dock = await readBar(page, ui.grp(state));
      const dockBox = await readBar(page, ui.dock);
      const rail = await readBar(page, ui.rail);
      const top = await readBar(page, ui.top);
      data[vp.name][state] = { reached: r.state, scrolled, dock, dockRect: dockBox && dockBox.rect, dockPad: dockBox && dockBox.padding, dockGap: dockBox && dockBox.gap, rail: rail && { rect: rail.rect, items: rail.items }, top: state === 'none' ? top : top && { rect: top.rect } };
      console.log(vp.name, state, '→', r.state, (dock?.items || []).map((c) => (c === '-' ? '|' : c.k.slice(0, 18))).join(', '));
      // the dock strip: bottom of the viewport (dock + the phone rail above it)
      const rects = [dockBox?.rect, rail && rail.rect.y > H / 2 ? rail.rect : null].filter((x) => x && x.w);
      let clip;
      if (rects.length) {
        const y0 = Math.min(...rects.map((x) => x.y)), y1 = Math.max(...rects.map((x) => x.bottom));
        clip = clipOf({ x: 0, y: y0, w: W, h: y1 - y0 }, vp.viewport, 10);
        clip.x = 0; clip.width = W;
      } else clip = { x: 0, y: H - 120, width: W, height: 120 };
      await save(page, `${state}-${vp.name}`, clip);
      if (state === 'none') {
        if (scrolled) { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300); }
        const top = await readBar(page, ui.top), rail = await readBar(page, ui.rail);
        if (top) await save(page, `topbar-${vp.name}`, clipOf(top.rect, vp.viewport, 12));
        if (rail) await save(page, `rail-${vp.name}`, clipOf(rail.rect, vp.viewport, 12));
        if (!vp.hasTouch) { // tooltips (mouse only): dock pill area + rail AI
          const tips = {};
          for (const [n, sel] of Object.entries({ undo: SITE === 'pimg' ? '.pc-top [data-act=undo]' : '#cv-undo', railAI: ui.railAI, help: ui.helpBtn })) {
            const t = await hoverTip(page, ui, sel).catch((e) => ({ err: e.message }));
            tips[n] = t.tip || t;
            if (n === 'railAI' && t.tip) await save(page, `tooltip-${vp.name}`, clipOf({ x: 0, y: t.btn.y - 30, w: Math.max(t.tip.rect.x + t.tip.rect.w, 300) + 10, h: 100 }, vp.viewport, 4));
          }
          data[vp.name].tips = tips;
        }
        // help popup open (the popup itself is specced elsewhere; only "it opens" belongs here)
        const hb = await page.evaluate((s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? 1 : 0; }, ui.helpBtn);
        data[vp.name].helpVisible = !!hb;
      }
      if (state === 'one') {
        const ai = await page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null; const c = getComputedStyle(e), l = e.querySelector('.pc-lbl, .cv-lbl'); return { color: c.color, bg: c.backgroundImage !== 'none' ? c.backgroundImage : c.backgroundColor, lbl: l ? { text: l.innerText, display: getComputedStyle(l).display, fs: getComputedStyle(l).fontSize, fw: getComputedStyle(l).fontWeight } : null }; }, ui.dockAI);
        data[vp.name].dockAI = ai;
      }
    });
  }
  fs.writeFileSync(jsonFile, JSON.stringify(data, null, 1));
}
fs.writeFileSync(jsonFile, JSON.stringify(data, null, 1));
await browser.close();
