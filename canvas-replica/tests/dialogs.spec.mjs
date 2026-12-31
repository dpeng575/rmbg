import { recordConsole } from '../lib/console.mjs';
// Dialogs region: the image-menu rows dong peng decided to build 1:1 (deviations.md Q1):
// Crop to a size (presets), Passport photo sheet (hand-off page), Straighten (perspective dialog), Split into pieces.
// Spec: spec/dialogs.md. Regression row: REG-013. Real input only; assertions read visible text, DOM and pixels.
// DLG_SUT=pimg runs every test against pimg to sanity-check the assertions.
// Never presses an AI row; everything here is a local canvas operation (downloads stay local).
import { test, expect } from '@playwright/test';
import { isTouch, mouseDrag, touchDrag } from '../lib/input.mjs';
import * as D from './helpers/dialogs.mjs';

const { SUT, ROW, M } = D;
test.setTimeout(240_000); // two sites over a slow, flaky shared link (pimg resets connections)
const small = (ti) => ti.project.use.viewport.width <= 720;
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** Open the system under test with the light fixture: { page, errors, ui, site }. */
const openSut = (page, images) => D.open(page, SUT, images);

// ===================================================== Crop to a size =====================================================

/** Menu › Crop to a size on `S`; returns the presets popup read. */
async function openPresetsVia(S, touch, onMissing) {
  await D.pressMenuRow(S, 'presets', touch, { onMissing });
  await S.page.waitForTimeout(300);
  return D.readPresets(S.page);
}

test('[DLG-01] Crop to a size: menu row enters crop and opens the "Crop to a size" popup with a search box', async ({ page, browser }, testInfo) => {
  const touch = isTouch(testInfo);
  const ref = await D.pimgShot(browser, testInfo, async (pp) => { const P = await D.open(pp, 'pimg'); await openPresetsVia(P, touch); return D.shot(pp); });
  const S = await openSut(page);
  const pr = await openPresetsVia(S, touch, (s) => D.compare(testInfo, 'DLG-01-presets-open', ref, s));
  expect(pr, 'presets popup with the search box is visible').not.toBeNull();
  expect(pr.head).toBe('Crop to a size');
  expect(pr.placeholder).toBe('Search: instagram, passport, 4k…');
  // pimg focuses the search box only on fine pointers (L1845: not on (pointer: coarse))
  expect(pr.focused, touch ? 'no auto focus on touch (keyboard would pop up)' : 'search box focused on mouse devices').toBe(!touch);
  // crop mode is on: the crop toolbar's Apply button and the "Sizes" chip are shown
  await expect(D.byText(page, 'Apply').first(), 'crop toolbar Apply button').toBeVisible();
  // popup sits inside the viewport, horizontally centred (left:50% translateX(-50%)), width min(560, 100% - 24)
  const vp = page.viewportSize();
  expect(pr.rect.x).toBeGreaterThanOrEqual(0);
  expect(pr.rect.x + pr.rect.w).toBeLessThanOrEqual(vp.width + 0.5);
  expect(near(pr.rect.x + pr.rect.w / 2, vp.width / 2, 30), `popup centred (centre ${Math.round(pr.rect.x + pr.rect.w / 2)})`).toBe(true);
  expect(pr.rect.w).toBeLessThanOrEqual(562);
  await D.compare(testInfo, 'DLG-01-presets-open', ref, await D.shot(page));
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-02] Crop to a size: 22 presets in 3 groups, in pimg order, each "name" + "w × h"', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const pr = await openPresetsVia(S, touch);
  expect(pr).not.toBeNull();
  expect(pr.groups.map((g) => g.toLowerCase())).toEqual(D.PRESET_GROUPS.map((g) => g.toLowerCase()));
  expect(pr.items.map((i) => `${i.name} | ${i.size}`)).toEqual(D.PRESETS_EN.map(([, t, w, h]) => `${t} | ${w} × ${h}`));
  // two columns at every width (pimg minmax(205px,1fr) at 560 px; 1fr 1fr ≤ 720 px)
  const ys = pr.items.slice(0, 4).map((i) => Math.round(i.y));
  expect(ys[0] === ys[1] && ys[2] === ys[3] && ys[2] > ys[0], `items 1+2 and 3+4 share a row (y ${ys})`).toBe(true);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-03] Crop to a size: search filters by name, keywords and numbers; empty result message', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  expect(await openPresetsVia(S, touch)).not.toBeNull();
  await D.searchPresets(page, touch, 'passport');
  let pr = await D.readPresets(page);
  expect(pr.items.map((i) => i.name)).toEqual(['Passport photo 2 × 2 in (US)', 'ID photo 35 × 45 mm']);
  expect(pr.groups.map((g) => g.toLowerCase())).toEqual(['photos & print']);
  await D.searchPresets(page, touch, '1080');
  pr = await D.readPresets(page);
  expect(pr.items.length).toBe(D.PRESETS_EN.filter(([, , w, h]) => w === 1080 || h === 1080).length);
  expect(pr.items.every((i) => /1080/.test(i.size))).toBe(true);
  await D.searchPresets(page, touch, 'zzqq');
  pr = await D.readPresets(page);
  expect(pr.items.length).toBe(0);
  expect(pr.text).toContain('No size matches. Try “square”, “story” or a number like 1080.');
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-04] Crop to a size: picking a preset closes the popup, labels the chip "w×h" and warns about enlarging', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const pr = await openPresetsVia(S, touch);
  expect(pr).not.toBeNull();
  const it = pr.items.find((i) => i.name === 'Instagram post, square');
  expect(it).toBeTruthy();
  await D.press(page, touch, it.x + it.w / 2, it.y + it.h / 2);
  const toast = await D.waitToast(page, /enlarged/);
  expect(toast).toContain('This picture is smaller than 1080 × 1080, so it will be enlarged.');
  expect(await D.readPresets(page), 'popup closed after picking').toBeNull();
  await expect(page.locator('button:visible').filter({ hasText: /^1080×1080$/ }).first(), 'Sizes chip now reads 1080×1080').toBeVisible();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-05] Crop to a size: Apply sizes the picture to exactly the preset (1080 × 1080) with a toast', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const pr = await openPresetsVia(S, touch);
  expect(pr).not.toBeNull();
  const it = pr.items.find((i) => i.name === 'Instagram post, square');
  await D.press(page, touch, it.x + it.w / 2, it.y + it.h / 2);
  await page.waitForTimeout(400);
  await D.pressLoc(page, touch, D.byText(page, 'Apply'));
  const toast = await D.waitToast(page, /Instagram post, square: /);
  expect(toast).toContain('Instagram post, square: 1080 × 1080');
  await page.waitForTimeout(600);
  const lay = await D.piecesLayout(page);
  expect(lay, 'cropped picture on screen').not.toBeNull();
  const head = await D.menuHead(S, touch, { x: Math.round(lay.bb.x + lay.bb.w / 2), y: Math.round(lay.bb.y + lay.bb.h / 2) });
  expect(head).toMatch(/· 1080 × 1080$/);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-06] Crop to a size: Esc / pressing outside closes the popup and keeps crop mode; the Sizes chip reopens it', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  expect(await openPresetsVia(S, touch)).not.toBeNull();
  if (touch) {
    const vp = page.viewportSize();
    await D.press(page, true, Math.round(vp.width / 2), 110); // canvas above the popup
  } else {
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(300);
  expect(await D.readPresets(page), 'popup closed').toBeNull();
  await expect(D.byText(page, 'Apply').first(), 'still in crop mode').toBeVisible();
  await D.pressLoc(page, touch, page.locator('button:visible').filter({ hasText: /^Sizes$/ }));
  await page.waitForTimeout(300);
  expect(await D.readPresets(page), 'Sizes chip reopens the popup').not.toBeNull();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ===================================================== Passport photo sheet =====================================================

const PP_HEAD = 'Passport Photo 4x6 Template: Print Your Own Sheet';
async function passportVia(S, touch, onMissing) {
  await D.pressMenuRow(S, 'passport', touch, { onMissing });
  await S.page.waitForURL(/passport-photo-4x6-template/, { timeout: 30_000, waitUntil: 'domcontentloaded' });
  await S.page.waitForLoadState('domcontentloaded');
  await expect(S.page.getByRole('heading', { name: PP_HEAD })).toBeVisible({ timeout: 15_000 });
  await S.page.waitForTimeout(2500); // hand-off is read from IndexedDB, then the editor paints
}
/** All selects/inputs of the passport studio, read by their option sets (no ids on that page). */
async function readPassport(page) {
  return page.evaluate(() => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const sel = [...document.querySelectorAll('select')].filter(vis).map((s) => ({ v: s.value, label: s.options[s.selectedIndex]?.text, opts: [...s.options].map((o) => o.text) }));
    const range = [...document.querySelectorAll('input[type=range]')].filter(vis).map((i) => ({ v: i.value, min: i.min, max: i.max, step: i.step }));
    const checks = [...document.querySelectorAll('input[type=checkbox]')].filter(vis).map((i) => ({ label: i.closest('label')?.innerText.trim(), on: i.checked }));
    const btns = [...document.querySelectorAll('button')].filter(vis).map((b) => ({ t: b.innerText.trim().replace(/\s*\n\s*/g, ' | '), disabled: b.disabled }));
    return { sel, range, checks, btns, text: document.body.innerText };
  });
}

test('[DLG-07] Passport photo sheet: menu row hands the picture to the 4 × 6 template page', async ({ page, browser }, testInfo) => {
  const touch = isTouch(testInfo);
  const ref = await D.pimgShot(browser, testInfo, async (pp) => { const P = await D.open(pp, 'pimg'); await passportVia(P, touch); await pp.evaluate(() => scrollTo(0, 380)); await pp.waitForTimeout(400); return D.shot(pp); });
  const S = await openSut(page);
  await passportVia(S, touch, (s) => D.compare(testInfo, 'DLG-07-passport-page', ref, s));
  expect(new URL(page.url()).pathname).toMatch(/\/passport-photo-4x6-template$/);
  const pp = await readPassport(page);
  // the photo arrived: download buttons are enabled only when a photo is loaded (pp.js L200)
  const jpg = pp.btns.find((b) => /^⬇ JPG for the photo lab/.test(b.t));
  expect(jpg, 'JPG for the photo lab button').toBeTruthy();
  expect(jpg.disabled, 'picture handed over: download buttons enabled').toBe(false);
  await page.evaluate(() => scrollTo(0, 380)); await page.waitForTimeout(400);
  await D.compare(testInfo, 'DLG-07-passport-page', ref, await D.shot(page));
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-08] Passport photo sheet: controls, option lists and defaults as pimg', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  await passportVia(S, touch);
  const pp = await readPassport(page);
  const [doc, copies, paper, space] = pp.sel;
  expect(doc.opts).toEqual(['US passport / visa · 2 × 2 in', 'UK passport · 35 × 45 mm', 'Schengen / EU · 35 × 45 mm', 'Canada passport · 50 × 70 mm', 'Australia passport · 35 × 45 mm', 'India passport · 35 × 45 mm', 'China visa · 33 × 48 mm', 'Japan passport · 35 × 45 mm']);
  expect(doc.label).toBe('US passport / visa · 2 × 2 in');
  expect(copies.opts).toEqual(['Fill', ...Array.from({ length: 12 }, (_, i) => `${i + 1} ×`)]);
  expect(copies.label).toBe('Fill');
  expect(paper.opts).toEqual(['4 × 6 in photo print', '10 × 15 cm photo print', '5 × 7 in photo print', 'A4 paper', 'US Letter paper']);
  expect(paper.label).toBe('4 × 6 in photo print');
  expect(space.opts).toEqual(['Safe · 3 mm edge, 2 mm gaps', 'Tight · 1.5 mm edge, no gaps', 'Edge to edge · fits the most']);
  expect(space.label).toBe('Safe · 3 mm edge, 2 mm gaps');
  expect(pp.range[0]).toEqual({ v: '30', min: '25', max: '35', step: '0.5' });
  expect(pp.text).toContain('Head 30.0 mm');
  expect(pp.checks.map((c) => `${c.label}:${c.on}`)).toEqual(['Cut marks:true', '50 mm check bar:true']);
  expect(pp.btns.map((b) => b.t)).toEqual(expect.arrayContaining(['Use another photo', '+ Add another size', '⬇ JPG for the photo lab | 1800 × 1200 px at 300 dpi', '⬇ PDF for your printer | prints at actual size', '⬇ Single photo | one cut photo as JPG']));
  expect(pp.text).toMatch(/2 photos on one sheet · edge to edge: 6/);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-09] Passport photo sheet: A4 updates the pixel size; JPG download is a 300 dpi sheet named after size + paper', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  await passportVia(S, touch);
  // JPG for 4 × 6 (local download, no network)
  const jpgBtn = page.locator('button:visible').filter({ hasText: 'JPG for the photo lab' });
  const dl = page.waitForEvent('download', { timeout: 15_000 });
  await D.pressLoc(page, touch, jpgBtn);
  const d = await dl;
  expect(d.suggestedFilename()).toBe('passport-photos-us-2x2-4x6.jpg');
  await expect(page.getByText(/^1800 × 1200 px · 2 photos on one sheet · \d+ KB$/)).toBeVisible();
  // paper → A4: the label under the JPG button follows (pp.js L199: long × short side at 300 dpi)
  await page.locator('select:visible').nth(2).selectOption({ label: 'A4 paper' }); // native <select>: the OS picker is not part of the page
  await page.waitForTimeout(400);
  await expect(jpgBtn.first()).toContainText('3508 × 2480 px at 300 dpi');
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ===================================================== Straighten =====================================================

const STR_TEXT = 'Drag the four corners onto the edges of the card, page or screen. It is flattened into a straight rectangle.';
async function straightenVia(S, touch, onMissing) {
  await D.pressMenuRow(S, 'straighten', touch, { onMissing });
  await S.page.waitForTimeout(400);
  return D.readDialog(S.page, 'Straighten');
}

test('[DLG-10] Straighten: dialog with title, help text, Find the edges / Whole picture, preview and "Result: w × h px"', async ({ page, browser }, testInfo) => {
  const touch = isTouch(testInfo);
  const ref = await D.pimgShot(browser, testInfo, async (pp) => { const P = await D.open(pp, 'pimg'); await straightenVia(P, touch); return D.shot(pp); });
  const S = await openSut(page);
  const dg = await straightenVia(S, touch, (s) => D.compare(testInfo, 'DLG-10-straighten', ref, s));
  expect(dg, 'dialog titled "Straighten"').not.toBeNull();
  expect(dg.text).toContain(STR_TEXT);
  expect(dg.buttons).toEqual(expect.arrayContaining(['✨ Find the edges', 'Whole picture', 'Straighten']));
  expect(dg.close, 'close button aria-label "Close"').not.toBeNull();
  expect(dg.canvas, 'preview canvas').not.toBeNull();
  // light fixture: no card found → whole picture (detectQuad fallback, L2504)
  expect(dg.footer).toBe('Result: 1200 × 800 px');
  await D.compare(testInfo, 'DLG-10-straighten', ref, await D.shot(page));
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-11] Straighten: dragging a corner updates the result size; Whole picture resets it', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const dg = await straightenVia(S, touch);
  expect(dg).not.toBeNull();
  const c = dg.canvas;
  if (!touch) expect(c.cursor, 'preview cursor').toBe('crosshair');
  // top-left handle sits on the canvas corner; drag it in by 25 % of the preview width
  const dx = Math.round(c.w * 0.25), dy = Math.round(c.h * 0.2);
  if (touch) await touchDrag(page, c.x + 2, c.y + 2, c.x + 2 + dx, c.y + 2 + dy, { steps: 10 });
  else await mouseDrag(page, c.x + 2, c.y + 2, c.x + 2 + dx, c.y + 2 + dy, { steps: 10 });
  await page.waitForTimeout(300);
  const after = await D.readDialog(page, 'Straighten');
  const [w, h] = D.parseWH(after.footer);
  // result = mean of opposite edge lengths in source px (L2546): top edge shortened by ~25 %, so w ≈ 1200 × 0.875
  expect(w, `result width after drag (${after.footer})`).toBeLessThan(1150);
  expect(w).toBeGreaterThan(950);
  expect(h, 'left edge shorter too').toBeLessThan(800);
  await D.pressLoc(page, touch, D.byText(page, 'Whole picture'));
  await page.waitForTimeout(250);
  expect((await D.readDialog(page, 'Straighten')).footer).toBe('Result: 1200 × 800 px');
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-12] Straighten: the Straighten button flattens the picture to the result size and closes', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const dg = await straightenVia(S, touch);
  expect(dg).not.toBeNull();
  const c = dg.canvas, dx = Math.round(c.w * 0.2);
  if (touch) await touchDrag(page, c.x + c.w - 2, c.y + c.h - 2, c.x + c.w - 2 - dx, c.y + c.h - 2, { steps: 10 });
  else await mouseDrag(page, c.x + c.w - 2, c.y + c.h - 2, c.x + c.w - 2 - dx, c.y + c.h - 2, { steps: 10 });
  await page.waitForTimeout(300);
  const want = D.parseWH((await D.readDialog(page, 'Straighten')).footer);
  expect(want[0]).toBeLessThan(1200);
  // the footer button (not the title): last visible button with that exact text
  await D.pressLoc(page, touch, page.locator('[role=dialog] button:visible').filter({ hasText: /^Straighten$/ }).last());
  const toast = await D.waitToast(page, /Straightened:/);
  expect(toast).toContain(`Straightened: ${want[0]} × ${want[1]}`);
  expect(await D.readDialog(page, 'Straighten'), 'dialog closed').toBeNull();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-13] Straighten: × , backdrop press and Esc close without changing the picture', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const before = await D.menuHead(S, touch);
  let dg = await straightenVia(S, touch);
  expect(dg).not.toBeNull();
  await D.press(page, touch, dg.close.x + dg.close.w / 2, dg.close.y + dg.close.h / 2);
  await page.waitForTimeout(300);
  expect(await D.readDialog(page, 'Straighten'), '× closes').toBeNull();
  dg = await straightenVia(S, touch);
  // backdrop: a point outside the card (above it, or the 16 px padding on phones)
  const bx = Math.round(dg.rect.x + dg.rect.w / 2), by = dg.rect.y > 24 ? Math.round(dg.rect.y / 2) : Math.round(dg.rect.y + dg.rect.h + (page.viewportSize().height - dg.rect.y - dg.rect.h) / 2);
  await D.press(page, touch, bx, by);
  await page.waitForTimeout(300);
  expect(await D.readDialog(page, 'Straighten'), 'backdrop press closes').toBeNull();
  if (!touch) {
    await straightenVia(S, touch);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(await D.readDialog(page, 'Straighten'), 'Esc closes').toBeNull();
  }
  expect(await D.menuHead(S, touch), 'picture unchanged').toBe(before);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-14] Straighten: dialog shell — fixed dark backdrop, card inside the screen, 18px/900 title, 36 px close', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  const dg = await straightenVia(S, touch);
  expect(dg).not.toBeNull();
  const vp = page.viewportSize();
  expect(dg.backdrop.position).toBe('fixed');
  expect(near(dg.backdrop.w, vp.width, 1) && near(dg.backdrop.h, vp.height, 1), 'backdrop covers the viewport').toBe(true);
  const a = Number((dg.backdrop.bg.match(/[\d.]+\)$/) || ['0'])[0].replace(')', ''));
  expect(a, `backdrop dims the page (${dg.backdrop.bg})`).toBeGreaterThanOrEqual(0.4);
  expect(dg.rect.x).toBeGreaterThanOrEqual(8);
  expect(dg.rect.x + dg.rect.w).toBeLessThanOrEqual(vp.width - 8);
  expect(dg.rect.y).toBeGreaterThanOrEqual(8);
  expect(dg.rect.y + dg.rect.h).toBeLessThanOrEqual(vp.height - 8);
  expect(dg.rect.w).toBeLessThanOrEqual(762);
  expect(dg.radius).toBe('22px');
  expect(dg.titleSize).toBe('18px');
  expect(Number(dg.titleWeight)).toBeGreaterThanOrEqual(800);
  expect(near(dg.close.w, 36, 1) && near(dg.close.h, 36, 1), `close button 36×36 (${dg.close.w}×${dg.close.h})`).toBe(true);
  // close button reachable: inside the viewport
  expect(dg.close.y).toBeGreaterThanOrEqual(0);
  expect(dg.close.x + dg.close.w).toBeLessThanOrEqual(vp.width);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ===================================================== Split into pieces =====================================================

for (const L of D.SPLITS) {
  const n = L.cols * L.rows;
  test(`[DLG-15] Split into pieces › ${L.t}: ${n} pieces in ${L.cols} × ${L.rows}, all selected, toast + "Download ${n} pieces"`, async ({ page }, testInfo) => {
    const touch = isTouch(testInfo);
    const S = await openSut(page);
    await D.splitVia(S, L.t, touch);
    const toast = await D.waitToast(page, /Split into/);
    expect(toast).toContain(`Split into ${n} pieces. Download pieces saves them as separate files, numbered in order.`);
    await expect(page.locator('button:visible').filter({ hasText: new RegExp(`^Download ${n} pieces$`) }).first(), `dock button "Download ${n} pieces"`).toBeVisible();
    const lay = await D.piecesLayout(page);
    expect(lay, 'pieces on screen').not.toBeNull();
    expect([lay.cols, lay.rows], `columns × rows seen on screen`).toEqual([L.cols, L.rows]);
    expect(recordConsole(S.errors), 'console errors').toEqual([]);
  });
}

test('[DLG-16][REG-013] Split 3 × 3: 9 pieces (count 9, not 10) separated by a visible gap that selection frames do not fill', async ({ page, browser }, testInfo) => {
  const touch = isTouch(testInfo);
  const ref = await D.pimgShot(browser, testInfo, async (pp) => { const P = await D.open(pp, 'pimg'); await D.splitVia(P, '3 × 3 grid', touch); return D.shot(pp); });
  const S = await openSut(page);
  await D.splitVia(S, '3 × 3 grid', touch, { onMissing: (s) => D.compare(testInfo, 'DLG-16-split-3x3', ref, s) });
  await D.compare(testInfo, 'DLG-16-split-3x3', ref, await D.shot(page));
  await expect(page.locator('button:visible').filter({ hasText: /^Download 9 pieces$/ }).first()).toBeVisible();
  // let the toast leave before reading pixels
  await page.waitForTimeout(2500);
  const lay = await D.piecesLayout(page);
  expect(lay).not.toBeNull();
  expect([lay.cols, lay.rows]).toEqual([3, 3]);
  const pieceW = (lay.colRuns[0].e - lay.colRuns[0].s + 1);
  for (const g of [...lay.xGaps, ...lay.yGaps]) {
    // splitSel L546: gap = max(16, 4 % of the short side) = 32 px on a 1200 × 800 picture = 8 % of a 400 px piece
    expect(g.w / pieceW, `gap ${g.w}px vs piece ${pieceW}px`).toBeGreaterThan(0.06);
    expect(g.clean, `gap middle is free of selection frame / picture pixels (accent ${g.acc.toFixed(2)}, image ${g.img.toFixed(2)})`).toBe(true);
  }
  // count: the multi-selection menu header says 9 images (L1568)
  const r = lay.colRuns[2], v = lay.rowRuns[2];
  const head = await D.menuHead(S, touch, { x: Math.round((r.s + r.e) / 2), y: Math.round((v.s + v.e) / 2) });
  expect(head).toMatch(/^9 images · merged \d+ × \d+$/);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[DLG-17] Split: Download pieces saves the 9 pieces numbered in grid order (ZIP <name>-9-pieces.zip)', async ({ page }, testInfo) => {
  const touch = isTouch(testInfo);
  const S = await openSut(page);
  await D.splitVia(S, '3 × 3 grid', touch);
  const btn = page.locator('button:visible').filter({ hasText: /^Download 9 pieces$/ }).first();
  await expect(btn).toBeVisible();
  const dl = page.waitForEvent('download', { timeout: 15_000 }).catch(() => null);
  await D.pressLoc(page, touch, btn);
  const d = await dl;
  if (d) expect(d.suggestedFilename()).toBe('light-1200x800-9-pieces.zip');
  else {
    // phones with a share sheet get the "Your 9 pieces are ready" dialog instead (piecesSheet, L2240)
    expect(await D.readDialog(page, 'Your 9 pieces are ready'), 'ZIP download or the pieces sheet').not.toBeNull();
  }
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});
