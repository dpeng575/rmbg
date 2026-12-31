import { recordConsole } from '../lib/console.mjs';
// Menu region: image context menu (desktop right-click, phone long-press), Nano Banana 3 submenu,
// placement/scroll/close, and phone toolbar visibility. Spec: spec/menu.md.
// Never presses an AI row (Cut out / Split into layers / Edit with words / Upscale): labels only.
// MENU_SUT=pimg points the system-under-test side at pimg to sanity-check the assertions.
import { test, expect } from '@playwright/test';
import { attachCompare } from '../lib/compare.mjs';
import { isTouch, tap, longPress, touchDrag, mouseDrag } from '../lib/input.mjs';
import * as H from './helpers/menu.mjs';

const SUT = H.SUT;
const small = (ti) => ti.project.use.viewport.width <= 720;
const NANO = 'Nano Banana 3 AI';
// D2: the draft may put its local "Remove background" first; it is not part of the 1:1 list.
const D2 = /^(remove background|cut ?out \(local\))$/i;
const core = (rows) => {
  const r = rows.filter((x) => x === '-' || !D2.test(x.t));
  while (r[0] === '-') r.shift();
  return r;
};

async function openSut(page) { return H.openOne(page, SUT); }
async function openRef(browser, ti) {
  const { ctx, page } = await H.newSidePage(browser, ti);
  const S = await H.openOne(page, 'pimg');
  return { ...S, ctx };
}
/** Both sides in parallel: { D: system under test, P: pimg reference }. */
async function openBoth(browser, page, ti) {
  const [D, P] = await Promise.all([openSut(page), openRef(browser, ti)]);
  return { D, P, close: () => P.ctx.close() };
}

/** Deselect on a phone by tapping clear canvas (pimg auto-selects an added picture). */
async function deselect(S) {
  const bp = await H.blankPoint(S.page);
  await tap(S.page, bp.x, bp.y);
  await S.page.waitForTimeout(400);
}

/** Open a submenu with the platform input; on touch tap up to twice (pimg Chromium quirk, see MENU-14). */
async function openSub(S, label, touch) {
  for (let i = 0; i < 2; i++) {
    const b = await H.rowBox(S.page, S.ui, label);
    if (!b) return null;
    if (touch) await tap(S.page, b.x + 40, b.y + b.h / 2); else await H.hoverRow(S.page, b);
    await S.page.waitForTimeout(300);
    const sub = await H.readSub(S.page, S.ui);
    if (sub) return sub;
    if (!touch) break;
  }
  return null;
}

/** Open the canvas (empty-area) menu and return its header. */
async function canvasMenuHead(S, touch) {
  const vp = S.page.viewportSize();
  const pt = touch ? await H.blankPoint(S.page).catch(() => ({ x: vp.width / 2, y: 200 })) : { x: 110, y: vp.height / 2 };
  if (touch) await longPress(S.page, pt.x, pt.y, 800);
  else await S.page.mouse.click(pt.x, pt.y, { button: 'right' });
  await S.page.waitForTimeout(450);
  const m = await H.readMenu(S.page, S.ui);
  return m ? m.head.trim() : null;
}

const markerAt = async (page) => { try { return (await H.findImage(page)).marker; } catch { return null; } };

// ---------------------------------------------------------------------------------------------------------
// Opening + content

test('[MENU-01][MENU-09][REG-058] desktop right-click on an image opens the image menu at the pointer', async ({ browser, page }, testInfo) => {
  test.skip(isTouch(testInfo), 'desktop right-click only; touch is MENU-10');
  const { D, P, close } = await openBoth(browser, page, testInfo);
  const pt = await H.openImageMenu(D.page, D.ui, false);
  const m = await H.readMenu(D.page, D.ui);
  expect(m, 'menu opens on right-click').not.toBeNull();
  expect(m.head.trim()).toBe('light-1200x800 · 1200 × 800');
  // pimg: top-left at pointer +2 (or flipped left / pushed up when it does not fit) — L1655-1659
  const vp = D.page.viewportSize();
  const fitsRight = pt.x + 2 + m.rect.w <= vp.width - 8;
  if (fitsRight) expect(Math.abs(m.rect.x - (pt.x + 2))).toBeLessThanOrEqual(3);
  else expect(m.rect.right).toBeLessThanOrEqual(pt.x + 1);
  if (pt.y + 2 + m.rect.h <= vp.height - 8) expect(Math.abs(m.rect.y - (pt.y + 2))).toBeLessThanOrEqual(3);
  await H.openImageMenu(P.page, P.ui, false);
  await attachCompare(testInfo, 'MENU-09-desktop-rightclick', await H.viewShot(P.page), await H.viewShot(D.page));
  await close();
  expect(recordConsole(D.errors), 'console errors').toEqual([]);
});

test('[MENU-02][REG-058] image menu has pimg\'s items in pimg\'s order', async ({ page }, testInfo) => {
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, isTouch(testInfo));
  const m = await H.readMenu(page, S.ui);
  expect(m, 'menu opens').not.toBeNull();
  const got = core(m.rows).map((r) => (r === '-' ? '-' : r.t));
  const want = H.PIMG_IMAGE_MENU.map((r) => (r === '-' ? '-' : r.t));
  expect(got, 'labels, order and separators as pimg L1536-1563').toEqual(want);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-03] shortcut hints Ctrl+C, C, Ctrl+D, Del as plain text', async ({ page }, testInfo) => {
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, isTouch(testInfo));
  const m = await H.readMenu(page, S.ui);
  const keys = Object.fromEntries(core(m.rows).filter((r) => r !== '-' && r.k).map((r) => [r.t, r.k.replace('⌘', 'Ctrl+')]));
  expect(keys).toEqual({ 'Copy image': 'Ctrl+C', Crop: 'C', Duplicate: 'Ctrl+D', Delete: 'Del' });
  // pimg .pc-m-k: 12px / 800, no chip background
  const bg = await page.evaluate((ui) => getComputedStyle(document.querySelector(ui.menu).querySelector(ui.key)).backgroundColor, S.ui);
  expect(bg, 'shortcut has no chip background').toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-04] every row has an 18px icon', async ({ page }, testInfo) => {
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, isTouch(testInfo));
  const m = await H.readMenu(page, S.ui);
  const rows = core(m.rows).filter((r) => r !== '-');
  const missing = rows.filter((r) => !r.icon).map((r) => r.t);
  expect(missing, 'rows without an icon').toEqual([]);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-05][REG-060] Nano Banana 3 AI submenu has pimg\'s four items (not pressed)', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  await H.openImageMenu(page, S.ui, touch);
  const sub = await openSub(S, NANO, touch);
  expect(sub, 'Nano Banana 3 AI opens a submenu').not.toBeNull();
  expect(sub.rows.map((r) => r.t)).toEqual(H.PIMG_NANO_SUB);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-06] Flip submenu: Flip horizontally, Flip vertically', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  await H.openImageMenu(page, S.ui, touch);
  const sub = await openSub(S, 'Flip', touch);
  expect(sub, 'Flip opens a submenu').not.toBeNull();
  expect(sub.rows.map((r) => r.t)).toEqual(H.PIMG_FLIP_SUB);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-07] Split into pieces submenu: six layouts', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  await H.openImageMenu(page, S.ui, touch);
  const b = await H.rowBox(page, S.ui, 'Split into pieces');
  expect(b, 'row "Split into pieces" exists (pimg L1558; Q1, decided: build)').not.toBeNull();
  const sub = await openSub(S, 'Split into pieces', touch);
  expect(sub).not.toBeNull();
  expect(sub.rows.map((r) => r.t)).toEqual(H.PIMG_SPLIT_SUB);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-08] Delete is the last row, in the danger red', async ({ page }, testInfo) => {
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, isTouch(testInfo));
  const rows = (await H.readMenu(page, S.ui)).rows.filter((r) => r !== '-');
  const last = rows[rows.length - 1];
  expect(last.t).toBe('Delete');
  const [r, g, b] = last.color.match(/\d+/g).map(Number);
  expect(r > 190 && g < 100 && b < 120, `danger colour ~#D9435F, got ${last.color}`).toBe(true);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-22] right-click / long-press on empty canvas opens the canvas menu', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  if (touch) await deselect(S);
  const head = await canvasMenuHead(S, touch);
  expect(head).toBe('Canvas · 1 image');
  const m = await H.readMenu(page, S.ui);
  expect(H.labels(m)).toEqual(H.PIMG_CANVAS_MENU);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Touch gestures

test('[MENU-10][REG-099] long-press (550 ms) on an image opens the menu; lifting the finger presses nothing', async ({ browser, page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'touch only; desktop is MENU-09');
  const { D, P, close } = await openBoth(browser, page, testInfo);
  const pt = await H.openImageMenu(D.page, D.ui, true);
  const m = await H.readMenu(D.page, D.ui);
  expect(m, 'menu opens after a long-press').not.toBeNull();
  expect(m.head.trim()).toBe('light-1200x800 · 1200 × 800');
  // still open 600 ms later: the lifted finger did not activate the row under it (menuGuard, L1230)
  await D.page.waitForTimeout(600);
  expect(await H.menuOpen(D.page, D.ui), 'menu stays open after the finger lifts').toBe(true);
  const vp = D.page.viewportSize();
  expect(m.rect.x).toBeGreaterThanOrEqual(0);
  expect(m.rect.right).toBeLessThanOrEqual(vp.width);
  expect(pt).toBeTruthy();
  await H.openImageMenu(P.page, P.ui, true);
  const state = small(testInfo) ? 'phone-longpress' : 'landscape';
  await attachCompare(testInfo, `MENU-10-${state}`, await H.viewShot(P.page), await H.viewShot(D.page));
  await close();
  expect(recordConsole(D.errors), 'console errors').toEqual([]);
});

test('[MENU-11] a short tap / left click on an image does not open the menu', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const { inside } = await H.findImage(page);
  if (isTouch(testInfo)) await tap(page, inside.x, inside.y);
  else await page.mouse.click(inside.x, inside.y);
  await page.waitForTimeout(800);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-12] dragging an image (>8 px before 550 ms) does not open the menu', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const { inside } = await H.findImage(page);
  if (isTouch(testInfo)) await touchDrag(page, inside.x, inside.y, inside.x + 40, inside.y + 30, { steps: 40 }); // ~700 ms finger down
  else await mouseDrag(page, inside.x, inside.y, inside.x + 40, inside.y + 30);
  await page.waitForTimeout(700);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Submenus: flyout (>720) and in place (≤720)

test('[MENU-13] >720 px: Nano Banana 3 AI flies out beside the menu', async ({ browser, page }, testInfo) => {
  test.skip(small(testInfo), 'flyout layout is for widths above 720 px; phones are MENU-14');
  const touch = isTouch(testInfo);
  const { D, P, close } = await openBoth(browser, page, testInfo);
  await H.openImageMenu(D.page, D.ui, touch);
  const m = await H.readMenu(D.page, D.ui);
  const sub = await openSub(D, NANO, touch);
  expect(sub, 'submenu opens').not.toBeNull();
  expect(sub.position).toBe('absolute');
  const beside = sub.rect.x >= m.rect.right - 8 || sub.rect.x + sub.rect.w <= m.rect.x + 8;
  expect(beside, 'flyout sits to the right (or left, .is-left) of the menu, not inside it').toBe(true);
  const vp = D.page.viewportSize();
  expect(sub.rect.x).toBeGreaterThanOrEqual(0);
  expect(sub.rect.x + sub.rect.w).toBeLessThanOrEqual(vp.width);
  expect(sub.rect.y + sub.rect.h, 'flyout bottom clamped inside the editor (L1637)').toBeLessThanOrEqual(vp.height);
  await H.openImageMenu(P.page, P.ui, touch);
  await openSub(P, NANO, touch);
  const state = touch ? 'landscape-nano-flyout' : 'desktop-nano-flyout';
  await attachCompare(testInfo, `MENU-13-${state}`, await H.viewShot(P.page), await H.viewShot(D.page));
  await close();
  expect(recordConsole(D.errors), 'console errors').toEqual([]);
});

test('[MENU-13] desktop: hovering a plain row closes an open flyout', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hover is desktop only');
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, false);
  expect(await openSub(S, NANO, false)).not.toBeNull();
  await H.hoverRow(page, await H.rowBox(page, S.ui, 'Rotate left'));
  expect(await H.readSub(page, S.ui), 'flyout closed').toBeNull();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-14][REG-099] ≤720 px: tapping Nano Banana 3 AI expands it in place, tapping again collapses', async ({ browser, page }, testInfo) => {
  test.skip(!isTouch(testInfo) || !small(testInfo), 'phone portrait (≤720 px) touch only');
  const { D, P, close } = await openBoth(browser, page, testInfo);
  await H.openImageMenu(D.page, D.ui, true);
  const before = await H.readMenu(D.page, D.ui);
  const nb = await H.rowBox(D.page, D.ui, NANO);
  expect(nb, 'Nano Banana 3 AI row').not.toBeNull();
  await tap(D.page, nb.x + 40, nb.y + nb.h / 2);
  await D.page.waitForTimeout(350);
  const sub = await H.readSub(D.page, D.ui);
  expect(sub, 'one tap expands the submenu').not.toBeNull();
  expect(sub.position, 'in place, not a flyout').toBe('static');
  expect(sub.rect.y, 'expands below the row').toBeGreaterThanOrEqual(nb.y + nb.h - 2);
  expect(sub.rect.x).toBeGreaterThanOrEqual(before.rect.x);
  expect(sub.rect.x + sub.rect.w).toBeLessThanOrEqual(before.rect.right + 1);
  expect(sub.rows.map((r) => r.t)).toEqual(H.PIMG_NANO_SUB);
  expect(await H.menuOpen(D.page, D.ui), 'menu stays open').toBe(true);
  // pimg reference for the compare (its first tap in Chromium emulation toggles shut, so tap until open)
  await H.openImageMenu(P.page, P.ui, true);
  await openSub(P, NANO, true);
  await attachCompare(testInfo, 'MENU-14-phone-nano-expanded', await H.viewShot(P.page), await H.viewShot(D.page));
  const nb2 = await H.rowBox(D.page, D.ui, NANO);
  await tap(D.page, nb2.x + 40, nb2.y + nb2.h / 2);
  await D.page.waitForTimeout(350);
  expect(await H.readSub(D.page, D.ui), 'second tap collapses').toBeNull();
  expect(await H.menuOpen(D.page, D.ui), 'menu itself stays open').toBe(true);
  await close();
  expect(recordConsole(D.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Placement, scroll, close

test('[MENU-15] menu stays inside the viewport (8 px margin)', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  await H.openImageMenu(page, S.ui, touch);
  const m = await H.readMenu(page, S.ui);
  const vp = page.viewportSize();
  expect(m.rect.x).toBeGreaterThanOrEqual(7);
  expect(m.rect.y).toBeGreaterThanOrEqual(7);
  expect(m.rect.right).toBeLessThanOrEqual(vp.width - 7);
  // 844x390: pimg's flyout layout has no max-height and clips at the viewport bottom (spec MENU-15) — not asserted
  if (vp.height > 500) expect(m.rect.bottom).toBeLessThanOrEqual(vp.height - 7);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-15] desktop: right-click near the bottom-right flips the menu left of the pointer and up', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'desktop right-click');
  const S = await openSut(page);
  const { img } = await H.findImage(page);
  const vp = page.viewportSize();
  const pt = { x: Math.min(img.x + img.w - 15, vp.width - 30), y: Math.min(img.y + img.h - 15, vp.height - 30) };
  await H.openImageMenu(page, S.ui, false, pt);
  const m = await H.readMenu(page, S.ui);
  expect(m).not.toBeNull();
  if (pt.x + 2 + m.rect.w > vp.width - 8) expect(m.rect.right, 'opens left of the pointer').toBeLessThanOrEqual(pt.x + 1);
  expect(m.rect.y, 'pushed up').toBeLessThan(pt.y);
  expect(m.rect.bottom).toBeLessThanOrEqual(vp.height - 7);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-16] ≤720 px: long menu scrolls inside itself; Delete reachable with Nano expanded', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo) || !small(testInfo), 'phone portrait only');
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, true);
  const sub = await openSub(S, NANO, true);
  expect(sub).not.toBeNull();
  const m = await H.readMenu(page, S.ui);
  const vp = page.viewportSize();
  expect(m.rect.bottom, 'menu bottom inside the viewport').toBeLessThanOrEqual(vp.height - 7);
  expect(m.rect.y).toBeGreaterThanOrEqual(7);
  expect(m.overflowY).toMatch(/auto|scroll/);
  const winScroll0 = await page.evaluate(() => scrollY);
  // swipe up inside the menu, on the header strip area of the list, with a real finger
  const x = m.rect.x + m.rect.w / 2;
  for (let i = 0; i < 3; i++) await touchDrag(page, x, m.rect.bottom - 40, x, m.rect.y + 80, { steps: 10 });
  await page.waitForTimeout(400);
  const m2 = await H.readMenu(page, S.ui);
  expect(m2, 'menu still open after scrolling').not.toBeNull();
  const del = m2.rows.filter((r) => r !== '-').pop();
  expect(del.t).toBe('Delete');
  expect(del.y + del.h, 'Delete row scrolled into the menu box').toBeLessThanOrEqual(m2.rect.bottom + 1);
  expect(await page.evaluate(() => scrollY), 'page behind does not scroll').toBe(winScroll0);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-17] pointer down outside the menu closes it', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  const bp = touch ? await H.blankPoint(page) : null;
  await H.openImageMenu(page, S.ui, touch);
  const m = await H.readMenu(page, S.ui);
  const vp = page.viewportSize();
  // a point outside the menu, on the canvas
  const out = touch ? bp : { x: m.rect.x > 300 ? m.rect.x - 100 : m.rect.right + 60, y: 140 };
  if (out.x > m.rect.x && out.x < m.rect.right && out.y > m.rect.y && out.y < m.rect.bottom) out.x = m.rect.x > vp.width / 2 ? m.rect.x - 20 : Math.min(vp.width - 5, m.rect.right + 15);
  if (touch) await tap(page, out.x, out.y); else await page.mouse.click(out.x, out.y);
  await page.waitForTimeout(300);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-17] Esc closes the menu', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const S = await openSut(page);
  await H.openImageMenu(page, S.ui, false);
  expect(await H.menuOpen(page, S.ui)).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-18] Shift+F10 opens the menu on the selection; arrows move focus; Esc closes', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const S = await openSut(page);
  const { inside } = await H.findImage(page);
  await page.mouse.click(inside.x, inside.y); // select
  await page.waitForTimeout(300);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  expect(await H.menuOpen(page, S.ui), 'Shift+F10 opens the menu').toBe(true);
  const focused = () => page.evaluate((ui) => { const a = document.activeElement; return a && a.closest(ui.menu.split(':')[0]) ? (a.querySelector(ui.label) || a).textContent.trim() : null; }, S.ui);
  const f0 = await focused();
  expect(f0, 'first row focused').not.toBeNull();
  await page.keyboard.press('ArrowDown');
  const f1 = await focused();
  expect(f1, 'ArrowDown moves focus to the next row').not.toBe(f0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Every visible local item does something (REG-089). AI rows are never pressed.

async function pressTop(S, label, touch) {
  const b = await H.rowBox(S.page, S.ui, label);
  expect(b, `row "${label}"`).not.toBeNull();
  await H.pressRow(S.page, b, touch, label);
  await S.page.waitForTimeout(500);
}

test('[MENU-19][REG-089] Rotate left rotates the picture (header shows 800 × 1200)', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  const pt = await H.openImageMenu(page, S.ui, touch);
  await pressTop(S, 'Rotate left', touch);
  expect(await H.menuOpen(page, S.ui), 'menu closes').toBe(false);
  await H.openImageMenu(page, S.ui, touch, pt);
  const m = await H.readMenu(page, S.ui);
  expect(m && m.head.trim()).toBe('light-1200x800 · 800 × 1200');
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-19][REG-089] Flip › Flip horizontally mirrors the picture', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  const before = await markerAt(page);
  await H.openImageMenu(page, S.ui, touch);
  expect(await openSub(S, 'Flip', touch)).not.toBeNull();
  const sub = await H.readSub(page, S.ui);
  const row = sub.rows.find((r) => r.t === 'Flip horizontally');
  if (touch) await tap(page, row.x + 30, row.y + row.h / 2); else await page.mouse.click(row.x + 30, row.y + row.h / 2);
  await page.waitForTimeout(600);
  expect(await H.menuOpen(page, S.ui), 'menu closes').toBe(false);
  const after = await markerAt(page);
  expect(after, 'red corner marker still on screen').not.toBeNull();
  expect(after.x, 'marker moved from the left edge to the right edge').toBeGreaterThan(before.x + before.w * 3);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-19][REG-089] Duplicate adds a copy; Send to back / Bring to front close the menu', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  const pt = await H.openImageMenu(page, S.ui, touch);
  await pressTop(S, 'Duplicate', touch);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  for (const label of ['Send to back', 'Bring to front']) {
    await H.openImageMenu(page, S.ui, touch, pt);
    await pressTop(S, label, touch);
    expect(await H.menuOpen(page, S.ui), `${label} closes the menu`).toBe(false);
  }
  if (touch) await deselect(S);
  else { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  expect(await canvasMenuHead(S, touch)).toBe('Canvas · 2 images');
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[MENU-19][REG-089] Delete removes the picture', async ({ page }, testInfo) => {
  const S = await openSut(page);
  const touch = isTouch(testInfo);
  await H.openImageMenu(page, S.ui, touch);
  await pressTop(S, 'Delete', touch);
  expect(await H.menuOpen(page, S.ui)).toBe(false);
  expect(await markerAt(page), 'picture gone from the canvas').toBeNull();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Phone toolbars (REG-008 / REG-009)

/** Visible bottom toolbars and side panels on a phone. */
async function phoneBars(S) {
  const t = await H.toolbars(S.page, S.ui);
  const vp = S.page.viewportSize();
  const bottom = ['rail', 'dock'].filter((k) => t[k].visible && t[k].rect.y > vp.height / 2);
  return { t, bottom };
}

test('[MENU-20][REG-008] phone, nothing selected: one bottom toolbar, no Edit / Export panel', async ({ browser, page }, testInfo) => {
  test.skip(!isTouch(testInfo) || !small(testInfo), 'phone portrait only');
  const { D, P, close } = await openBoth(browser, page, testInfo);
  await deselect(D); await deselect(P);
  const d = await phoneBars(D), p = await phoneBars(P);
  expect(p.bottom.length, 'pimg sanity: one bottom toolbar').toBe(1);
  expect(p.t.panel.visible).toBe(false);
  expect(d.bottom.length, 'exactly one bottom toolbar').toBe(1);
  expect(d.t.panel.visible, 'no right/Edit panel by default').toBe(false);
  const exportVisible = await D.page.evaluate(() => [...document.querySelectorAll('body *')].some((e) => {
    if (e.children.length) return false;
    const t = e.textContent.trim(); if (!/^(Export|Image size|Quality)$/.test(t)) return false;
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden';
  }));
  expect(exportVisible, 'no Export / Image size section on screen').toBe(false);
  await attachCompare(testInfo, 'MENU-20-phone-default-toolbars', await H.viewShot(P.page), await H.viewShot(D.page));
  await close();
  expect(recordConsole(D.errors), 'console errors').toEqual([]);
});

test('[MENU-21][REG-009] phone, image selected: settings panel opens only from the dock Settings button', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo) || !small(testInfo), 'phone portrait only');
  const S = await openSut(page);
  await deselect(S);
  const { inside } = await H.findImage(page);
  await tap(page, inside.x, inside.y);
  await page.waitForTimeout(500);
  const sel = await phoneBars(S);
  expect(sel.bottom.length, 'one bottom toolbar while selected').toBe(1);
  expect(sel.t.panel.visible, 'panel stays hidden after selecting').toBe(false);
  const settings = page.locator(S.ui.dock).getByRole('button', { name: 'Settings', exact: true });
  const sb = await settings.boundingBox();
  expect(sb, 'dock Settings button').not.toBeNull();
  await tap(page, sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.waitForTimeout(500);
  expect((await H.toolbars(page, S.ui)).panel.visible, 'Settings opens the panel').toBe(true);
  await tap(page, sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.waitForTimeout(500);
  expect((await H.toolbars(page, S.ui)).panel.visible, 'second tap closes it').toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});
