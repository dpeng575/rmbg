import { recordConsole } from '../lib/console.mjs';
// Popup region: size presets popup (crop › Sizes), Done popup (batch results), "Adjust each picture" (batch crop step),
// Shortcuts popup (top-right Help). Spec: spec/popup.md. Regression rows: REG-003 021 024 034.
// Real input only. POPUP_SUT=pimg runs every assertion against pimg as a sanity check (compares are skipped then).
// Downloads triggered here are local files only (no AI, no paid feature).
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { attachCompare } from '../lib/compare.mjs';
import { isTouch, tap } from '../lib/input.mjs';
import { grab, blob, isRed } from './helpers/board.mjs';
import * as H from './helpers/popup.mjs';

const { P, SUT } = H;
test.setTimeout(360_000); // pimg's home page sometimes needs >60 s to reach networkidle on this link

const vp = (ti) => ti.project.use.viewport;
const small = (ti) => vp(ti).width <= 720; // pimg phone layout (max-width:720px)
const land = (ti) => vp(ti).height < 500; // 844x390: pimg's editor box is taller than the screen
const PIMG_LAND = 'pimg sanity: at 844x390 pimg\'s editor is taller than the screen, so its popups run past the screen edge; the scope requires them inside';
const gate = (errors) => recordConsole(SUT === 'pimg' ? [] : errors);
const shot = (page) => page.screenshot({ scale: 'css' });

/** pimg reference run in a second context of the same browser (null when POPUP_SUT=pimg or pimg fails). */
async function pimgSide(browser, ti, steps) {
  if (SUT === 'pimg') return null;
  const ctx = await browser.newContext({ ...ti.project.use });
  try { return await steps(await ctx.newPage()); } catch (e) {
    ti.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
async function compare(ti, name, ref, mine) { if (ref && mine) await attachCompare(ti, name, ref, mine); }

// English preset list of pimg (L1788-L1826 without the zh/ja/ko rows, L1827 filter).
const GROUPS = ['Social media', 'Photos & print', 'Web & devices'];
const PRESET_COUNT = 22;
const SHORTCUTS = [ // index.html L420-L431
  ['Ctrl V', 'Paste an image'], ['Ctrl C', 'Copy selection as one image'], ['Ctrl A', 'Select all images'],
  ['Shift + click / drag', 'Pick several images'], ['Space + drag', 'Pan the canvas'], ['Ctrl + scroll / pinch', 'Zoom'],
  ['C or double-click', 'Crop'], ['Shift + corner drag', 'Resize freely'], ['Arrow keys', 'Nudge (Shift = 10px)'],
  ['Ctrl Z', 'Undo'], ['Del', 'Delete'],
];
const norm = (s) => s.replace(/\s+/g, ' ').trim();

async function names(page) {
  return page.evaluate(() => [...document.querySelectorAll('.pc-pi b, .cv-presetcard .cv-preset-name')].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim()));
}
async function typeSearch(page, ti, text) {
  await H.pressEl(page, ti, page.locator(P.psearch));
  await page.keyboard.press('Control+A').catch(() => {});
  await page.keyboard.type(text, { delay: 30 });
  await page.waitForTimeout(400);
}
async function inside(page, sel) {
  const r = await H.rect(page, sel), { width: W, height: Hh } = page.viewportSize();
  return { r, ok: !!r && r.x >= -0.5 && r.y >= -0.5 && r.r <= W + 0.5 && r.b <= Hh + 0.5 };
}
/** A point on the backdrop of an open popup, away from its card. */
async function backdropPoint(page, cardSel) {
  const c = await H.rect(page, cardSel), { width: W, height: Hh } = page.viewportSize();
  if (c.y > 40) return { x: Math.round(W / 2), y: Math.round(c.y / 2) };
  if (Hh - c.b > 40) return { x: Math.round(W / 2), y: Math.round((c.b + Hh) / 2) };
  if (c.x > 24) return { x: Math.round(c.x / 2), y: Math.round(Hh / 2) };
  return { x: Math.round((c.r + W) / 2), y: Math.round(Hh / 2) };
}
/** Hit-test: the element on top at the centre of `sel` belongs to it (reachable, not covered). */
async function onTopSel(page, sel) {
  return page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return false; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === e || e.contains(t)); }, sel.replace(/:visible/g, ''));
}
/** n copies of the fixtures under distinct names (pimg/draft both accept repeated pictures). */
function manyImages(n) {
  const dir = path.join(process.cwd(), 'out', 'popup-fx');
  fs.mkdirSync(dir, { recursive: true });
  const src = ['light-1200x800.png', 'dark-800x1200.png', 'mid-900x900.png'];
  return Array.from({ length: n }, (_, i) => {
    const f = path.join(dir, `pic-${String(i + 1).padStart(2, '0')}.png`);
    if (!fs.existsSync(f)) fs.copyFileSync(path.join(process.cwd(), 'fixtures', src[i % 3]), f);
    return path.relative(path.join(process.cwd(), 'fixtures'), f);
  });
}
const hidesPopup = (page, sel) => H.waitVisible(page, sel, false, 3000);

// =============================================== size presets popup ===============================================

test('[POPUP-01] Sizes chip opens "Crop to a size" with the search box on top', async ({ page, browser }, ti) => {
  const refP = pimgSide(browser, ti, async (pp) => { await H.openPresetsPopup(pp, ti, 'pimg'); return shot(pp); });
  const { errors } = await H.openPresetsPopup(page, ti);
  expect(norm(await page.locator(P.presetsTitle).first().innerText())).toBe('Crop to a size');
  const s = page.locator(P.psearch).first();
  expect(await s.getAttribute('placeholder')).toBe('Search: instagram, passport, 4k…');
  expect(await s.getAttribute('aria-label')).toBe('Search sizes');
  expect(await s.getAttribute('type')).toBe('search');
  const sr = await H.rect(page, P.psearch), lr = await H.rect(page, P.plist), tr = await H.rect(page, P.presetsTitle);
  expect(sr.b, 'search sits above the list').toBeLessThanOrEqual(lr.y + 1);
  expect(Math.abs((sr.y + sr.h / 2) - (tr.y + tr.h / 2)), 'title and search share one header row').toBeLessThan(10);
  const focused = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('.pc-psearch, #cv-psearch'));
  // L1846: the search is focused on mouse devices only (no keyboard popping up on a phone)
  expect(focused, isTouch(ti) ? 'search not auto-focused on touch' : 'search auto-focused on mouse devices').toBe(!isTouch(ti));
  await compare(ti, 'POPUP-01-presets-open', await refP, await shot(page));
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-02][REG-021] presets popup: two columns, groups in pimg order, 22 sizes with name, size and shape', async ({ page }, ti) => {
  const { errors } = await H.openPresetsPopup(page, ti);
  const heads = await page.evaluate(() => [...document.querySelectorAll('.pc-pg, .cv-pgroup')].map((e) => e.textContent.trim()));
  expect(heads.map((h) => h.toLowerCase())).toEqual(GROUPS.map((g) => g.toLowerCase()));
  const hs = await H.css(page, P.pgroup, ['text-transform', 'font-size', 'font-weight']);
  expect(hs['text-transform'], 'group headings uppercase').toBe('uppercase');
  expect((await names(page)).length).toBe(PRESET_COUNT);
  // two columns at every width (desktop: minmax(205px,1fr) in a 560 px card; ≤720: 1fr 1fr)
  const cols = await page.evaluate(() => [...document.querySelectorAll('.pc-pgrid, .cv-pgrid')].map((g) => new Set([...g.children].filter((c) => c.getClientRects().length).map((c) => Math.round(c.getBoundingClientRect().x))).size));
  expect(cols, 'columns per group').toEqual(GROUPS.map(() => 2));
  const first = await page.evaluate(() => { const b = document.querySelector('.pc-pi, .cv-presetcard'); const ic = b.querySelector('i, .cv-preset-shape').getBoundingClientRect(); return { t: b.innerText.replace(/\s+/g, ' ').trim(), iw: ic.width, ih: ic.height }; });
  expect(first.t).toBe('Instagram post, square 1080 × 1080');
  expect(Math.abs(first.iw - first.ih), 'square preset has a square shape icon').toBeLessThan(2);
  const story = await page.evaluate(() => { const b = [...document.querySelectorAll('.pc-pi, .cv-presetcard')].find((x) => /TikTok story/.test(x.innerText)); const ic = b.querySelector('i, .cv-preset-shape').getBoundingClientRect(); return ic.height / ic.width; });
  expect(story, 'story icon is 9:16 tall').toBeGreaterThan(1.5);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-03] presets search filters as you type; no match shows the hint', async ({ page }, ti) => {
  const { errors } = await H.openPresetsPopup(page, ti);
  await typeSearch(page, ti, 'passport');
  expect(await names(page)).toEqual(['Passport photo 2 × 2 in (US)', 'ID photo 35 × 45 mm']);
  await typeSearch(page, ti, '1080');
  expect(await names(page)).toEqual(['Instagram post, square', 'Instagram post, portrait', 'Instagram / TikTok story', 'Full HD wallpaper', 'Blog / website hero']);
  await typeSearch(page, ti, 'zzz');
  expect(await names(page)).toEqual([]);
  expect(norm(await page.locator(P.plist).first().innerText())).toBe('No size matches. Try “square”, “story” or a number like 1080.');
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-04] choosing a preset closes the popup and the Sizes chip shows the size', async ({ page }, ti) => {
  const { errors } = await H.openPresetsPopup(page, ti);
  const item = page.locator(P.pitem).filter({ hasText: 'Instagram post, square' });
  await H.pressEl(page, ti, item);
  expect(await hidesPopup(page, P.presets), 'popup closes after a pick').toBe(true);
  await expect(page.locator(P.sizes).first()).toContainText(/1080\s*×\s*1080/);
  // reopening marks the chosen one
  await H.pressEl(page, ti, page.locator(P.sizes));
  await H.need(page, P.presets, 'Size presets popup (reopened)');
  const on = await page.evaluate(() => { const b = [...document.querySelectorAll('.pc-pi.is-on, .cv-presetcard.is-on, .cv-presetcard.is-active, .cv-presetcard[aria-pressed="true"]')]; return b.map((x) => x.innerText.split('\n')[0].trim()); });
  expect(on, 'the chosen preset is marked').toEqual(['Instagram post, square']);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-05] a preset larger than the picture warns that it will be enlarged; Enter picks the first match', async ({ page }, ti) => {
  test.skip(isTouch(ti), 'Enter in the search box is a keyboard path (desktop)');
  const { errors } = await H.openPresetsPopup(page, ti);
  await typeSearch(page, ti, '4k');
  await page.keyboard.press('Enter');
  expect(await hidesPopup(page, P.presets), 'Enter picks the first result and closes').toBe(true);
  await expect(page.locator(P.sizes).first()).toContainText(/3840\s*×\s*2160/);
  const t = await page.evaluate(() => { const e = document.querySelector('.pc-toast, #cv-toast'); return e ? e.innerText.trim() : ''; });
  expect(t).toBe('This picture is smaller than 3840 × 2160, so it will be enlarged.');
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-06] presets popup closes with Esc, a press outside, or the Sizes chip again; crop mode stays', async ({ page }, ti) => {
  const { errors } = await H.openPresetsPopup(page, ti);
  // chip toggles (L1428)
  await H.pressEl(page, ti, page.locator(P.sizes));
  expect(await hidesPopup(page, P.presets), 'Sizes chip closes it again').toBe(true);
  await H.pressEl(page, ti, page.locator(P.sizes));
  await H.need(page, P.presets, 'presets popup (reopen)');
  // press outside (L1868: capture-phase pointerdown outside the box)
  const c = await H.rect(page, P.presets);
  await H.press(page, ti, Math.round(vp(ti).width / 2), Math.max(150, Math.round(c.y - 40)));
  expect(await hidesPopup(page, P.presets), 'press outside closes').toBe(true);
  await expect(page.locator(P.sizes).first(), 'still in crop mode').toBeVisible();
  if (!isTouch(ti)) {
    await H.pressEl(page, ti, page.locator(P.sizes));
    await H.need(page, P.presets, 'presets popup (reopen)');
    await page.keyboard.press('Escape');
    expect(await hidesPopup(page, P.presets), 'Esc closes').toBe(true);
    await expect(page.locator(P.sizes).first(), 'Esc closed only the popup, crop mode stays').toBeVisible();
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-07][REG-003] presets popup: placement above the dock, list scrolls under a pinned header', async ({ page }, ti) => {
  const { errors } = await H.openPresetsPopup(page, ti);
  const { width: W, height: Hh } = vp(ti);
  const c = await H.rect(page, P.presets);
  expect(Math.abs(c.x + c.w / 2 - W / 2), 'centred horizontally').toBeLessThan(3);
  expect(Math.abs(c.w - Math.min(560, W - 24)), 'width min(560px, 100% - 24px)').toBeLessThan(3);
  if (!land(ti)) { // the % refer to the editor box, which equals the screen at 1440x900 and 390x844 only
    expect(c.h, 'max-height min(460px, 100% - 180px)').toBeLessThanOrEqual(Math.min(460, Hh - 180) + 2);
    expect(Math.abs(Hh - c.b - (small(ti) ? 70 : 84)), `bottom gap ${Hh - c.b}px`).toBeLessThan(4);
  }
  const t0 = await H.rect(page, P.presetsTitle), s0 = await H.rect(page, P.psearch), l = await H.rect(page, P.plist);
  await H.scrollAt(page, ti, l.x + l.w / 2, l.y + Math.min(l.h - 10, 120), 300);
  const st = await page.evaluate(() => { const e = [...document.querySelectorAll('.pc-plist, #cv-presets-grid')].find((x) => x.getClientRects().length); return e.scrollTop; });
  expect(st, 'the list itself scrolls').toBeGreaterThan(20);
  const t1 = await H.rect(page, P.presetsTitle), s1 = await H.rect(page, P.psearch);
  expect(Math.abs(t1.y - t0.y) + Math.abs(s1.y - s0.y), 'title + search stay pinned').toBeLessThan(1);
  expect(await onTopSel(page, P.psearch), 'search is not covered by scrolled items').toBe(true);
  expect(gate(errors), 'console errors').toEqual([]);
});

// ==================================================== Done popup ====================================================

test('[POPUP-10] Process opens the "Done!" popup: summary, one row per picture, ZIP / One by one / Put on canvas', async ({ page, browser }, ti) => {
  const refP = pimgSide(browser, ti, async (pp) => { await H.openDonePopup(pp, ti, 'pimg'); return shot(pp); });
  const { errors } = await H.openDonePopup(page, ti);
  expect(norm(await page.locator(P.doneTitle).first().innerText())).toBe('Done!');
  const card = page.locator(P.doneCard).first();
  expect(await card.getAttribute('role').catch(() => null), 'card is a dialog').toBe('dialog');
  const sum = norm(await page.locator(P.doneSum).first().innerText());
  expect(sum).toMatch(/^2 pictures · \d+ KB → \d+ KB( · \d+% smaller)?$/);
  const rows = await page.evaluate((s) => [...document.querySelectorAll(s)].map((r) => r.innerText.replace(/\s+/g, ' ').trim()), P.doneRow);
  expect(rows.length).toBe(2);
  expect(rows[0]).toMatch(/^light-1200x800\.png 1080 × 720 · \d+ KB → \d+ KB$/);
  expect(rows[1]).toMatch(/^dark-800x1200\.png 720 × 1080 · \d+ KB → \d+ KB$/);
  const dl = await page.evaluate((s) => [...document.querySelectorAll(s)].map((b) => b.getAttribute('aria-label')), P.doneRowDl);
  expect(dl).toEqual(['Download this one', 'Download this one']);
  const btns = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((b) => b.getClientRects().length).map((b) => b.innerText.trim()), P.doneBtns);
  expect(btns.slice(0, 3)).toEqual(['Download ZIP', 'One by one', 'Put on canvas']);
  await compare(ti, 'POPUP-10-done', await refP, await shot(page));
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-11][REG-024] Done popup is readable and roomy like pimg: font sizes, spacing, proper download button', async ({ page }, ti) => {
  const { errors } = await H.openDonePopup(page, ti);
  const card = await H.css(page, P.doneCard, ['padding-top', 'padding-left', 'border-radius', 'background-color']);
  expect.soft(card['padding-left']).toBe('18px');
  expect.soft(card['border-radius']).toBe('24px');
  const cr = await H.rect(page, P.doneCard);
  expect.soft(Math.abs(cr.w - Math.min(560, vp(ti).width - 32)), 'card width min(560px, 100%)').toBeLessThan(3);
  const title = await H.css(page, P.doneTitle, ['font-size', 'font-weight']);
  expect.soft(title).toEqual({ 'font-size': '15px', 'font-weight': '900' });
  const sum = await H.css(page, P.doneSum, ['font-size', 'font-weight', 'color']);
  expect.soft(sum).toEqual({ 'font-size': '14px', 'font-weight': '800', color: 'rgb(31, 158, 126)' });
  const row = await H.rect(page, P.doneRow), thumb = await H.rect(page, P.doneThumb);
  expect.soft(Math.round(thumb.w), 'thumbnail 52 px').toBe(52);
  expect.soft(Math.round(row.h), 'row 64 px (52 + 2×6 padding)').toBe(64);
  const rowName = await page.evaluate(() => { const e = document.querySelector('.pc-res-list li b, .cv-batchresult-n'); const c = getComputedStyle(e); return [c.fontSize, getComputedStyle(e.nextElementSibling || e).fontSize]; });
  expect.soft(rowName, 'row name 13.5 px, size line 12.5 px').toEqual(['13.5px', '12.5px']);
  // buttons: one row, equal width, gap 8, 42 px tall; the first is the brand-filled primary with a download icon
  const b = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).slice(0, 3).map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), sp = e.querySelector('span') || e; return { x: r.x, w: r.width, h: r.height, y: r.y, svg: !!e.querySelector('svg'), fs: getComputedStyle(sp).fontSize, fw: getComputedStyle(sp).fontWeight, bg: c.backgroundImage + ' ' + c.backgroundColor, color: c.color }; }), P.doneBtns);
  expect.soft(b.length).toBe(3);
  if (!small(ti)) {
    expect.soft(Math.abs(b[0].w - b[1].w) + Math.abs(b[1].w - b[2].w), 'equal widths (flex:1)').toBeLessThan(2);
    expect.soft(Math.round(b[1].x - (b[0].x + b[0].w)), 'gap 8 px').toBe(8);
  }
  for (const x of b) expect.soft(Math.round(x.h), 'button height 42 (≤ 720: 38)').toBe(small(ti) ? 38 : 42);
  expect.soft(b[0].svg, 'Download ZIP has an icon').toBe(true);
  // pimg's .pc-pill says 800 14.5px, but the site stylesheet's button rule wins: the labels render at 17px / 400 (computed)
  expect.soft(b[0].fs, 'button label 17 px, ≤ 720: 16.5 px (pimg computed)').toBe(small(ti) ? '16.5px' : '17px');
  expect.soft(b[0].color).toBe('rgb(255, 255, 255)');
  expect.soft(b[0].bg, 'primary filled with the brand accent (D1: blue for pink)').toMatch(/gradient|rgb\((?!255, 255, 255)/);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-12][REG-024] page does not scroll behind the open Done popup', async ({ page }, ti) => {
  test.skip(SUT === 'pimg', 'pimg itself does not lock the page (wheel over .pc-res scrolls the home page); REG-024 asks for the lock');
  const { errors } = await H.openDonePopup(page, ti);
  const y0 = await page.evaluate(() => window.scrollY);
  const bp = await backdropPoint(page, P.doneCard);
  const y1 = await H.scrollAt(page, ti, bp.x, bp.y, 700);
  const c = await H.rect(page, P.doneCard);
  const y2 = await H.scrollAt(page, ti, c.x + c.w / 2, c.y + 30, 700);
  expect([y1, y2], 'window.scrollY after scrolling on the backdrop and on the card').toEqual([y0, y0]);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-13] Done popup downloads: ZIP, and one picture from its row', async ({ page }, ti) => {
  const { errors } = await H.openDonePopup(page, ti);
  let d = page.waitForEvent('download', { timeout: 25000 }) // the draft fetches its ZIP library from a CDN on first use;
  await H.pressEl(page, ti, page.locator(P.doneZip));
  let f = await d;
  expect(f.suggestedFilename()).toMatch(/\.zip$/);
  d = page.waitForEvent('download', { timeout: 25000 }) // the draft fetches its ZIP library from a CDN on first use;
  await H.pressEl(page, ti, page.locator(P.doneRowDl));
  f = await d;
  expect(f.suggestedFilename()).toBe('light-1200x800.png');
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-14] Put on canvas closes the popup and adds the results to the canvas', async ({ page }, ti) => {
  const { errors } = await H.openDonePopup(page, ti);
  await H.pressEl(page, ti, page.locator(P.doneBtns).filter({ hasText: 'Put on canvas' }));
  expect(await hidesPopup(page, P.done), 'popup closed').toBe(true);
  // addSources() toast (L2130-L2135 → addSources)
  const t0 = Date.now(); let t = '';
  while (Date.now() - t0 < 3000 && !/images added/.test(t)) { t = await page.evaluate(() => { const e = document.querySelector('.pc-toast, #cv-toast'); return e ? e.innerText.trim() : ''; }); await page.waitForTimeout(100); }
  expect(t).toBe('2 images added');
  if (!small(ti)) { // the phone batch sheet covers the canvas, so count markers only where the canvas is visible
    await page.waitForTimeout(1200);
    const { redMarkers } = await import('./helpers/board.mjs');
    expect(redMarkers(await grab(page)).length, 'original + result: at least two red corner markers').toBeGreaterThanOrEqual(2);
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-15] Done popup closes with ×, backdrop press and Esc', async ({ page }, ti) => {
  const { errors } = await H.openDonePopup(page, ti);
  const x = await H.rect(page, P.doneClose);
  expect(Math.round(x.w), 'close button 42 px (≤ 720: 38)').toBe(small(ti) ? 38 : 42);
  const c = await H.rect(page, P.doneCard);
  expect(x.r <= c.r && x.y >= c.y && x.y - c.y < 20 && c.r - x.r < 20, 'close sits in the top-right corner of the card').toBe(true);
  await H.pressEl(page, ti, page.locator(P.doneClose));
  expect(await hidesPopup(page, P.done), '× closes').toBe(true);
  // reopen with Process again (selection unchanged)
  const again = async () => { await H.pressHit(page, ti, P.run); expect(await H.waitVisible(page, P.done, true, 15000), 'reopened').toBe(true); await page.waitForTimeout(300); };
  await again();
  const bp = await backdropPoint(page, P.doneCard);
  await H.press(page, ti, bp.x, bp.y);
  expect(await hidesPopup(page, P.done), 'backdrop press closes').toBe(true);
  if (!isTouch(ti)) {
    await again();
    await page.keyboard.press('Escape');
    expect(await hidesPopup(page, P.done), 'Esc closes').toBe(true);
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-16][REG-003] long Done list scrolls inside the card; title and close stay pinned', async ({ page }, ti) => {
  const { errors } = await H.openDonePopup(page, ti, SUT, { images: manyImages(12) });
  const t0 = await H.rect(page, P.doneTitle), x0 = await H.rect(page, P.doneClose), c = await H.rect(page, P.doneCard);
  expect(t0.y >= 0 && x0.y >= 0, 'title and × on screen').toBe(true);
  expect(await page.locator(P.doneRow).count()).toBe(12);
  const r0 = await H.rect(page, P.doneRow);
  await H.scrollAt(page, ti, c.x + c.w / 2, Math.min(r0.y + 20, vp(ti).height - 30), 500);
  const r1 = await H.rect(page, P.doneRow);
  expect(r0.y - r1.y, 'rows scrolled up').toBeGreaterThanOrEqual(10);
  const t1 = await H.rect(page, P.doneTitle), x1 = await H.rect(page, P.doneClose);
  expect(Math.abs(t1.y - t0.y) + Math.abs(x1.y - x0.y), 'title and × did not move while the rows scrolled').toBeLessThan(1);
  expect(await onTopSel(page, P.doneClose), '× not covered').toBe(true);
  expect(gate(errors), 'console errors').toEqual([]);
});

// ============================================ Adjust each picture (Batch) ============================================

test('[POPUP-20] "Adjust each picture" dialog: text, Keep buttons, one tile per picture with a zoom slider, Done', async ({ page, browser }, ti) => {
  const refP = pimgSide(browser, ti, async (pp) => { await H.openAdjustPopup(pp, ti, 'pimg'); return shot(pp); });
  const { errors } = await H.openAdjustPopup(page, ti);
  const card = page.locator(P.dlgCard).first();
  const txt = await card.innerText();
  expect(txt).toContain('Adjust each picture');
  expect(txt).toContain('Drag the frame to choose which part each picture keeps. Use the slider to zoom in.');
  const tools = await page.evaluate(() => [...document.querySelectorAll('.pc-dlg .pc-dlg-tools button, .cv-frdlg .cv-frdlg-tools button')].map((b) => b.innerText.trim()));
  expect(tools).toEqual(['Keep the middle', 'Keep the top', 'Keep the bottom']);
  const tiles = await page.evaluate(() => [...document.querySelectorAll('.pc-fr, .cv-fr')].map((t) => { const r = t.querySelector('input[type=range]'); return r && [r.min, r.max, r.step, r.value, r.getAttribute('aria-label')]; }));
  expect(tiles).toEqual([['100', '300', '5', '100', 'Zoom'], ['100', '300', '5', '100', 'Zoom']]);
  await expect(card.getByRole('button', { name: /^Done$/ })).toBeVisible();
  const h = await page.evaluate(() => { const e = document.querySelector('.pc-dlg-in header b, .cv-frdlg .cv-batchmodal-t'); const c = getComputedStyle(e); return [c.fontSize, c.fontWeight]; });
  expect(h, 'title 900 18px').toEqual(['18px', '900']);
  await compare(ti, 'POPUP-20-adjust', await refP, await shot(page));
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-21] Adjust each picture: dragging moves the frame, the slider zooms, Keep the top snaps it up', async ({ page }, ti) => {
  const { errors } = await H.openAdjustPopup(page, ti);
  const box = (i) => page.evaluate((i) => { const t = document.querySelectorAll('.pc-fr, .cv-fr')[i]; const st = t.querySelector('.pc-fr-st, .cv-fr-st').getBoundingClientRect(), b = t.querySelector('.pc-fr-box, .cv-fr-box').getBoundingClientRect(); return { sx: st.x, sy: st.y, sw: st.width, sh: st.height, x: b.x, y: b.y, w: b.width, h: b.height }; }, i);
  // tile 0 = light 1200×800, default 1:1 crop keeps the middle: square box centred horizontally
  let b = await box(0);
  expect(Math.abs(b.w - b.h), 'square frame (1:1 step default)').toBeLessThan(3);
  expect(Math.abs((b.x - b.sx) - (b.sx + b.sw - b.x - b.w)), 'centred').toBeLessThan(3);
  const cur = await page.evaluate(() => getComputedStyle(document.querySelector('.pc-fr-st, .cv-fr-st')).cursor);
  expect(cur, 'stage cursor').toBe('grab');
  const { drag } = await import('./helpers/board.mjs');
  await drag(page, ti, b.x + b.w / 2, b.y + b.h / 2, b.x + b.w / 2 - 200, b.y + b.h / 2);
  let b2 = await box(0);
  expect(Math.abs(b2.x - b.sx), 'dragged to the left edge (clamped)').toBeLessThan(2);
  // tile 1 = dark 800×1200 portrait: Keep the top puts the frame at the top
  await H.pressEl(page, ti, page.locator('.pc-dlg .pc-dlg-tools button, .cv-frdlg .cv-frdlg-tools button').filter({ hasText: 'Keep the top' }));
  await page.waitForTimeout(300);
  b2 = await box(1);
  expect(Math.abs(b2.y - b2.sy), 'Keep the top → frame at the top').toBeLessThan(2);
  b = await box(0);
  expect(Math.abs((b.x - b.sx) - (b.sx + b.sw - b.x - b.w)), 'Keep… resets manual drags').toBeLessThan(3);
  // slider: real drag of the thumb to the right end → zoom 300 % → frame one third the size
  const rng = page.locator('.pc-fr input[type=range], .cv-fr input[type=range]').first();
  await rng.scrollIntoViewIfNeeded(); // the card scrolls on short screens; a user scrolls to the slider first
  await page.waitForTimeout(200);
  const rr = await rng.boundingBox();
  await drag(page, ti, rr.x + 8, rr.y + rr.height / 2, rr.x + rr.width + 20, rr.y + rr.height / 2);
  const b3 = await box(0);
  expect(await rng.inputValue()).toBe('300');
  expect(b3.w / b.w, 'frame shrinks to 1/3 at 300 %').toBeLessThan(0.4);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-22] Adjust each picture closes with Done, ×, backdrop press and Esc', async ({ page }, ti) => {
  const { errors } = await H.openAdjustPopup(page, ti);
  const reopen = async () => {
    const fr = page.locator('.pc-frbtn:visible, button:visible').filter({ hasText: /^Adjust each picture$/ });
    await H.pressEl(page, ti, fr);
    expect(await H.waitVisible(page, P.dlg, true, 5000), 'reopened').toBe(true);
    await page.waitForTimeout(300);
  };
  await H.pressEl(page, ti, page.locator(P.dlgCard).first().getByRole('button', { name: /^Done$/ }));
  expect(await hidesPopup(page, P.dlg), 'Done closes').toBe(true);
  await reopen();
  await H.pressEl(page, ti, page.locator(P.dlgClose));
  expect(await hidesPopup(page, P.dlg), '× closes').toBe(true);
  await reopen();
  const bp = await backdropPoint(page, P.dlgCard);
  await H.press(page, ti, bp.x, bp.y);
  expect(await hidesPopup(page, P.dlg), 'backdrop closes').toBe(true);
  if (!isTouch(ti)) {
    await reopen();
    await page.keyboard.press('Escape');
    expect(await hidesPopup(page, P.dlg), 'Esc closes').toBe(true);
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

// =================================================== Shortcuts popup ===================================================

test('[POPUP-30] Help button sits at the right end of the top bar with tooltip "Shortcuts"; hidden ≤ 720 px', async ({ page }, ti) => {
  const { errors } = await H.open(page, SUT, { images: [] });
  if (small(ti)) {
    // pimg: .pc-hide-s on the Help button (display:none at max-width:720px)
    expect(await H.visible(page, P.help), 'no Help button in the phone layout').toBe(false);
  } else {
    await H.need(page, P.help, 'Help (Keyboard shortcuts) button');
    const b = page.locator(P.help).first();
    expect(await b.getAttribute('aria-label')).toBe('Keyboard shortcuts');
    expect(await b.evaluate((e) => e.getAttribute('data-tip') || e.getAttribute('title'))).toBe('Shortcuts');
    const last = await b.evaluate((e) => { const bar = e.parentElement; const vis = [...bar.querySelectorAll('button')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); return vis[vis.length - 1] === e; });
    expect(last, 'last button of the top bar').toBe(true);
    const r = await H.rect(page, P.help);
    expect(r.r, 'top-right corner').toBeGreaterThan(vp(ti).width - 80);
    expect(r.y).toBeLessThan(80);
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-31][REG-034] Shortcuts popup lists exactly pimg\'s shortcuts, including Space + drag', async ({ page, browser }, ti) => {
  test.skip(small(ti), 'no Help button ≤ 720 px (pimg .pc-hide-s)');
  const refP = pimgSide(browser, ti, async (pp) => { await H.openHelp(pp, ti, 'pimg'); return shot(pp); });
  const { errors } = await H.openHelp(page, ti);
  const card = page.locator(P.helpCard).first();
  expect(await card.getAttribute('role')).toBe('dialog');
  expect(await card.getAttribute('aria-label')).toMatch(/^(Keyboard shortcuts|Shortcuts)$/);
  const title = await page.evaluate(() => { const e = document.querySelector('.pc-help-card .pc-h, .cv-keysmodal-card .cv-panel-t'); return [e.innerText.trim(), getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight]; });
  expect(title).toEqual(['Shortcuts', '15px', '900']);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.pc-help dl dt, #cv-keysmodal dl dt')].map((dt) => [dt.innerText.replace(/\s+/g, ' ').trim(), (dt.nextElementSibling ? dt.nextElementSibling.innerText : '').trim()]));
  expect(rows).toEqual(SHORTCUTS);
  await compare(ti, 'POPUP-31-shortcuts', await refP, await shot(page));
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-32][REG-034] the listed shortcuts work: Space+drag pans, Ctrl+scroll zooms, Ctrl+A, arrows, Del, Ctrl+Z', async ({ page }, ti) => {
  test.skip(isTouch(ti), 'keyboard + mouse shortcuts (desktop)');
  const { errors } = await H.open(page, SUT, { images: ['light-1200x800.png'] });
  await page.mouse.move(700, 450);
  await page.keyboard.press('v'); // pimg starts in hand mode on mouse devices
  await page.keyboard.press('Escape'); // nothing selected
  await page.waitForTimeout(300);
  const red = async () => blob(await grab(page), isRed, { minPerLine: 3 });
  const r0 = await red();
  expect(r0, 'red corner marker of the picture on screen').not.toBeNull();
  // Space + drag on the picture pans the view (does not move the picture relative to the view's other content)
  await page.mouse.move(r0.cx + 200, r0.cy + 150);
  await page.keyboard.down(' ');
  await page.waitForTimeout(100);
  await page.mouse.down();
  await page.mouse.move(r0.cx + 320, r0.cy + 210, { steps: 12 });
  await page.mouse.up();
  await page.keyboard.up(' ');
  await page.waitForTimeout(300);
  const r1 = await red();
  expect([Math.round(r1.cx - r0.cx), Math.round(r1.cy - r0.cy)], 'view panned by the drag').toEqual([120, 60]);
  // Ctrl + wheel zooms (zoom label changes)
  const zl = () => page.evaluate(() => (document.querySelector('.pc-zoom, #cv-zoomval') || {}).innerText);
  const z0 = await zl();
  await page.mouse.move(700, 450);
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -300); await page.keyboard.up('Control');
  await page.waitForTimeout(400);
  expect(await zl(), 'Ctrl+wheel zoom').not.toBe(z0);
  // Ctrl+A selects, Shift+Arrow nudges 10 px, Del deletes, Ctrl+Z restores
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(300);
  expect(await H.visible(page, P.crop), 'Ctrl+A selected the picture (its toolbar shows)').toBe(true);
  const a0 = await red();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.waitForTimeout(300);
  const a1 = await red();
  expect(a1.cx - a0.cx, 'Shift+→ ×5 nudged right').toBeGreaterThan(10);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(500);
  expect(await red(), 'Del removed the picture').toBeNull();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(600);
  expect(await red(), 'Ctrl+Z brought it back').not.toBeNull();
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-33] Shortcuts popup closes with ×, backdrop press, Esc, "?" and the Help button; focus is not trapped', async ({ page }, ti) => {
  test.skip(small(ti), 'no Help button ≤ 720 px (pimg .pc-hide-s)');
  const { errors } = await H.openHelp(page, ti);
  const closed = () => H.waitVisible(page, P.helpCard, false, 3000);
  const reopen = async () => { await H.pressEl(page, ti, page.locator(P.help)); expect(await H.waitVisible(page, P.helpCard, true, 3000), 'reopened').toBe(true); };
  await H.pressEl(page, ti, page.locator(P.helpClose));
  expect(await closed(), '× closes').toBe(true);
  await reopen();
  const bp = await backdropPoint(page, P.helpCard);
  await H.press(page, ti, bp.x, bp.y);
  expect(await closed(), 'backdrop closes').toBe(true);
  if (!isTouch(ti)) {
    await reopen();
    await H.pressEl(page, ti, page.locator(P.help));
    expect(await closed(), 'Help button toggles it closed').toBe(true);
    await page.mouse.move(700, 450);
    await page.keyboard.press('?');
    expect(await H.waitVisible(page, P.helpCard, true, 3000), '"?" opens').toBe(true);
    await page.keyboard.press('?');
    expect(await closed(), '"?" closes').toBe(true);
    await reopen();
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    expect(await closed(), 'Esc closes wherever focus went (pimg has no focus trap, the Esc handler is on the document)').toBe(true);
  }
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-34] Shortcuts popup look: 420 px card, backdrop tint, two-column list, keycaps', async ({ page }, ti) => {
  test.skip(small(ti), 'no Help button ≤ 720 px (pimg .pc-hide-s)');
  const { errors } = await H.openHelp(page, ti);
  const c = await H.rect(page, P.helpCard), { width: W, height: Hh } = vp(ti);
  expect.soft(Math.round(c.w)).toBe(Math.min(420, W - 40));
  expect.soft(Math.abs(c.x + c.w / 2 - W / 2) + (c.h < Hh - 40 ? Math.abs(c.y + c.h / 2 - Hh / 2) : 0), 'centred').toBeLessThan(4);
  const card = await H.css(page, P.helpCard, ['padding-top', 'padding-left', 'border-radius', 'background-color']);
  expect.soft(card).toEqual({ 'padding-top': '20px', 'padding-left': '22px', 'border-radius': '24px', 'background-color': 'rgb(255, 255, 255)' });
  const wrap = await H.css(page, P.helpWrap, ['background-color']);
  expect.soft(wrap['background-color']).toBe('rgba(45, 36, 69, 0.25)');
  const dl = await page.evaluate(() => { const d = document.querySelector('.pc-help dl, #cv-keysmodal dl'), c = getComputedStyle(d), dt = getComputedStyle(d.querySelector('dt')), dd = getComputedStyle(d.querySelector('dd')), k = getComputedStyle(d.querySelector('kbd')); return { cols: c.gridTemplateColumns.split(' ').length, gap: c.rowGap + ' ' + c.columnGap, fs: c.fontSize, dt: dt.fontSize + ' ' + dt.fontWeight, dd: dd.fontSize, kbd: [k.fontSize, k.fontWeight, k.borderBottomWidth, k.borderRadius, k.backgroundColor] }; });
  expect.soft(dl).toEqual({ cols: 2, gap: '8px 14px', fs: '14px', dt: '13px 700', dd: '14px', kbd: ['12px', '800', '3px', '7px', 'rgb(255, 255, 255)'] });
  expect(gate(errors), 'console errors').toEqual([]);
});

// ===================================================== phone layout =====================================================

test('[POPUP-40] phone/landscape: presets popup stays inside the screen and its list scrolls without moving the page', async ({ page }, ti) => {
  test.skip(!isTouch(ti), 'touch layouts');
  test.skip(SUT === 'pimg' && land(ti), PIMG_LAND);
  const { errors } = await H.openPresetsPopup(page, ti);
  const { ok, r } = await inside(page, P.presets);
  expect(ok, `presets card inside the screen ${JSON.stringify(r)}`).toBe(true);
  const y0 = await page.evaluate(() => window.scrollY);
  const l = await H.rect(page, P.plist);
  await H.scrollAt(page, ti, l.x + l.w / 2, l.y + Math.min(l.h - 10, 100), 300);
  expect(await page.evaluate(() => window.scrollY), 'page did not scroll with the list').toBe(y0);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-41][REG-024] phone/landscape: Done popup card inside the screen, × reachable, page locked', async ({ page }, ti) => {
  test.skip(!isTouch(ti), 'touch layouts');
  test.skip(SUT === 'pimg' && land(ti), PIMG_LAND);
  const { errors } = await H.openDonePopup(page, ti);
  const { ok, r } = await inside(page, P.doneCard);
  expect(ok, `card inside the screen ${JSON.stringify(r)}`).toBe(true);
  expect(await onTopSel(page, P.doneClose), '× not covered by anything').toBe(true);
  if (SUT !== 'pimg') { // pimg does not lock the page; REG-024 asks for it
    const y0 = await page.evaluate(() => window.scrollY);
    const bp = await backdropPoint(page, P.doneCard);
    expect(await H.scrollAt(page, ti, bp.x, bp.y, 600), 'swipe on the backdrop does not scroll the page').toBe(y0);
  }
  await H.pressEl(page, ti, page.locator(P.doneClose));
  expect(await hidesPopup(page, P.done), 'tap × closes').toBe(true);
  expect(gate(errors), 'console errors').toEqual([]);
});

test('[POPUP-42] phone/landscape: Adjust each picture card inside the screen, × reachable, page does not scroll behind', async ({ page }, ti) => {
  test.skip(!isTouch(ti), 'touch layouts');
  const { errors } = await H.openAdjustPopup(page, ti);
  const c = await H.rect(page, P.dlgCard), { width: W, height: Hh } = vp(ti);
  expect(c.x >= 0 && c.r <= W && c.y >= 0 && c.b <= Hh, `card inside the screen ${JSON.stringify(c)}`).toBe(true);
  expect(c.y, 'card padded 16 px from the screen edge (pimg .pc-dlg padding)').toBeGreaterThanOrEqual(15);
  expect(await onTopSel(page, P.dlgClose), '× not covered').toBe(true);
  const y0 = await page.evaluate(() => window.scrollY);
  const st = await page.evaluate(() => { const e = document.querySelector('.pc-dlg-in, .cv-frdlg-card'); return e.scrollHeight > e.clientHeight; });
  await H.scrollAt(page, ti, c.x + 8, c.b - 30, 400); // the card's left padding: not a tile stage (stages take the drag)
  expect(await page.evaluate(() => window.scrollY), 'page did not scroll behind the dialog').toBe(y0);
  if (st) expect(await page.evaluate(() => { const e = document.querySelector('.pc-dlg-in, .cv-frdlg-card'); return e.scrollTop; }), 'the card scrolled instead').toBeGreaterThan(0);
  await H.pressEl(page, ti, page.locator(P.dlgClose));
  expect(await hidesPopup(page, P.dlg), 'tap × closes').toBe(true);
  expect(gate(errors), 'console errors').toEqual([]);
});
