import { recordConsole } from '../lib/console.mjs';
// Dock region: bottom dock in every state, top-right view bar, left rail, exports reached from the dock.
// Spec: spec/dock.md. Regression rows: REG-012 015 016 020 028 030 033 064 078 079.
// Real input only (mouse on desktop, CDP touch on touch projects). DOCK_SUT=pimg runs every assertion against pimg
// (sanity check of the assertions). Tests that check several spec rows of one screen use expect.soft, so one
// difference does not hide the others.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { attachCompare, pixelShare } from '../lib/compare.mjs';
import {
  SUT, UI, PIMG_DOCK, PIMG_TOP, PIMG_RAIL, expected, open, sidePage, press, vbox, pressSel, stateOf, findLight, deselect,
  goState, readBar, keys, dropD2, dockShot, magic, imageSize, revealDock, isTouch, FIX,
} from './helpers/dock.mjs';

test.setTimeout(240_000); // draft + pimg compare over a slow, shared link (other suites run at the same time)

const ui = UI[SUT];
const vpOf = (ti) => ti.project.use.viewport;
const SMALL = (ti) => vpOf(ti).width <= 720; // pimg phone breakpoint (max-width:720px)
const isPink = (r, g, b) => r > 200 && r - g > 70 && b > g + 15;
const isYellow = (r, g, b) => r > 200 && g > 150 && b < 110 && r - b > 120;
const soft = expect.soft;

/** Same steps on pimg in a second context; returns its value (null when pimg is unreachable or SUT is pimg). */
async function onPimg(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const { ctx, page } = await sidePage(browser, testInfo);
  try { return await steps(page); } catch (e) {
    testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
async function compare(testInfo, name, pimgBuf, draftBuf) { if (pimgBuf && draftBuf) await attachCompare(testInfo, name, pimgBuf, draftBuf); }
const stripH = (ti) => (SMALL(ti) ? 170 : 130);
async function dockVisible(page) {
  return page.evaluate((sel) => { const d = document.querySelector(sel); return !!(d && !d.hidden && d.getClientRects().length && getComputedStyle(d).display !== 'none' && getComputedStyle(d).visibility !== 'hidden'); }, ui.dock);
}
const toastText = (page) => page.evaluate(() => [...document.querySelectorAll('.pc-toast, #cv-toast')].map((t) => t.innerText).join(' '));

/** White pixels of the Download pill icon (22 × 22 svg box). */
async function iconMask(p, u) {
  const sel = u.download('one');
  const r = await p.evaluate((s) => { const e = document.querySelector(s + ' svg'); const b = e && e.getBoundingClientRect(); return b && b.width ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }, sel);
  if (!r) return null;
  const buf = await p.screenshot({ clip: r, scale: 'css' });
  const png = PNG.sync.read(buf);
  const m = []; for (let i = 0; i < png.width * png.height; i++) { const k = i * 4; m.push(png.data[k] > 225 && png.data[k + 1] > 225 && png.data[k + 2] > 225 ? 1 : 0); }
  return { m, w: png.width, h: png.height, buf };
}
/** Best overlap (IoU) of two masks over ±2 px shifts: same drawing, tolerant to half-pixel placement. */
function iou(a, b) {
  let best = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    let inter = 0, uni = 0;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const p = a.m[y * a.w + x], xx = x + dx, yy = y + dy;
      const q = xx >= 0 && yy >= 0 && xx < b.w && yy < b.h ? b.m[yy * b.w + xx] : 0;
      inter += p & q; uni += p | q;
    }
    best = Math.max(best, uni ? inter / uni : 0);
  }
  return best;
}

/** Read the active dock group, attach the pimg|draft dock strip, assert the control list. */
async function checkList(page, browser, testInfo, state, pimgExtra) {
  await revealDock(page, ui);
  await page.waitForTimeout(200);
  expect(await dockVisible(page), `dock visible in the ${state} state`).toBe(true);
  const bar = await readBar(page, ui.grp(state));
  const draftShot = await dockShot(page, stripH(testInfo));
  const ref = await onPimg(browser, testInfo, async (p) => {
    await goState(p, testInfo, 'pimg', state); await revealDock(p, UI.pimg); await p.waitForTimeout(300);
    const shot = await dockShot(p, stripH(testInfo));
    return { shot, extra: pimgExtra ? await pimgExtra(p) : null };
  });
  await compare(testInfo, `dock-${state}`, ref && ref.shot, draftShot);
  soft(dropD2(keys(bar)), `${state} dock: controls in order (tooltip text, or the label of a pill without tooltip)`).toEqual(expected(PIMG_DOCK[state], vpOf(testInfo).width));
  return { bar, ref };
}

// ------------------------------------------------------------------------------------------------- states

test('[DOCK-01][DOCK-02][DOCK-19] empty canvas: no dock · dock-none: tip + Select all (desktop) / hidden with the rail at the bottom (phone) · Select all → merge state', async ({ page, browser }, testInfo) => {
  const { errors } = await open(page, SUT, []);
  expect(await stateOf(page, ui)).toBe('empty');
  soft(await dockVisible(page), 'empty canvas: dock hidden (.pc[data-empty="1"] .pc-dock{display:none})').toBe(false);
  await page.locator(ui.fileInput).first().setInputFiles(['light-1200x800.png', 'dark-800x1200.png'].map(FIX));
  await page.waitForTimeout(2000);
  if (!isTouch(testInfo)) { await page.mouse.move(5, 300); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await deselect(page, testInfo, SUT), 'nothing selected').toBe(true);
  await page.waitForTimeout(2600);
  await revealDock(page, ui);
  const draftShot = await dockShot(page, stripH(testInfo));
  const ref = await onPimg(browser, testInfo, async (p) => { await goState(p, testInfo, 'pimg', 'none'); await revealDock(p, UI.pimg); return dockShot(p, stripH(testInfo)); });
  await compare(testInfo, 'dock-none', ref, draftShot);
  const { height: H } = vpOf(testInfo);
  if (SMALL(testInfo)) {
    soft(await dockVisible(page), 'phone: no dock while nothing is selected (.pc[data-sel=none] .pc-dock{display:none})').toBe(false);
    const rail = await readBar(page, ui.rail);
    expect(rail, 'rail visible').not.toBeNull();
    soft(rail.rect.w, 'phone rail is a horizontal strip').toBeGreaterThan(rail.rect.h);
    soft(Math.round(H - rail.rect.bottom), 'phone rail sits 12 px above the bottom').toBe(12);
  } else {
    const bar = await readBar(page, ui.grp('none'));
    expect(keys(bar), 'none dock').toEqual(expected(PIMG_DOCK.none, vpOf(testInfo).width));
    soft([bar.items[0].fontSize, bar.items[0].fontWeight], 'hint 13.5 px / 700').toEqual(['13.5px', '700']);
    // DOCK-19: the Select all pill selects every picture and hints at the layouts
    const sa = bar.items.find((c) => c !== '-' && c.text === 'Select all');
    await press(page, testInfo, sa.x + sa.w / 2, sa.y + sa.h / 2);
    await page.waitForTimeout(300);
    soft(await stateOf(page, ui), 'Select all → merge state').toBe('multi');
    await expect.poll(() => toastText(page), { message: 'toast after Select all', timeout: 4000 }).toContain('Now pick Side by side, Stack or Grid');
  }
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-03][DOCK-08][DOCK-09][DOCK-10][DOCK-20][REG-028][REG-033][REG-020][REG-078][REG-030] dock-one: buttons, order, tooltips, sizes, AI button, download icon', async ({ page, browser }, testInfo) => {
  const { errors, state } = await goState(page, testInfo, SUT, 'one');
  expect(state).toBe('one');
  const { bar, ref } = await checkList(page, browser, testInfo, 'one', (p) => iconMask(p, UI.pimg));
  const small = SMALL(testInfo), W = vpOf(testInfo).width;
  const btns = dropD2(bar.items).filter((c) => c !== '-');
  // DOCK-10 / REG-078: AI first (after the D2 cutout), label "AI" visible at every width, yellow
  soft(btns[0] && btns[0].k, 'first dock tool (after the D2 cutout button) is Nano Banana 3 AI').toMatch(/^Nano Banana 3 AI/);
  const ai = btns.find((c) => /^Nano Banana/.test(c.k));
  if (ai) {
    soft(ai.text, 'AI label not collapsed at this width').toBe('AI');
    soft(ai.fontSize, 'AI label size').toBe(small ? '12px' : '14px');
    soft(Number(ai.fontWeight), 'AI label weight 900').toBeGreaterThanOrEqual(900);
    const shot = await page.screenshot({ scale: 'css' });
    soft(pixelShare(shot, isYellow, { x: ai.x - 8, y: ai.y - 10, width: ai.w + 16, height: ai.h + 12 }), 'yellow in/around the dock AI button (pimg: yellow #FFD84D "New" chip text, ≈ 0.3 %; draft: yellow fill)').toBeGreaterThan(0.002);
  }
  // DOCK-08 / REG-020: 22 px icons, 42 px buttons (38 ≤720, the Save pill 46), Crop label 14/700, Download 17 px
  for (const c of btns) {
    soft(c.svg, `icon size of "${c.k}"`).toBe(22);
    soft(c.h, `height of "${c.k}"`).toBe(small ? (c.k === 'Save' || c.text === 'Save' ? 46 : 38) : 42);
    if (!c.text) soft(c.w, `width of icon button "${c.k}"`).toBeGreaterThanOrEqual(small ? 38 : 42);
  }
  if (W > 720) {
    const crop = btns.find((c) => /^Crop/.test(c.k));
    soft(crop && [crop.text, crop.fontSize, crop.fontWeight], 'Crop label').toEqual(['Crop', '14px', '700']);
    const dl = btns.find((c) => c.text === 'Download');
    soft(dl && dl.fontSize, 'Download pill text 17 px (pimg .pc button{font:inherit})').toBe('17px');
  }
  const xs = btns.map((c) => [c.x, c.x + c.w]);
  const gaps = xs.slice(1).map((r, i) => r[0] - xs[i][1]).filter((g) => g >= 0 && g < 12);
  soft(Math.min(...gaps), 'spacing between neighbouring dock buttons').toBe(small ? 2 : 4);
  soft(bar.items.filter((c) => c === '-').length, 'one separator (before Copy)').toBe(1);
  // DOCK-09: container
  const d = await page.evaluate((sel) => {
    const e = document.querySelector(sel), r = e.getBoundingClientRect(), cs = getComputedStyle(e), host = e.offsetParent || e.parentElement, hr = host.getBoundingClientRect();
    return { cx: r.x + r.width / 2, hcx: hr.x + hr.width / 2, bottomGap: hr.bottom - r.bottom, padding: cs.padding, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, minH: cs.minHeight };
  }, ui.dock);
  soft(Math.abs(d.cx - d.hcx), 'dock centred').toBeLessThanOrEqual(2);
  soft(Math.round(d.bottomGap), 'gap between the dock and the editor bottom').toBe(small ? 12 : 18);
  soft([d.padding, d.radius, d.minH, d.bg], 'padding, radius, min-height, background').toEqual([small ? '4px 6px' : '6px 8px', '20px', small ? '50px' : '58px', 'rgba(255, 255, 255, 0.92)']);
  // DOCK-20 / REG-030: the Download icon is pimg's arrow-into-tray, white, 22 px
  const mine = await iconMask(page, ui);
  soft(mine && [mine.w, mine.h], 'download icon 22 × 22').toEqual([22, 22]);
  const theirs = SUT === 'pimg' ? mine : ref && ref.extra;
  if (mine && theirs) {
    await compare(testInfo, 'dock-download-icon', theirs.buf, mine.buf);
    soft(iou(theirs, mine), 'white icon pixels overlap pimg (best IoU over ±2 px)').toBeGreaterThan(0.5);
  }
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-04][REG-028][REG-033] dock-multi (merge state): buttons, order and tooltips as pimg; no extra tools', async ({ page, browser }, testInfo) => {
  const { errors, state } = await goState(page, testInfo, SUT, 'multi');
  expect(state).toBe('multi');
  const { bar } = await checkList(page, browser, testInfo, 'multi');
  const on = bar.items.filter((c) => c !== '-' && /is-on|is-active/.test(c.cls));
  soft(on.map((c) => c.k), 'exactly one highlighted layout: Side by side (the default)').toEqual(['Side by side']);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-05][REG-028][REG-033] dock-board: buttons, order and tooltips as pimg', async ({ page, browser }, testInfo) => {
  const { errors, state } = await goState(page, testInfo, SUT, 'board');
  expect(state).toBe('board');
  await checkList(page, browser, testInfo, 'board');
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-06][REG-028][REG-033] dock-text: buttons, order and tooltips as pimg', async ({ page, browser }, testInfo) => {
  const { errors, state } = await goState(page, testInfo, SUT, 'text');
  expect(state).toBe('text');
  await checkList(page, browser, testInfo, 'text');
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-07] dock-crop: the image tools give way to the crop bar, Apply last', async ({ page, browser }, testInfo) => {
  const { errors, state } = await goState(page, testInfo, SUT, 'crop');
  expect(state).toBe('crop');
  await revealDock(page, ui);
  const draftShot = await dockShot(page, stripH(testInfo));
  const ref = await onPimg(browser, testInfo, async (p) => { await goState(p, testInfo, 'pimg', 'crop'); await revealDock(p, UI.pimg); return dockShot(p, stripH(testInfo)); });
  await compare(testInfo, 'dock-crop', ref, draftShot);
  // D3: the crop tool itself follows imglarger (spec/crop.md). 1:1 here: the image tools leave, Cancel + Apply show, Apply last
  soft(await readBar(page, ui.grp('one')), 'image toolbar hidden during crop').toBeNull();
  const bar = await readBar(page, ui.grp('crop'));
  expect(bar, 'crop bar visible').not.toBeNull();
  const k = keys(bar);
  soft(k.some((x) => /^Cancel/.test(x)), `Cancel in the crop bar: ${k.join(' · ')}`).toBe(true);
  soft(/^Apply/.test(k[k.length - 1]), 'Apply is the last control').toBe(true);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

// ------------------------------------------------------------------------------------------------- phone

test('[DOCK-12][DOCK-18][REG-079] phone: rail hides on selection; the dock Settings button opens and closes the image-edit sheet', async ({ page, browser }, testInfo) => {
  test.skip(!SMALL(testInfo), 'phone layout only: above 720 px pimg keeps the edit panel open beside the canvas and the rail at the left');
  const { errors, state } = await goState(page, testInfo, SUT, 'one');
  expect(state).toBe('one');
  soft(await readBar(page, ui.rail), 'rail hidden while an image is selected').toBeNull();
  soft(await page.evaluate(ui.panelSheetOpen), 'edit panel hidden right after selecting').toBe(false);
  const bar = await readBar(page, ui.grp('one'));
  const last = bar.items[bar.items.length - 1];
  expect(last.k, 'last dock button: Settings (title "Size and export settings")').toBe('Size and export settings');
  await press(page, testInfo, last.x + last.w / 2, last.y + last.h / 2);
  await page.waitForTimeout(500);
  const draftShot = await page.screenshot({ scale: 'css' });
  const ref = await onPimg(browser, testInfo, async (p) => { await goState(p, testInfo, 'pimg', 'one'); await pressSel(p, testInfo, UI.pimg.oneSettings); await p.waitForTimeout(500); return p.screenshot({ scale: 'css' }); });
  await compare(testInfo, 'dock-one-sheet', ref, draftShot);
  expect(await page.evaluate(ui.panelSheetOpen), 'edit sheet open after the dock button').toBe(true);
  await press(page, testInfo, last.x + last.w / 2, last.y + last.h / 2);
  await page.waitForTimeout(500);
  soft(await page.evaluate(ui.panelSheetOpen), 'second press closes it').toBe(false);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

// ------------------------------------------------------------------------------------------------- tooltips

test('[DOCK-13][REG-033] hovering a dock button shows the styled tooltip (text + key chip); pills without a title show none', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'tooltips are mouse-only (pointerover ignores touch, L1700)');
  const { errors } = await goState(page, testInfo, SUT, 'one');
  const bar = await readBar(page, ui.grp('one'));
  const btns = dropD2(bar.items).filter((c) => c !== '-');
  const want = PIMG_DOCK.one.filter((c) => c !== '-');
  const bad = [];
  for (const c of btns) {
    await page.mouse.move(c.x + c.w / 2, c.y - 80);
    await page.waitForTimeout(750); // > 700 ms away from a button: the next tooltip waits 350 ms again
    await page.mouse.move(c.x + c.w / 2, c.y + c.h / 2, { steps: 3 });
    await page.waitForTimeout(550);
    const t = await page.evaluate((tsel) => {
      const t = [...document.querySelectorAll(tsel)].find((x) => !x.hidden && x.getClientRects().length && getComputedStyle(x).opacity !== '0');
      if (!t) return null; const k = t.querySelector('kbd'), cs = getComputedStyle(t);
      return { main: [...t.childNodes].filter((n) => !(n.nodeType === 1 && n.tagName === 'KBD')).map((n) => n.textContent).join('').trim(), keys: k ? k.innerText.trim() : '', bg: cs.backgroundColor, fs: cs.fontSize, fw: cs.fontWeight, bottom: t.getBoundingClientRect().bottom };
    }, ui.tip);
    const w = want.find((x) => x.k === c.k || (x.pill && x.k === c.text));
    const m = w && !w.pill ? w.k.match(/^(.*?)\s*\(([^()]+)\)\s*$/) : null;
    // pimg tipText (L1684-1689): a trailing "(…)" that looks like keys becomes the key chip
    const exp = !w || w.pill ? null : m && /(Ctrl|Shift|Space|Del|Esc|Enter|Alt|⌘|^[A-Z0-9]$|^[A-Z] )/.test(m[2]) ? { main: m[1], keys: m[2] } : { main: w.k, keys: '' };
    const got = t ? { main: t.main, keys: t.keys } : null;
    if (JSON.stringify(got) !== JSON.stringify(exp)) bad.push(`${c.k}: want ${JSON.stringify(exp)} got ${JSON.stringify(got)}`);
    if (t && (t.bg !== 'rgb(45, 36, 69)' || t.fs !== '13px' || t.fw !== '800')) bad.push(`${c.k}: tooltip style ${t.bg} ${t.fs} ${t.fw}`);
    if (t && t.bottom > c.y - 4) bad.push(`${c.k}: tooltip not above the button`);
  }
  expect(bad, 'tooltips that differ from pimg').toEqual([]);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

// ------------------------------------------------------------------------------------------------- top bar + help + zoom

test('[DOCK-14][DOCK-15][DOCK-16][REG-012][REG-033] top-right bar: controls, position, disabled undo/redo, zoom buttons, Help opens the shortcuts popup', async ({ page, browser }, testInfo) => {
  const { errors } = await open(page, SUT, []);
  await page.evaluate(() => window.scrollTo(0, 0));
  const top = await readBar(page, ui.top);
  expect(top, 'top bar visible').not.toBeNull();
  const { width: W, height: H } = vpOf(testInfo);
  const clip = (r) => ({ x: Math.max(0, r.x - 10), y: Math.max(0, r.y - 10), width: Math.min(W - Math.max(0, r.x - 10), r.w + 20), height: r.h + 20 });
  const draftShot = await page.screenshot({ clip: clip(top.rect) });
  const ref = await onPimg(browser, testInfo, async (p) => { await open(p, 'pimg', []); await p.evaluate(() => window.scrollTo(0, 0)); return p.screenshot({ clip: clip((await readBar(p, UI.pimg.top)).rect) }); });
  await compare(testInfo, 'dock-topbar', ref, draftShot);
  const small = SMALL(testInfo);
  soft(keys(top).map((x) => (/^\d+%$/.test(x) ? 'Zoom to 100%' : x)), 'top bar controls in order').toEqual(expected(PIMG_TOP, W));
  if (small) {
    soft(Math.abs(top.rect.x - 12), 'phone: 12 px from the left').toBeLessThanOrEqual(1);
    soft(Math.abs(top.rect.y - 72), 'phone: 72 px from the top').toBeLessThanOrEqual(1);
  } else {
    soft(Math.abs(W - top.rect.right - 16), 'desktop: 16 px from the right').toBeLessThanOrEqual(1);
    soft(Math.abs(top.rect.y - 16), 'desktop: 16 px from the top').toBeLessThanOrEqual(1);
  }
  const btns = top.items.filter((c) => c !== '-');
  for (const c of btns.filter((x) => !/^Zoom to/.test(x.k))) soft([c.svg, c.h], `"${c.k}": 22 px icon, ${small ? 38 : 42} px button`).toEqual([22, small ? 38 : 42]);
  const zoom = btns.find((c) => /^Zoom to/.test(c.k));
  soft(zoom && [zoom.h, zoom.fontSize], 'zoom % chip').toEqual(small ? [32, '16.5px'] : [34, '17px']); // measured on pimg: .pc button{font:inherit} wins over .pc-zoom's 13 / 12.5 px
  // DOCK-16: no history on an empty canvas → Undo / Redo disabled (opacity .35)
  const ur = await page.evaluate((s) => [...document.querySelectorAll(s + ' button')].filter((x) => /^(Undo|Redo)/.test(x.getAttribute('data-tip') || x.getAttribute('title') || '')).map((b) => [b.disabled, getComputedStyle(b).opacity]), ui.top.split(',')[0]);
  soft(ur, 'Undo and Redo disabled, opacity .35').toEqual([[true, '0.35'], [true, '0.35']]);
  const pct = async () => Number((await page.evaluate((s) => document.querySelector(s).innerText, ui.zoomVal)).replace(/\D/g, ''));
  const at = (k) => { const c = btns.find((x) => x.k === k); return c ? [c.x + c.w / 2, c.y + c.h / 2] : null; };
  if (!small) {
    const z0 = await pct();
    await press(page, testInfo, ...at('Zoom in')); await page.waitForTimeout(300);
    const z1 = await pct();
    soft(Math.abs(z1 - z0 * 1.25), `zoom in ×1.25: ${z0}% → ${z1}%`).toBeLessThanOrEqual(1.5);
    await press(page, testInfo, ...at('Zoom out')); await page.waitForTimeout(300);
    soft(Math.abs((await pct()) - z0), 'zoom out ×0.8 back').toBeLessThanOrEqual(1.5);
  }
  const zc = at('Zoom to 100%');
  if (zc) { await press(page, testInfo, ...zc); await page.waitForTimeout(300); soft(await pct(), 'zoom chip → 100%').toBe(100); }
  // DOCK-15 / REG-012: Help (?) far right opens the shortcuts popup (desktop + landscape; pc-hide-s on phones)
  if (!small) {
    const last = btns[btns.length - 1];
    soft(last.k, 'far-right control is Help ("Shortcuts")').toBe('Shortcuts');
    const helpOpen = () => page.evaluate((s) => !![...document.querySelectorAll(s)].find((e) => !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none'), ui.help);
    soft(await helpOpen(), 'popup closed at start').toBe(false);
    await press(page, testInfo, last.x + last.w / 2, last.y + last.h / 2);
    await page.waitForTimeout(400);
    expect(await helpOpen(), 'shortcuts popup open after Help').toBe(true);
    soft(await page.evaluate((s) => [...document.querySelectorAll(s)].find((e) => e.getClientRects().length)?.innerText || '', ui.help), 'popup lists shortcuts').toMatch(/Ctrl|⌘/);
    await press(page, testInfo, 30, H - 30); // the backdrop (L1432)
    await page.waitForTimeout(400);
    soft(await helpOpen(), 'backdrop click closes the popup').toBe(false);
  }
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

// ------------------------------------------------------------------------------------------------- left rail

test('[DOCK-17][DOCK-11][REG-033][REG-078] left rail: tools, order, tooltips, placement; AI button yellow with no pink line', async ({ page, browser }, testInfo) => {
  const { errors } = await goState(page, testInfo, SUT, 'none');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const rail = await readBar(page, ui.rail);
  expect(rail, 'rail visible').not.toBeNull();
  if (isTouch(testInfo)) { // DOCK-13: tooltips are mouse-only; the taps that deselected must not leave one over the rail
    const tip = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((t) => !t.hidden && t.getClientRects().length && getComputedStyle(t).display !== 'none' && getComputedStyle(t).opacity !== '0').map((t) => t.innerText).join(' | '), ui.tip);
    soft(tip, 'no tooltip after touch input').toBe('');
  }
  const { width: W, height: H } = vpOf(testInfo);
  const clip = (r) => ({ x: Math.max(0, r.x - 10), y: Math.max(0, r.y - 10), width: Math.min(W - Math.max(0, r.x - 10), r.w + 20), height: Math.min(H - Math.max(0, r.y - 10), r.h + 20) });
  const draftShot = await page.screenshot({ clip: clip(rail.rect) });
  const ref = await onPimg(browser, testInfo, async (p) => { await goState(p, testInfo, 'pimg', 'none'); await p.evaluate(() => window.scrollTo(0, 0)); return p.screenshot({ clip: clip((await readBar(p, UI.pimg.rail)).rect) }); });
  await compare(testInfo, 'dock-rail', ref, draftShot);
  soft(keys(rail), 'rail controls in order').toEqual(expected(PIMG_RAIL, W, { rail: true }));
  const small = SMALL(testInfo);
  const btns = rail.items.filter((c) => c !== '-');
  for (const c of btns) soft([c.svg, c.h], `"${c.k}": 22 px icon, ${small ? 38 : 42} px button`).toEqual([22, small ? 38 : 42]);
  if (small) {
    soft(rail.rect.w > rail.rect.h, 'phone: horizontal strip').toBe(true);
    soft(Math.round(H - rail.rect.bottom), 'phone: 12 px above the bottom').toBe(12);
  } else {
    soft(rail.rect.h > rail.rect.w, 'vertical').toBe(true);
    soft(Math.abs(rail.rect.x - 16), '16 px from the left').toBeLessThanOrEqual(1);
  }
  const add = btns.find((c) => /^Add images/.test(c.k));
  soft(add && add.color, 'Add images: white icon on the filled brand button (pimg pink #D92D66, draft blue: D1)').toBe('rgb(255, 255, 255)');
  // DOCK-11 / REG-078: AI = yellow gradient, ink icon, label "AI", no pink line
  const ai = btns.find((c) => /^Nano Banana/.test(c.k));
  expect(ai, 'rail AI button').toBeTruthy();
  soft(ai.bg, 'yellow gradient #FFD84D → #F5B301').toMatch(/linear-gradient\(rgb\(255, 216, 77\), rgb\(245, 179, 1\)\)/);
  soft(ai.color, 'ink icon').toBe('rgb(45, 36, 69)');
  soft(ai.text, 'rail AI shows the "AI" label under the icon').toBe('AI');
  const shot = await page.screenshot({ scale: 'css' });
  const band = { x: ai.x - 2, y: ai.y - 4, width: ai.w + 4, height: ai.h + 8 };
  soft(pixelShare(shot, isPink, band), 'no pink pixels on/around the rail AI button').toBeLessThan(0.002);
  soft(pixelShare(shot, isYellow, band), 'rail AI button reads yellow').toBeGreaterThan(0.3);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

// ------------------------------------------------------------------------------------------------- exports

const DL_DIR = path.join(process.cwd(), 'out', 'dock-fixtures');
/** A JPG photo with the light fixture's red corner marker (so findLight can locate it), made by the browser itself. */
async function jpgFixture(page) {
  fs.mkdirSync(DL_DIR, { recursive: true });
  const f = path.join(DL_DIR, 'photo-1000x700.jpg');
  if (fs.existsSync(f)) return f;
  const b64 = await page.evaluate(async () => {
    const c = new OffscreenCanvas(1000, 700), g = c.getContext('2d');
    g.fillStyle = 'rgb(225,235,250)'; g.fillRect(0, 0, 1000, 700);
    g.fillStyle = 'rgb(230,60,60)'; g.fillRect(0, 0, 100, 105);
    g.fillStyle = 'rgb(60,140,90)'; g.fillRect(400, 300, 300, 200);
    const bl = await c.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
    const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s);
  });
  fs.writeFileSync(f + '.tmp', Buffer.from(b64, 'base64')); fs.renameSync(f + '.tmp', f);
  return f;
}
/** Make sure the export format chips are reachable (phone: open the edit sheet with the dock Settings button). */
async function showExport(page, testInfo, state) {
  if (SMALL(testInfo) && !(await page.evaluate(ui.panelSheetOpen))) {
    const bar = await readBar(page, ui.grp(state));
    const s = bar.items[bar.items.length - 1];
    await press(page, testInfo, s.x + s.w / 2, s.y + s.h / 2);
    await page.waitForTimeout(500);
  }
}
async function pickFormat(page, testInfo, state, fmt) {
  await showExport(page, testInfo, state);
  const sel = ui.fmt(fmt);
  await page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); e && e.scrollIntoView({ block: 'center' }); }, sel);
  await page.waitForTimeout(200);
  await pressSel(page, testInfo, sel);
  await page.waitForTimeout(300);
}
/** Press the dock download control and return { name, buf }. Handles pimg's phone "Your picture is ready" sheet. */
async function dockDownload(page, testInfo, state) {
  await revealDock(page, ui);
  const dl = page.waitForEvent('download', { timeout: 45_000 });
  await pressSel(page, testInfo, ui.download(state));
  let d = await Promise.race([dl, page.waitForTimeout(5000).then(() => null)]);
  if (!d) { // a save sheet instead of a direct download (pimg on share-capable phones, L728-751)
    const f = page.getByRole('button', { name: /^Download file$/ });
    if (await f.count()) { await f.first().scrollIntoViewIfNeeded().catch(() => {}); const b = await f.first().boundingBox(); await press(page, testInfo, b.x + b.width / 2, b.y + b.height / 2); }
    d = await dl;
  }
  const p = await d.path();
  return { name: d.suggestedFilename(), buf: fs.readFileSync(p) };
}
async function selectLight(page, testInfo) {
  for (let i = 0; i < 4 && (await stateOf(page, ui)) !== 'one'; i++) {
    const f = await findLight(page);
    if (f) await press(page, testInfo, f.inside.x, f.inside.y);
    await page.waitForTimeout(f ? 400 : 1200);
  }
}

test('[DOCK-21][REG-015] upload a JPG, export as PNG: the downloaded file is a PNG (name and bytes)', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, []);
  const jpg = await jpgFixture(page);
  await page.locator(ui.fileInput).first().setInputFiles(jpg);
  await page.waitForTimeout(2000);
  if (!isTouch(testInfo)) { await page.mouse.move(5, 300); await page.keyboard.press('v'); }
  await selectLight(page, testInfo);
  expect(await stateOf(page, ui)).toBe('one');
  await pickFormat(page, testInfo, 'one', 'jpg'); // go through JPG first so PNG is a real change of format
  await pickFormat(page, testInfo, 'one', 'png');
  const { name, buf } = await dockDownload(page, testInfo, 'one');
  expect(name, 'suggested file name ends in .png').toMatch(/\.png$/i);
  expect(magic(buf), 'file bytes are PNG').toBe('png');
  expect(imageSize(buf), 'full size').toEqual({ w: 1000, h: 700 });
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-22][REG-016] export PDF from the dock: file is a PDF, the button returns to idle, the UI stays usable', async ({ page }, testInfo) => {
  const { errors } = await goState(page, testInfo, SUT, 'one');
  await pickFormat(page, testInfo, 'one', 'pdf');
  await revealDock(page, ui);
  const before = await page.evaluate((s) => { const e = document.querySelector(s); return { text: e.innerText, dis: e.disabled }; }, ui.download('one'));
  const first = await dockDownload(page, testInfo, 'one');
  expect(first.name, 'suggested name .pdf').toMatch(/\.pdf$/i);
  expect(magic(first.buf), 'bytes are a PDF').toBe('pdf');
  await page.waitForTimeout(1500);
  const after = await page.evaluate((s) => { const e = document.querySelector(s); return { text: e.innerText, dis: e.disabled, busy: e.getAttribute('aria-busy') === 'true' || /loading|busy|spin/i.test(e.className) || !!e.querySelector('[class*=spin],[class*=load]') }; }, ui.download('one'));
  expect(after, 'download button back to idle').toEqual({ ...before, busy: false });
  // still usable: a second export works
  const second = await dockDownload(page, testInfo, 'one');
  expect(magic(second.buf), 'second export works').toBe('pdf');
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-23][DOCK-25][REG-064] Download (and Copy) export only the selected image, not every picture on the canvas', async ({ page }, testInfo) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const { errors } = await open(page, SUT, ['light-1200x800.png', 'dark-800x1200.png']);
  if (!isTouch(testInfo)) { await page.mouse.move(5, 300); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await selectLight(page, testInfo);
  expect(await stateOf(page, ui)).toBe('one');
  const { name, buf } = await dockDownload(page, testInfo, 'one');
  expect(magic(buf)).toBe('png');
  soft(imageSize(buf), `only the selected 1200 × 800 picture (${name})`).toEqual({ w: 1200, h: 800 });
  // DOCK-25: Copy copies the same selection as PNG and confirms with a toast (copyCanvas, L796-806)
  await pressSel(page, testInfo, ui.copy('one'));
  await expect.poll(() => toastText(page), { message: 'copy toast', timeout: 5000 }).toMatch(/Copied 1200 × 800 PNG/);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});

test('[DOCK-24][REG-064] Merge & download merges only the selected pictures', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'Shift-click multi-select is the desktop path; phones are covered by DOCK-23');
  const { errors } = await open(page, SUT, ['light-1200x800.png', 'dark-800x1200.png', 'mid-900x900.png']);
  await page.mouse.move(5, 300); await page.keyboard.press('v');
  await page.evaluate(() => window.scrollTo(0, 0));
  // all three: Select all → Merge & download
  await pressSel(page, testInfo, ui.railSelectAll).catch(async () => { await page.keyboard.press('Control+a'); });
  await page.waitForTimeout(500);
  expect(await stateOf(page, ui)).toBe('multi');
  const all = await dockDownload(page, testInfo, 'multi');
  // two of three: click empty canvas, click the light picture, Shift-click the dark one
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const f = await findLight(page);
  const shot = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < shot.height; y++) for (let x = 100; x < shot.width; x++) { const i = (y * shot.width + x) * 4; if (shot.data[i] < 50 && shot.data[i + 1] < 50 && shot.data[i + 2] < 60) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
  expect(x1 > 0 && f, 'both pictures on screen').toBeTruthy();
  await page.mouse.click(f.inside.x, f.inside.y); await page.waitForTimeout(200);
  await page.keyboard.down('Shift'); await page.mouse.click((x0 + x1) / 2, (y0 + y1) / 2); await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  expect(await stateOf(page, ui), 'two pictures selected').toBe('multi');
  const two = await dockDownload(page, testInfo, 'multi');
  const a = imageSize(all.buf), b = imageSize(two.buf);
  expect(a && b, 'both downloads are images').toBeTruthy();
  expect(b.w * b.h, `2-picture merge ${b.w}×${b.h} is smaller than the 3-picture merge ${a.w}×${a.h}`).toBeLessThan(a.w * a.h);
  expect(recordConsole(errors), 'console errors').toEqual([]);
});
