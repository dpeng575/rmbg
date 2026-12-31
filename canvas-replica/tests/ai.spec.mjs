import { recordConsole } from '../lib/console.mjs';
// AI region: Nano Banana 3 panel + dialog, D2 one-click cutout, Q2 command box, Q3 "New" badge. Spec: spec/ai.md.
// Regression rows: REG-004 007 031 062 063 068 077 088 098 100.
// STRICT: no test presses Generate / Cut out (AI) / Go / Upscale / Split into layers, or accepts the command box's
// Nano Banana fallback. The only model that ever runs is the draft's local, free background-removal model (AI-33),
// once, on the desktop project. AI_SUT=pimg runs the file against pimg to sanity-check the assertions.
import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { isTouch, mouseDrag } from '../lib/input.mjs';
import { attachCompare, pixelShare } from '../lib/compare.mjs';
import { findImage } from './helpers/menu.mjs';
import {
  SUT, gate, UI, open, press, box, visible, pressSel, setupSelected, deselect, menuNano, touchScrollIn, canvasRect,
  parseRgb, typeCommand, planText,
} from './helpers/ai.mjs';

test.setTimeout(240_000); // two sites over a slow, flaky shared link

const u = UI[SUT];
const NARROW = (ti) => ti.project.use.viewport.width <= 720;
const VPKEY = (ti) => `${ti.project.use.viewport.width}x${ti.project.use.viewport.height}`;
const overlapY = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
const intersects = (a, b) => a && b && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;

/** Same steps on pimg in a second context; returns its screenshot or null. */
async function pimgShot(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const ctx = await browser.newContext({ ...testInfo.project.use });
  try { const page = await ctx.newPage(); return await steps(page); }
  catch (e) { testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) }); return null; }
  finally { await ctx.close(); }
}
async function compare(testInfo, name, ref, draft) { if (ref && draft) await attachCompare(testInfo, name, ref, draft); }
const shot = (page) => page.screenshot({ scale: 'css', timeout: 30000 });

/** Open the panel from the rail (nothing selected first, so the rail is visible on phones). */
async function openPanelFromRail(page, testInfo, site = SUT, { images = ['light-1200x800.png'] } = {}) {
  const o = await open(page, site, { images });
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  if (images.length) await deselect(page, testInfo); // nothing selected: the rail opens the plain panel on both sites
  await pressSel(page, testInfo, UI[site].rail);
  await page.waitForTimeout(900);
  return o;
}
async function thumbCount(page, site) {
  return page.evaluate((site) => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).display !== 'none';
    if (site === 'pimg') return [...document.querySelectorAll('.pc-gen .pc-gen-th')].filter(vis).length;
    const c = document.querySelector('#sba-photos'); if (!c) return 0;
    return [...c.children].filter((e) => vis(e) && e.id !== 'sba-addtile' && !e.matches('[role=button][aria-label="Add photos"]')).length;
  }, site);
}
/** The "New" badge of an AI button: a ::after with content, or a visible child whose text is "New". */
async function badgeOf(page, sel) {
  return page.evaluate((sel) => {
    const b = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none');
    if (!b) return { button: false };
    const br = b.getBoundingClientRect();
    for (const pseudo of ['::after', '::before']) {
      const s = getComputedStyle(b, pseudo);
      if (s.content && s.content !== 'none' && s.content !== 'normal' && s.display !== 'none') {
        const text = s.content.replace(/^["']|["']$/g, '');
        return { button: true, text, bg: s.backgroundColor, color: s.color, fontSize: parseFloat(s.fontSize), fontWeight: +s.fontWeight, w: parseFloat(s.width), h: parseFloat(s.height), top: parseFloat(s.top), right: parseFloat(s.right), anim: s.animationName, outside: parseFloat(s.top) < 0 && parseFloat(s.right) < 0, btn: { w: br.width, h: br.height } };
      }
    }
    const kid = [...b.querySelectorAll('*')].find((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && !e.hidden && e.innerText && e.innerText.trim() === 'New');
    if (!kid) return { button: true, text: '' };
    const s = getComputedStyle(kid), r = kid.getBoundingClientRect();
    return { button: true, text: kid.innerText.trim(), bg: s.backgroundColor, color: s.color, fontSize: parseFloat(s.fontSize), fontWeight: +s.fontWeight, w: r.width, h: r.height, top: r.y - br.y, right: br.right - r.right, anim: s.animationName, outside: r.y < br.y && r.right > br.right, btn: { w: br.width, h: br.height } };
  }, sel);
}
const isRedMarker = (r, g, b) => Math.abs(r - 230) < 20 && Math.abs(g - 60) < 24 && Math.abs(b - 60) < 24;
const isGreenMarker = (r, g, b) => g > 160 && r < 130 && b < 150 && g - r > 60;
function markerCenter(buf, pred) {
  const p = PNG.sync.read(buf); let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const i = (y * p.width + x) * 4; if (pred(p.data[i], p.data[i + 1], p.data[i + 2])) { n++; sx += x; sy += y; } }
  return n > 8 ? { x: sx / n, y: sy / n, n } : null;
}
/** Draft document readout "W × H px · N image(s)" (bottom-left). */
async function readout(page) {
  return page.evaluate(() => { const m = document.body.innerText.match(/(\d+)\s*[×x]\s*(\d+)\s*px\s*·\s*(\d+)\s*images?/); return m ? { w: +m[1], h: +m[2], n: +m[3] } : null; });
}
async function fitView(page, testInfo) {
  const sel = '[data-act="fit"], #cv-zoomfit';
  if (await visible(page, sel)) await pressSel(page, testInfo, sel);
  await page.waitForTimeout(600);
}
async function undo(page, testInfo) {
  if (!isTouch(testInfo)) { await page.mouse.move(5, 300); await page.keyboard.press('Control+z'); }
  else await pressSel(page, testInfo, UI[SUT].undo);
  await page.waitForTimeout(700);
}
async function toastText(page) {
  return page.evaluate(() => [...document.querySelectorAll('.pc-toast, #cv-toast, .sba-toast')].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && getComputedStyle(e).opacity > 0.05).map((e) => e.innerText.trim()).join(' | '));
}
async function waitToast(page, re, timeout = 3000) {
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < timeout) { last = await toastText(page); if (re.test(last)) return last; await page.waitForTimeout(100); }
  return last;
}
/** Picture layout read from the screen: light fixture's red marker vs dark fixture's green marker. */
async function layoutDir(page) {
  const buf = await shot(page);
  const r = markerCenter(buf, isRedMarker), g = markerCenter(buf, isGreenMarker);
  if (!r || !g) return { dir: 'unknown', r, g };
  return { dir: Math.abs(g.x - r.x) > Math.abs(g.y - r.y) ? 'row' : 'col', r, g };
}
async function cmdSetup(page, testInfo, site = SUT) {
  const o = await open(page, site, { images: ['light-1200x800.png', 'dark-800x1200.png'] });
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  return o;
}

// ---------------------------------------------------------------- AI entry points ----------------------------------

test('[AI-01] rail AI button: position, label "AI", tooltip, yellow', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  const r = await box(page, u.rail);
  expect(r, 'rail AI button visible on an empty canvas').not.toBeNull();
  const info = await page.locator(u.rail).first().evaluate((b) => {
    const sibs = [...b.parentElement.querySelectorAll('button')].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none').map((e) => e.getAttribute('aria-label') || '');
    const lbl = [...b.querySelectorAll('span')].find((s) => s.innerText.trim() === 'AI' && s.getClientRects().length && getComputedStyle(s).display !== 'none');
    return { sibs, al: b.getAttribute('aria-label'), tip: b.getAttribute('data-tip') || b.title, bg: getComputedStyle(b).backgroundImage, label: !!lbl };
  });
  expect(info.al).toBe('Nano Banana 3 AI');
  expect(info.tip).toBe('Nano Banana 3 AI: cut out, split into layers, edit with words, upscale');
  const i = info.sibs.indexOf('Nano Banana 3 AI');
  expect(info.sibs[i - 1], 'button before AI').toBe('Add sample pictures');
  expect(info.sibs[i + 1], 'button after AI').toBe('New board');
  expect(info.bg, 'yellow gradient (#FFD84D → #F5B301)').toMatch(/255, 216, 77|245, 179, 1/);
  expect(info.label, 'visible "AI" label on the rail button').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-04][Q3] "New" badge on the rail AI button: text, colours, size, position, pulse', async ({ page, browser }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  const b = await badgeOf(page, u.rail);
  expect(b.button).toBe(true);
  expect(b.text, 'badge text').toBe('New');
  expect(parseRgb(b.bg)?.slice(0, 3), 'badge background #2D2445').toEqual([45, 36, 69]);
  expect(parseRgb(b.color)?.slice(0, 3), 'badge text #FFD84D').toEqual([255, 216, 77]);
  expect(b.fontSize, 'font-size 9.5px').toBeCloseTo(9.5, 0);
  expect(b.fontWeight, 'weight 900').toBeGreaterThanOrEqual(800);
  expect(b.outside, 'badge sticks out over the top-right corner (top -7, right -6)').toBe(true);
  expect(b.anim, 'pulse animation').not.toBe('none');
  const rr = await box(page, u.rail);
  const clip = { x: Math.max(0, rr.x - 14), y: Math.max(0, rr.y - 14), width: rr.w + 28, height: rr.h + 28 };
  const draft = await page.screenshot({ clip, scale: 'css', timeout: 30000 });
  const ref = await pimgShot(browser, testInfo, async (pp) => { await open(pp, 'pimg', { images: [] }); const r2 = await box(pp, UI.pimg.rail); return pp.screenshot({ clip: { x: Math.max(0, r2.x - 14), y: Math.max(0, r2.y - 14), width: r2.w + 28, height: r2.h + 28 }, scale: 'css' }); });
  await compare(testInfo, 'AI-04-ai-badge', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-25][Q3] "New" badge disappears after the first AI open and stays gone after reload', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  expect((await badgeOf(page, u.rail)).text, 'badge shown in a fresh browser').toBe('New');
  await pressSel(page, testInfo, u.rail);
  await page.waitForTimeout(900);
  expect(await visible(page, u.panel), 'panel opened').toBe(true);
  await pressSel(page, testInfo, u.panelClose);
  expect((await badgeOf(page, u.rail)).text, 'badge gone after opening').toBe('');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  expect((await badgeOf(page, u.rail)).text, 'badge still gone after reload (remembered in this browser)').toBe('');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-22][REG-031] picture selected → rail AI opens the panel with that picture as the reference', async ({ page }, testInfo) => {
  test.skip(NARROW(testInfo), 'pimg ≤ 720 px hides the rail while a picture is selected; the phone path is the dock AI (REG-100)');
  const { errors } = await setupSelected(page, testInfo);
  await pressSel(page, testInfo, u.rail);
  await page.waitForTimeout(1200);
  expect(await visible(page, u.panel), 'the Nano Banana 3 panel opens (not the per-picture dialog)').toBe(true);
  expect(await thumbCount(page, SUT), 'the selected picture is the one reference photo').toBe(1);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

/** The dialog shows the selected picture: its red marker and light-blue pixels inside the preview. */
async function dialogShowsPicture(page) {
  const st = await box(page, u.dialogStage);
  if (!st) return { ok: false, why: 'no preview' };
  const buf = await page.screenshot({ clip: { x: st.x, y: st.y, width: Math.max(1, st.w), height: Math.max(1, Math.min(st.h, page.viewportSize().height - st.y)) }, scale: 'css' });
  return { ok: pixelShare(buf, isRedMarker) > 0.003, red: pixelShare(buf, isRedMarker) };
}

test('[AI-23][AI-13][REG-031] picture selected → dock AI opens the AI dialog for that picture (Cut out)', async ({ page, browser }, testInfo) => {
  const { errors } = await setupSelected(page, testInfo);
  expect(await visible(page, u.dockAi), 'dock AI button for a selected picture').toBe(true);
  await pressSel(page, testInfo, u.dockAi);
  await page.waitForTimeout(1200);
  expect(await visible(page, u.dialog), 'AI dialog open').toBe(true);
  const d = await page.evaluate((u) => {
    const dl = document.querySelector(u.dialog);
    return { title: dl.querySelector('header b, .cv-aidlg-head strong')?.innerText.trim(), modes: [...dl.querySelectorAll('[data-m]')].map((m) => m.innerText.trim()), on: dl.querySelector('[data-m].is-on')?.innerText.trim() };
  }, u);
  expect(d.title).toBe('Nano Banana 3 AI');
  expect(d.modes).toEqual(['Cut out', 'Split into layers', 'Edit with words', 'Upscale to 4K']);
  expect(d.on, 'Cut out preselected').toBe('Cut out');
  const pic = await dialogShowsPicture(page);
  expect(pic.ok, `the selected picture is in the preview (red share ${pic.red})`).toBe(true);
  const draft = await shot(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await setupSelected(pp, testInfo, 'pimg'); await pressSel(pp, testInfo, UI.pimg.dockAi); await pp.waitForTimeout(1200); return shot(pp); });
  await compare(testInfo, 'AI-23-ai-dialog', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-23][AI-03][REG-031] image menu › Nano Banana 3 AI › Cut out opens the dialog for that picture', async ({ page }, testInfo) => {
  const { errors, inside } = await setupSelected(page, testInfo);
  const ok = await menuNano(page, testInfo, SUT, inside, 'Cut out');
  expect(ok, 'menu row Nano Banana 3 AI › Cut out found').toBe(true);
  expect(await visible(page, u.dialog), 'AI dialog open').toBe(true);
  const pic = await dialogShowsPicture(page);
  expect(pic.ok, 'the picture is in the preview').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[REG-100][REG-098] phone: select picture → dock AI opens the AI popup for it, inside the screen', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'phone/touch item');
  const { errors } = await setupSelected(page, testInfo);
  await pressSel(page, testInfo, u.dockAi);
  await page.waitForTimeout(1200);
  const dl = await box(page, u.dialog);
  expect(dl, 'AI popup open').not.toBeNull();
  expect((await dialogShowsPicture(page)).ok, 'for the selected picture').toBe(true);
  const vp = page.viewportSize();
  expect(dl.x >= -1 && dl.right <= vp.width + 1 && dl.y >= -1 && dl.bottom <= vp.height + 1, `popup inside the screen ${JSON.stringify(dl)}`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------- panel layout -------------------------------------

test('[AI-06][REG-007] panel mode buttons on one row; dialog modes on one row ≥ 561 px', async ({ page }, testInfo) => {
  const { errors } = await openPanelFromRail(page, testInfo);
  const ys = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().y)), u.panelModes);
  expect(ys.length, 'four modes').toBe(4);
  expect(Math.max(...ys) - Math.min(...ys), `modes on one row: ${ys}`).toBeLessThanOrEqual(2);
  const labels = await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), u.panelModes);
  expect(labels).toEqual(['Make or edit', 'Cut out', 'Split into layers', 'Upscale to 4K']);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-26][REG-007] panel height fits content, bottom button visible, phone max = canvas height', async ({ page, browser }, testInfo) => {
  const { errors } = await openPanelFromRail(page, testInfo);
  const p = await box(page, u.panel);
  expect(p, 'panel visible').not.toBeNull();
  const m = await page.evaluate((s) => { const e = document.querySelector(s); return { sh: e.scrollHeight, ch: e.clientHeight, maxH: getComputedStyle(e).maxHeight }; }, u.panel);
  const capped = m.sh > m.ch + 2;
  if (!capped) expect(p.h, 'height = content (no blank stretch)').toBeLessThanOrEqual(m.sh + 6);
  const vp = page.viewportSize();
  const cv = await canvasRect(page);
  if (NARROW(testInfo)) {
    expect(p.h, 'phone: max height ≤ canvas height').toBeLessThanOrEqual(Math.min(cv.h, vp.height) + 1);
    expect(p.w, 'phone: bottom sheet full width').toBeGreaterThanOrEqual(vp.width - 24);
  } else {
    expect(p.w, 'desktop: a card about 392 px wide, not the whole canvas').toBeLessThanOrEqual(420);
    expect(vp.width - p.right, 'anchored at the right edge').toBeLessThanOrEqual(40);
  }
  if (VPKEY(testInfo) !== '844x390') {
    const run = await box(page, u.panelRun);
    expect(run, 'run button rendered').not.toBeNull();
    expect(run.bottom <= Math.min(vp.height, p.bottom) + 1 && run.y >= p.y, `bottom button visible without scrolling: run ${JSON.stringify(run)} panel ${JSON.stringify(p)}`).toBe(true);
  }
  const draft = await shot(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openPanelFromRail(pp, testInfo, 'pimg'); return shot(pp); });
  await compare(testInfo, 'AI-26-ai-panel', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[REG-077] AI panel and dialog are not covered by the top toolbar', async ({ page }, testInfo) => {
  const { errors } = await openPanelFromRail(page, testInfo);
  const p = await box(page, u.panel), top = await box(page, u.top);
  expect(p).not.toBeNull();
  expect(intersects(p, top), `panel ${JSON.stringify(p)} vs top bar ${JSON.stringify(top)}`).toBe(false);
  await pressSel(page, testInfo, u.panelClose);
  const { inside } = await findImage(page);
  await press(page, testInfo, inside.x, inside.y);
  await page.waitForTimeout(400);
  if (await visible(page, u.dockAi)) {
    await pressSel(page, testInfo, u.dockAi);
    await page.waitForTimeout(1000);
    const d = await box(page, u.dialog);
    expect(d, 'dialog open').not.toBeNull();
    // the dialog is modal above everything: the top bar must not paint over it
    const topOver = await page.evaluate(([d, top]) => { if (!top) return false; const x = Math.max(d.x, top.x) + 4, y = Math.max(d.y, top.y) + 4; if (x > Math.min(d.right, top.right) || y > Math.min(d.bottom, top.bottom)) return false; const el = document.elementFromPoint(x, y); return !!(el && el.closest('.pc-top, .cv-zoom')); }, [d, await box(page, u.top)]);
    expect(topOver, 'top bar painted over the dialog').toBe(false);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-28][AI-11][REG-004] free-generation hint as pimg: grey 12.5 px bold, no background, next to the run button', async ({ page }, testInfo) => {
  const { errors } = await openPanelFromRail(page, testInfo);
  await page.waitForTimeout(1500); // quota call
  const f = await box(page, u.panelFree), run = await box(page, u.panelRun);
  expect(f, 'free hint visible').not.toBeNull();
  const css = await page.evaluate((s) => { const c = getComputedStyle(document.querySelector(s)); return { fs: parseFloat(c.fontSize), fw: +c.fontWeight, text: document.querySelector(s).innerText.trim(), color: c.color, bg: c.backgroundColor }; }, u.panelFree);
  testInfo.annotations.push({ type: 'free-hint', description: JSON.stringify(css) });
  expect(css.text, 'mentions free tries').toMatch(/free/i);
  // REG-004 decided 12-31: copy pimg (L3717-L3725, css 640): 12.5 px / 700, var(--ink2) #6B6283, no background
  expect(Math.abs(css.fs - 12.5), `font-size 12.5 px (got ${css.fs})`).toBeLessThanOrEqual(0.5);
  expect(css.fw, 'font-weight 700').toBe(700);
  expect(css.color, 'colour #6B6283 like pimg').toBe('rgb(107, 98, 131)');
  expect(css.bg, 'no background like pimg').toMatch(/^(transparent|rgba\(0, 0, 0, 0\))$/);
  expect(f.x >= run.right - 2 && overlapY(f, run) > 0, `hint right of the run button: hint ${JSON.stringify(f)} run ${JSON.stringify(run)}`).toBe(true);
  if (VPKEY(testInfo) !== '844x390') expect(f.bottom, 'visible without scrolling').toBeLessThanOrEqual(page.viewportSize().height);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-27][REG-098] phone: finger scroll inside the panel does not scroll the page; panel stays inside the canvas', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'real-touch item');
  const { errors } = await openPanelFromRail(page, testInfo);
  const p = await box(page, u.panel), cv = await canvasRect(page);
  expect(p.x >= cv.x - 2 && p.right <= cv.right + 2 && p.y >= cv.y - 2 && p.bottom <= cv.bottom + 2, `panel ${JSON.stringify(p)} inside canvas ${JSON.stringify(cv)}`).toBe(true);
  const s1 = await touchScrollIn(page, u.panel, 300);
  const s2 = await touchScrollIn(page, u.panel, 300); // past the end of the panel's own scroll
  const s3 = await touchScrollIn(page, u.panel, -600);
  expect(s1.after.win, 'page did not scroll (1)').toBe(s1.before.win);
  expect(s2.after.win, 'page did not scroll at the scroll end (2)').toBe(s2.before.win);
  expect(s3.after.win, 'page did not scroll back up (3)').toBe(s3.before.win);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-24][AI-07][AI-08] switching the panel to Cut out updates labels and button, no AI request', async ({ page }, testInfo) => {
  const { errors } = await openPanelFromRail(page, testInfo);
  const aiReq = [];
  page.on('request', (r) => { if (/\/ai\/|run|generate|nano/i.test(r.url()) && r.method() === 'POST') aiReq.push(r.url()); });
  const modes = await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' ').trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 }; }), u.panelModes);
  const cut = modes.find((m) => m.t === 'Cut out');
  expect(cut).toBeTruthy();
  await press(page, testInfo, cut.x, cut.y);
  await page.waitForTimeout(500);
  const run = await page.evaluate((s) => document.querySelector(s).innerText.replace(/[✦\s]+/g, ' ').trim(), u.panelRun);
  expect(run, 'run button says Cut out').toBe('Cut out');
  const txt = await page.evaluate((s) => document.querySelector(s).innerText, u.panel);
  expect(txt, 'one photo label').toMatch(/Your photo\b/);
  expect(aiReq, 'no AI request from switching modes').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-20] several job cards stack bottom-right ("processing" overlay)', async () => {
  test.skip(true, 'needs running Nano Banana jobs (spends credits); specced from source L3318-L3388 / css 554-577 only');
});

test('[AI-21][REG-068] Nano Banana result is placed to the right of the original (D4)', async () => {
  test.skip(true, 'cannot be checked without a generation; source L3390-L3415. The cutout path of REG-068 is tested in AI-33');
});

// ---------------------------------------------------------------- D2 one-click cutout ------------------------------

test('[AI-30][REG-062] one picture selected: first dock button is the local "Remove background"', async ({ page }, testInfo) => {
  test.skip(SUT === 'pimg', 'D2 is draft-only (pimg has no local cutout)');
  const { errors } = await setupSelected(page, testInfo);
  const info = await page.evaluate(() => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && !e.hidden;
    const grp = document.querySelector('#cv-dock .cv-grp[data-for="one"]');
    const btns = grp ? [...grp.querySelectorAll('button')].filter(vis) : [];
    const b = btns[0];
    return b ? { first: b.getAttribute('aria-label'), tip: b.getAttribute('data-tip'), label: (b.querySelector('.cv-lbl') || {}).innerText, badge: !!b.querySelector('.cv-newbadge:not([hidden])'), disabled: b.disabled } : null;
  });
  expect(info, 'selected-picture dock group').not.toBeNull();
  expect(info.first).toBe('Remove background');
  expect(info.tip).toBe('Remove background — runs on your device, nothing is uploaded');
  expect(info.badge, 'no New badge on the cutout button').toBe(false);
  expect(info.disabled).toBe(false);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-31][AI-32][AI-33][REG-062][REG-063][REG-068][REG-088] local cutout: job card, canvas stays interactive, result right of the kept original', async ({ page }, testInfo) => {
  test.skip(SUT === 'pimg', 'D2 is draft-only');
  test.skip(isTouch(testInfo), 'runs the large local model once, on the desktop project only');
  test.setTimeout(300_000);
  const { errors } = await setupSelected(page, testInfo, 'draft');
  const doc0 = await readout(page);
  await pressSel(page, testInfo, '#cv-sel-rmbg');
  // REG-062: the same job card as Nano Banana shows the processing state
  await expect(page.locator('#sba-cards')).toBeVisible({ timeout: 8000 });
  const card = await page.evaluate(() => { const c = document.querySelector('#sba-cards'); return { n: c.children.length, text: c.innerText.trim(), img: !!c.querySelector('img, canvas') }; });
  expect(card.n, 'one job card').toBeGreaterThanOrEqual(1);
  // REG-063: drag the original while the model runs; it must move
  const before = (await findImage(page)).marker;
  await mouseDrag(page, before.x + before.w * 3, before.y + before.h * 3, before.x + before.w * 3 - 80, before.y + before.h * 3 + 40, { steps: 10 });
  const stillBusy = await page.evaluate(() => { const c = document.querySelector('#sba-cards'); return !!(c && !c.hidden && /remov|load|work|process|cut/i.test(c.innerText) && !/done/i.test(c.innerText)); });
  const after = (await findImage(page)).marker;
  expect(Math.abs(after.x - before.x) > 30 || Math.abs(after.y - before.y) > 15, `picture moved during processing (busy=${stillBusy}) ${JSON.stringify(before)} → ${JSON.stringify(after)}`).toBe(true);
  if (!stillBusy) testInfo.annotations.push({ type: 'note', description: 'cutout finished before the drag ended; interactivity was checked after it' });
  // wait for the result: the doc readout says 2 images
  const t0 = Date.now(); let done = false, lastCard = '';
  while (Date.now() - t0 < 200_000) {
    const st = await page.evaluate(() => ({ two: /\b2 images\b/.test(document.body.innerText), card: (document.querySelector('#sba-cards')?.innerText || '').trim(), toast: [...document.querySelectorAll('#cv-toast, .sba-toast')].map((e) => e.innerText.trim()).join(' ') }));
    lastCard = st.card + ' | ' + st.toast;
    if (st.two) { done = true; break; }
    if (/fail|timed out|error/i.test(lastCard)) break;
    await page.waitForTimeout(2000);
  }
  expect(done, `cut-out finished and added (last card/toast: ${lastCard.slice(0, 200)})`).toBe(true);
  await page.waitForTimeout(800);
  const after2 = await readout(page);
  // REG-068/088: the document grew sideways only (result to the right, same top band), the original is still there
  expect(after2, 'doc readout').not.toBeNull();
  expect(after2.w, `document wider after the cut-out (${JSON.stringify(doc0)} → ${JSON.stringify(after2)})`).toBeGreaterThan(doc0.w + 100);
  expect(Math.abs(after2.h - doc0.h), 'document height unchanged: placed beside, not below/on top').toBeLessThanOrEqual(2);
  await fitView(page, testInfo);
  const orig = await findImage(page);
  expect(orig.marker.w, 'original (with its red corner marker) kept').toBeGreaterThan(2);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------- Q2 command box -----------------------------------

test('[AI-14] command box: placement above the dock, placeholder, max length 300', async ({ page, browser }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  const c = await box(page, u.cmdInput);
  expect(c, 'command box input visible with pictures on the canvas').not.toBeNull();
  const a = await page.locator(u.cmdInput).first().evaluate((i) => ({ ph: i.placeholder, ml: i.maxLength, al: i.getAttribute('aria-label'), ekh: i.getAttribute('enterkeyhint') }));
  expect(a.ph).toMatch(/^Tell .+ what to do, e\.g\. side by side, under 300 KB$/);
  expect(a.ml).toBe(300);
  expect(a.al).toMatch(/^Tell .+ what to do$/);
  const wrap = await box(page, u.cmd);
  const dock = await box(page, '.pc-dock, #cv-dock');
  const vp = page.viewportSize();
  if (dock) expect(wrap.bottom, 'above the dock').toBeLessThanOrEqual(dock.y + 2);
  if (!NARROW(testInfo)) { expect(Math.abs(wrap.x + wrap.w / 2 - vp.width / 2), 'centred').toBeLessThan(30); expect(wrap.w).toBeLessThanOrEqual(522); }
  else expect(wrap.w, 'phone: full width minus 8 px insets').toBeGreaterThanOrEqual(vp.width - 20);
  const draft = await shot(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await cmdSetup(pp, testInfo, 'pimg'); return shot(pp); });
  await compare(testInfo, 'AI-14-cmd-box', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-14] command box is hidden on an empty canvas', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  expect(await visible(page, u.cmdInput), 'no command box on an empty canvas').toBe(false);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-15][AI-16] "what it understood" preview for local commands', async ({ page, browser }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  const cases = [['stack', 'Stack'], ['side by side', 'Side by side'], ['3x3 grid', 'Grid with 3 columns'], ['white background', 'Background: White'], ['under 300 KB', 'under 300 KB → Download'], ['gap 20 and rounded corners', 'Gap 20 px → Rounded corners 32 px']];
  expect(await visible(page, u.cmdInput), 'command box present').toBe(true);
  for (const [line, want] of cases) {
    await typeCommand(page, testInfo, SUT, line);
    expect(await planText(page, SUT), `preview for "${line}"`).toBe(want);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  await typeCommand(page, testInfo, SUT, 'stack');
  const draft = await shot(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await cmdSetup(pp, testInfo, 'pimg'); await typeCommand(pp, testInfo, 'pimg', 'stack'); return shot(pp); });
  await compare(testInfo, 'AI-16-cmd-plan', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-17] forgery line is refused (preview and Enter), nothing changes', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  const MSG = /does not change names, numbers or other details on ID cards, passports or other official documents\.$/;
  expect(await typeCommand(page, testInfo, SUT, 'change the name on this passport'), 'command box present').toBe(true);
  expect(await planText(page, SUT)).toMatch(MSG);
  const l0 = await layoutDir(page);
  await page.keyboard.press('Enter');
  expect(await waitToast(page, MSG), 'refusal toast').toMatch(MSG);
  expect(await visible(page, u.panel), 'no Nano Banana panel').toBe(false);
  expect((await layoutDir(page)).dir, 'layout unchanged').toBe(l0.dir);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-18] unreadable line offers Nano Banana 3 in the preview (not submitted)', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  expect(await typeCommand(page, testInfo, SUT, 'zxqv blorp'), 'command box present').toBe(true);
  expect(await planText(page, SUT)).toBe('Not sure how to do that with the canvas tools. Press Enter to ask Nano Banana 3 instead.');
  await page.keyboard.press('Escape');
  expect(await planText(page, SUT), 'Esc clears').toBe('');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-19] "stack" + Enter stacks the pictures in one step; one undo restores', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  expect(await visible(page, u.cmdInput), 'command box present').toBe(true);
  const l0 = await layoutDir(page);
  expect(l0.dir, 'two pictures side by side after adding').toBe('row');
  await typeCommand(page, testInfo, SUT, 'stack');
  await page.keyboard.press('Enter');
  expect(await waitToast(page, /Done: Stack\./)).toMatch(/^Done: Stack\. Ctrl\+Z undoes it\.$/);
  await page.waitForTimeout(600);
  expect((await layoutDir(page)).dir, 'stacked').toBe('col');
  expect(await page.locator(u.cmdInput).first().inputValue(), 'input cleared').toBe('');
  await undo(page, testInfo);
  await fitView(page, testInfo);
  expect((await layoutDir(page)).dir, 'one undo restores side by side').toBe('row');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-19] "3x3 grid" + Enter: grid with 3 columns, one undo step', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  expect(await typeCommand(page, testInfo, SUT, 'stack'), 'command box present').toBe(true);
  await page.keyboard.press('Enter'); await page.waitForTimeout(800);
  expect((await layoutDir(page)).dir).toBe('col');
  await typeCommand(page, testInfo, SUT, '3x3 grid');
  await page.keyboard.press('Enter');
  expect(await waitToast(page, /Grid with 3 columns/)).toMatch(/^Done: Grid with 3 columns\. Ctrl\+Z undoes it\.$/);
  await page.waitForTimeout(600);
  expect((await layoutDir(page)).dir, 'two pictures in a 3-column grid sit in one row').toBe('row');
  await undo(page, testInfo);
  await fitView(page, testInfo);
  expect((await layoutDir(page)).dir, 'one undo goes back to the stack').toBe('col');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-19] "white background" + Enter sets the merge background (toast)', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  expect(await typeCommand(page, testInfo, SUT, 'white background'), 'command box present').toBe(true);
  await page.keyboard.press('Enter');
  expect(await waitToast(page, /Background: White/)).toMatch(/^Done: Background: White\. Ctrl\+Z undoes it\.$/);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[AI-19] "under 300 KB" + Enter downloads a file under 300 KB', async ({ page }, testInfo) => {
  const { errors } = await cmdSetup(page, testInfo);
  expect(await typeCommand(page, testInfo, SUT, 'under 300 KB'), 'command box present').toBe(true);
  const dl = page.waitForEvent('download', { timeout: 30000 });
  await page.keyboard.press('Enter');
  const d = await dl;
  const fs = await import('node:fs');
  const size = fs.statSync(await d.path()).size;
  expect(size, `downloaded ${d.suggestedFilename()} ${size} B`).toBeLessThanOrEqual(300 * 1024);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});
