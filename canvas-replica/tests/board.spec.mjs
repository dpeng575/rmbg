import { recordConsole } from '../lib/console.mjs';
// Board region ("New board" blank page). Spec: spec/board.md. Regression rows: REG-052 059 065 066 069 070 080 081 085 090 097.
// Real input only (mouse on desktop, CDP touch on touch projects). Assertions read the DOM and screenshot pixels,
// so the same file runs against pimg with BOARD_SUT=pimg as a sanity check of the assertions.
import { test, expect } from '@playwright/test';
import { isTouch, cursorAt } from '../lib/input.mjs';
import { attachCompare } from '../lib/compare.mjs';
import {
  SUT, gate, Q, open, press, pressEl, center, drag, contextMenuAt, setupBoard, fitAll, addViaDock,
  grab, grabBuf, frameOf, lines, blob, redMarkers, share, pixel, titleBand, longTasksDuring, waitToast, tipOf,
  isAccent, isMint, isDark, isWhite, isGreyTitle,
} from './helpers/board.mjs';

test.setTimeout(150_000); // two sites (draft + pimg compare) over a slow shared link

const NARROW = (ti) => ti.project.use.viewport.width <= 720; // pimg's phone layout breakpoint (max-width:720px)
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** Run the same steps on pimg in a second context and return its screenshot (null if pimg is unreachable). */
async function pimgShot(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const ctx = await browser.newContext({ ...testInfo.project.use });
  try {
    const page = await ctx.newPage();
    return await steps(page);
  } catch (e) {
    testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
async function compare(testInfo, name, pimgBuf, draftBuf) {
  if (pimgBuf && draftBuf) await attachCompare(testInfo, name, pimgBuf, draftBuf);
}

/** A point on the empty canvas next to the board (left of it if there is room, else below, else right). */
function emptyPoint(f, testInfo) {
  const { width: W, height: H } = testInfo.project.use.viewport;
  if (f.x - 40 > 95) return { x: Math.round(f.x - 40), y: Math.round(Math.min(f.y + f.h / 2, H - 140)) };
  if (f.y + f.h + 40 < H - 170) return { x: Math.round(f.x + f.w / 2), y: Math.round(f.y + f.h + 40) };
  return { x: Math.round(Math.min(W - 20, f.x + f.w + 30)), y: Math.round(f.y + 40) };
}
/** After adding the light fixture to a board the selected frame is the image (pimg) or still the board: return the board rect. */
function boardFromFrame(f) {
  if (f.w / Math.max(1, f.h) > 1.3) { // image 864×576 placed at (108, 252) on a 1080 board
    const z = f.w / 864;
    return { x: f.x - 108 * z, y: f.y - 252 * z, w: 1080 * z, h: 1080 * z, z, image: f };
  }
  const z = f.w / 1080;
  return { x: f.x, y: f.y, w: f.w, h: f.w, z };
}
/** Board with the light picture on it, board selected, everything fitted in view. */
async function boardWithImage(page, testInfo, { fit = true, site = SUT } = {}) {
  const o = await setupBoard(page, testInfo, site);
  await addViaDock(page, testInfo);
  if (fit) await fitAll(page, testInfo);
  let f = frameOf(await grab(page));
  expect(f, 'a selection frame after adding a picture to the board').not.toBeNull();
  const b = boardFromFrame(f);
  if (b.image) { // select the board: press its empty top band (above the picture)
    await press(page, testInfo, b.x + b.w * 0.5, b.y + b.h * 0.08);
    f = frameOf(await grab(page));
    expect(f, 'board frame after pressing the board').not.toBeNull();
  }
  return { ...o, f };
}

// ---------------------------------------------------------------------------------------------------------------

test('[BOARD-01] New board button: rail position, label and tooltip as pimg', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  const btn = page.locator(Q.newBoard).first();
  await expect(btn).toBeVisible();
  expect(await btn.getAttribute('aria-label')).toBe('New board');
  expect(await tipOf(btn)).toBe('New board: a blank page of any size');
  // order in the rail: right after the AI button, right before Add text
  const order = await btn.evaluate((b) => [...b.parentElement.querySelectorAll('button')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => e.getAttribute('aria-label') || ''));
  const i = order.indexOf('New board');
  expect(order[i - 1], 'button before New board').toMatch(/Nano Banana 3 AI/);
  expect(order[i + 1], 'button after New board').toMatch(/^Add text/);
  if (!isTouch(testInfo)) {
    const c = await center(btn);
    await page.mouse.move(c.x, c.y);
    await page.waitForTimeout(700);
    const tip = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.matches('button') && e.children.length < 3 && /^New board: a blank page of any size$/.test(e.textContent.trim())).length);
    expect(tip, 'hover shows a tooltip with the full text').toBeGreaterThan(0);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-02][REG-052] New board creates a selected 1080 × 1080 board with a toast', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const toast = await waitToast(page, /New board/);
  expect(toast).toBe('New board 1080 × 1080. Drop, paste or add pictures onto it.');
  const p = await grab(page);
  const f = frameOf(p);
  expect(f, 'selection frame of the new board').not.toBeNull();
  expect(near(f.w, f.h, 4), `square frame ${f.w}×${f.h}`).toBe(true);
  expect(share(p, isWhite, { x: f.x + 8, y: f.y + 8, w: f.w - 16, h: Math.min(f.h, 200) - 16 }), 'white board fill').toBeGreaterThan(0.9);
  if (!NARROW(testInfo)) {
    await expect(page.locator(Q.panelW).first()).toHaveValue('1080');
    await expect(page.locator(Q.panelH).first()).toHaveValue('1080');
  }
  const draft = await grabBuf(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await setupBoard(pp, testInfo, 'pimg'); return grabBuf(pp); });
  await compare(testInfo, 'BOARD-02-board-selected', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-03][REG-066] board selection shows a frame with 4 corner dots and 4 side pills', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const p = await grab(page);
  const f = frameOf(p);
  expect(f).not.toBeNull();
  const H = testInfo.project.use.viewport.height;
  const pts = [
    ['nw', f.x, f.y], ['n', f.x + f.w / 2, f.y], ['ne', f.x + f.w, f.y], ['e', f.x + f.w, f.y + f.h / 2],
    ['se', f.x + f.w, f.y + f.h], ['s', f.x + f.w / 2, f.y + f.h], ['sw', f.x, f.y + f.h], ['w', f.x, f.y + f.h / 2],
  ].filter(([, , y]) => y < H - 4);
  for (const [k, x, y] of pts) {
    const c = pixel(p, x, y);
    expect(c.every((v) => v > 235), `${k} handle has a white centre (got ${c})`).toBe(true);
    // accent ring/stroke around the handle, outside the frame line
    const ring = share(p, isAccent, { x: x - 9, y: y - 9, w: 18, h: 18 });
    expect(ring, `${k} handle has an accent outline`).toBeGreaterThan(0.08);
  }
  // pills are elongated along the edge: on the n handle, white extends ±9px horizontally but not vertically
  const n = [pixel(p, f.x + f.w / 2 - 8, f.y), pixel(p, f.x + f.w / 2 + 8, f.y)];
  expect(n.every((c) => c.every((v) => v > 235)), 'top handle is a horizontal pill').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-04] board title: accent while selected, grey when not, constant small size; empty canvas deselects', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  let p = await grab(page);
  const f = frameOf(p);
  expect(f).not.toBeNull();
  const t1 = titleBand(p, f, isAccent);
  expect(t1.count, 'accent title above the selected board').toBeGreaterThan(40);
  expect(t1.height, `title glyph height ${t1.height}px (12px font)`).toBeLessThanOrEqual(16);
  expect(t1.height).toBeGreaterThanOrEqual(8);
  const e = emptyPoint(f, testInfo);
  await press(page, testInfo, e.x, e.y);
  await page.waitForTimeout(300);
  p = await grab(page);
  expect(frameOf(p), 'no selection frame after pressing the empty canvas').toBeNull();
  await expect(page.locator(Q.dockDup)).toHaveCount(0);
  const t2 = titleBand(p, f, isGreyTitle);
  expect(t2.count, 'grey title (#8A80A3) on the unselected board').toBeGreaterThan(40);
  expect(share(p, isWhite, { x: f.x + 8, y: f.y + 8, w: f.w - 16, h: Math.min(f.h, 200) - 16 }), 'board stays on the canvas').toBeGreaterThan(0.9);
  const draft = await grabBuf(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await setupBoard(pp, testInfo, 'pimg');
    const ff = frameOf(await grab(pp)); const ee = emptyPoint(ff, testInfo);
    await press(pp, testInfo, ee.x, ee.y); await pp.waitForTimeout(300); return grabBuf(pp);
  });
  await compare(testInfo, 'BOARD-04-board-empty', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-05][REG-069] hovering board handles shows resize cursors, inside shows move', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hover cursors exist only for a mouse');
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  expect(f).not.toBeNull();
  const want = [
    ['nw', f.x, f.y, 'nwse-resize'], ['n', f.x + f.w / 2, f.y, 'ns-resize'], ['ne', f.x + f.w, f.y, 'nesw-resize'],
    ['e', f.x + f.w, f.y + f.h / 2, 'ew-resize'], ['se', f.x + f.w, f.y + f.h, 'nwse-resize'], ['s', f.x + f.w / 2, f.y + f.h, 'ns-resize'],
    ['sw', f.x, f.y + f.h, 'nesw-resize'], ['w', f.x, f.y + f.h / 2, 'ew-resize'], ['inside', f.x + f.w * 0.3, f.y + f.h * 0.3, 'move'],
  ];
  const got = {};
  for (const [k, x, y] of want) got[k] = await cursorAt(page, x, y);
  expect(got).toEqual(Object.fromEntries(want.map(([k, , , c]) => [k, c])));
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-06][REG-052] dragging a corner handle resizes the board freely', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  expect(f).not.toBeNull();
  const dx = -Math.round(f.w * 0.2), dy = -Math.round(f.h * 0.1);
  let mid = null;
  await drag(page, testInfo, f.x + f.w, f.y + f.h, f.x + f.w + dx, f.y + f.h + dy, async () => { mid = await grabBuf(page); });
  const g = frameOf(await grab(page));
  expect(g, 'frame after resizing').not.toBeNull();
  expect(near(g.x, f.x, 3) && near(g.y, f.y, 3), 'top-left corner stays put').toBe(true);
  expect(near(g.w, f.w + dx, 5), `width ${g.w} ≈ ${f.w + dx}`).toBe(true);
  expect(near(g.h, f.h + dy, 5), `height ${g.h} ≈ ${f.h + dy} (no ratio lock without Shift)`).toBe(true);
  if (!NARROW(testInfo)) {
    const z = f.w / 1080;
    const w = Number(await page.locator(Q.panelW).first().inputValue());
    expect(near(w, 1080 + dx / z, 12), `panel W ${w}`).toBe(true);
  }
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await setupBoard(pp, testInfo, 'pimg'); const ff = frameOf(await grab(pp)); let b = null;
    await drag(pp, testInfo, ff.x + ff.w, ff.y + ff.h, ff.x + ff.w + dx, ff.y + ff.h + dy, async () => { b = await grabBuf(pp); });
    return b;
  });
  await compare(testInfo, 'BOARD-06-board-resizing', ref, mid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-07] Shift + corner drag keeps the board ratio', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'Shift needs a keyboard');
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  await page.keyboard.down('Shift');
  await drag(page, testInfo, f.x + f.w, f.y + f.h, f.x + f.w - 150, f.y + f.h - 40);
  await page.keyboard.up('Shift');
  const g = frameOf(await grab(page));
  expect(g).not.toBeNull();
  expect(near(g.w, g.h, 4), `still square: ${g.w}×${g.h}`).toBe(true);
  expect(g.w).toBeLessThan(f.w - 30);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-08] dragging a side pill changes only that dimension', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  const dx = -Math.round(f.w * 0.25);
  await drag(page, testInfo, f.x + f.w, f.y + f.h / 2, f.x + f.w + dx, f.y + f.h / 2 + 30);
  const g = frameOf(await grab(page));
  expect(g).not.toBeNull();
  expect(near(g.w, f.w + dx, 5), `width ${g.w} ≈ ${f.w + dx}`).toBe(true);
  expect(near(g.h, f.h, 4), `height unchanged ${g.h} ≈ ${f.h}`).toBe(true);
  expect(near(g.x, f.x, 3)).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-09][REG-065] dragging a board by its empty area moves it; no marquee, no pan', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT, { fit: true });
  const p0 = await grab(page);
  const f = frameOf(p0);
  expect(f).not.toBeNull();
  const ref0 = blob(p0, isDark);
  expect(ref0, 'dark reference picture visible next to the board').not.toBeNull();
  const v0 = lines(p0, isAccent).v.length;
  // drag left/down: after Fit the board's right edge sits next to the side panel on wide screens
  const dx = -Math.round(Math.min(60, f.w * 0.25)), dy = Math.round(Math.min(50, f.h * 0.2));
  const sx = f.x + f.w * 0.5, sy = f.y + f.h * 0.5;
  const during = await drag(page, testInfo, sx, sy, sx + dx, sy + dy, async () => grab(page));
  const fm = frameOf(during);
  expect(fm, 'board frame during the drag').not.toBeNull();
  expect(lines(during, isAccent).v.length, 'no extra marquee lines while dragging').toBeLessThanOrEqual(v0);
  const p1 = await grab(page);
  const g = frameOf(p1);
  expect(g).not.toBeNull();
  expect(near(g.x - f.x, dx, 8) && near(g.y - f.y, dy, 8), `board moved by (${g.x - f.x}, ${g.y - f.y}), wanted (${dx}, ${dy})`).toBe(true);
  const ref1 = blob(p1, isDark);
  expect(near(ref1.cx, ref0.cx, 3) && near(ref1.cy, ref0.cy, 3), 'picture outside the board did not move (not a pan)').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-10] the title band above the board grabs the board', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  const e = emptyPoint(f, testInfo);
  await press(page, testInfo, e.x, e.y);
  expect(frameOf(await grab(page)), 'deselected first').toBeNull();
  await drag(page, testInfo, f.x + 20, f.y - 10, f.x + 20 + 30, f.y - 10 + 30);
  const g = frameOf(await grab(page));
  expect(g, 'pressing the title selects the board').not.toBeNull();
  expect(near(g.x - f.x, 30, 8) && near(g.y - f.y, 30, 8), `moved by (${g.x - f.x}, ${g.y - f.y})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-11][REG-081] moving a board moves everything on it', async ({ page }, testInfo) => {
  const { errors, f } = await boardWithImage(page, testInfo);
  const p0 = await grab(page);
  const red0 = redMarkers(p0), dark0 = blob(p0, isDark);
  expect(red0.length, 'the picture on the board is visible').toBe(1);
  const dx = Math.round(Math.min(50, f.w * 0.2)), dy = 30;
  const sx = f.x + f.w * 0.5, sy = f.y + f.h * 0.08;
  await drag(page, testInfo, sx, sy, sx + dx, sy + dy);
  const p1 = await grab(page);
  const g = frameOf(p1);
  expect(g).not.toBeNull();
  expect(near(g.x - f.x, dx, 8), 'board moved').toBe(true);
  const red1 = redMarkers(p1);
  expect(red1.length).toBe(1);
  expect(near(red1[0] - red0[0], g.x - f.x, 4), `picture moved with the board (${red1[0] - red0[0]} vs ${g.x - f.x})`).toBe(true);
  if (dark0) { const dark1 = blob(p1, isDark); expect(near(dark1.cx, dark0.cx, 3), 'picture off the board stays').toBe(true); }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-12][REG-052] "Add pictures to the board" places the picture centred on the board, ≤ 80 %', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f0 = frameOf(await grab(page));
  await addViaDock(page, testInfo);
  const p = await grab(page);
  const f = frameOf(p);
  expect(f).not.toBeNull();
  const b = boardFromFrame(f);
  const red = redMarkers(p);
  expect(red.length, 'picture visible').toBe(1);
  // the picture's red corner marker sits at 10 % of the board width from the board's left edge (margin = 10 % of the short side)
  expect(near(red[0] - b.x, (108 + 60 * 0.72) * b.z, 6), `picture left margin (${Math.round(red[0] - b.x)}px)`).toBe(true);
  expect(near(b.w, f0.w, 6), 'board was not resized').toBe(true);
  const draft = await grabBuf(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await setupBoard(pp, testInfo, 'pimg'); await addViaDock(pp, testInfo); return grabBuf(pp); });
  await compare(testInfo, 'BOARD-12-board-with-image', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-13][REG-059] dragging a picture onto a board attaches it to the board', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT, { fit: true });
  const p0 = await grab(page);
  const f = frameOf(p0), d0 = blob(p0, isDark);
  expect(f).not.toBeNull(); expect(d0).not.toBeNull();
  // drop the dark picture on the board's centre
  await drag(page, testInfo, d0.cx, d0.cy, f.x + f.w / 2, f.y + f.h / 2, null, 16);
  const p1 = await grab(page);
  const d1 = blob(p1, isDark);
  expect(near(d1.cx, f.x + f.w / 2, 10), 'picture dropped on the board').toBe(true);
  // select the board by its empty left margin and move it
  await press(page, testInfo, f.x + f.w * 0.05, f.y + f.h / 2);
  const g0 = frameOf(await grab(page));
  expect(g0, 'board selected via its margin').not.toBeNull();
  const dx = Math.round(Math.min(50, f.w * 0.2));
  await drag(page, testInfo, f.x + f.w * 0.05, f.y + f.h / 2, f.x + f.w * 0.05 + dx, f.y + f.h / 2 + 20);
  const p2 = await grab(page);
  const g1 = frameOf(p2), d2 = blob(p2, isDark);
  expect(g1).not.toBeNull();
  expect(near(g1.x - g0.x, dx, 8), 'board moved').toBe(true);
  expect(near(d2.cx - d1.cx, g1.x - g0.x, 4), `dropped picture moved with the board (${d2.cx - d1.cx})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-14][REG-080] moving or resizing a picture inside a board shows snap guides', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  await addViaDock(page, testInfo);
  const f = frameOf(await grab(page));
  const b = boardFromFrame(f);
  const img = { x: b.x + 108 * b.z, y: b.y + 252 * b.z, w: 864 * b.z, h: 576 * b.z };
  // 1) move: drag the picture sideways; its centre stays on the board's horizontal centre line → mint guide
  const sx = img.x + img.w * 0.6, sy = img.y + img.h * 0.6;
  const p1 = await drag(page, testInfo, sx, sy, sx - 24, sy + 1, async () => grab(page));
  const g1 = lines(p1, isMint, { min: 60, gap: 3 });
  expect(g1.v.length + g1.h.length, 'mint snap guide while moving inside the board').toBeGreaterThan(0);
  // 2) resize: select it and drag its right pill towards the board's right edge → guide on the board edge
  const f2 = frameOf(await grab(page));
  expect(f2, 'picture selected').not.toBeNull();
  const right = b.x + b.w;
  const p2 = await drag(page, testInfo, f2.x + f2.w, f2.y + f2.h / 2, right - 2, f2.y + f2.h / 2, async () => grab(page));
  const g2 = lines(p2, isMint, { min: 60, gap: 3 });
  expect(g2.v.length + g2.h.length, 'mint snap guide while resizing inside the board').toBeGreaterThan(0);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-15][REG-070] Duplicate board: the copy is a board with its contents, selected, to the right', async ({ page }, testInfo) => {
  const { errors, f } = await boardWithImage(page, testInfo);
  await pressEl(page, testInfo, page.locator(Q.dockDup));
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  const p = await grab(page);
  const g = frameOf(p);
  expect(g, 'the copy is selected with the board frame').not.toBeNull();
  expect(near(g.w, g.h, 5) || g.h < g.w, `board-shaped frame ${g.w}×${g.h}`).toBe(true);
  const red = redMarkers(p);
  expect(red.length, 'picture copied onto the new board').toBe(2);
  expect(red[0] < g.x && red[1] > g.x, 'copy sits to the right of the original').toBe(true);
  await expect(page.locator(Q.dockDup), 'board toolbar still shown for the copy').toHaveCount(1);
  expect(titleBand(p, g, isAccent).count, 'copy has the board title').toBeGreaterThan(30);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-16] Delete board: board disappears, toast, undo brings it back', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  await pressEl(page, testInfo, page.locator(Q.dockDel));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  expect(await waitToast(page, /Board removed/)).toMatch(/^Board removed/);
  let p = await grab(page);
  expect(frameOf(p), 'no frame').toBeNull();
  expect(share(p, isWhite, { x: f.x + 8, y: f.y + 8, w: f.w - 16, h: Math.min(f.h, 200) - 16 }), 'white page gone').toBeLessThan(0.5);
  await pressEl(page, testInfo, page.locator('[data-act="undo"]:visible, #cv-undo:visible'));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  p = await grab(page);
  expect(share(p, isWhite, { x: f.x + 8, y: f.y + 8, w: f.w - 16, h: Math.min(f.h, 200) - 16 }), 'undo restores the board').toBeGreaterThan(0.9);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-16][REG-090] deleting a board deletes everything on it', async ({ page }, testInfo) => {
  // dong peng (01a2b681 · 12-27) asks for this; pimg itself keeps the pictures ("Board removed (the pictures on it stay)").
  test.fail(SUT === 'pimg', 'pimg keeps the pictures (L2905-L2910); REG-090 asks for them to go with the board');
  const { errors } = await boardWithImage(page, testInfo);
  expect(redMarkers(await grab(page)).length).toBe(1);
  await pressEl(page, testInfo, page.locator(Q.dockDel));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const p = await grab(page);
  expect(frameOf(p), 'board gone').toBeNull();
  expect(redMarkers(p).length, 'picture that was on the board is gone too').toBe(0);
  expect(blob(p, isDark), 'picture that was not on the board stays').not.toBeNull();
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-17] keyboard: Ctrl+D duplicates, Del deletes, Ctrl+Z undoes', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard shortcuts are a desktop feature');
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(800);
  let g = frameOf(await grab(page));
  expect(g, 'copy selected').not.toBeNull();
  expect(g.w < f.w - 10 || g.x > f.x + 10, 'view changed to show the copy next to the original').toBe(true);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(400);
  expect(frameOf(await grab(page)), 'Del removed the selected board').toBeNull();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const p = await grab(page);
  expect(share(p, isWhite, { x: g.x + 8, y: g.y + 8, w: g.w - 16, h: Math.min(g.h, 120) - 16 }), 'Ctrl+Z restored it').toBeGreaterThan(0.9);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-18][REG-066] board toolbar (dock): buttons, order and tooltips as pimg', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const grp = page.locator(Q.dockGroup).first();
  await grp.scrollIntoViewIfNeeded().catch(() => {});
  await expect(grp, 'board group of the dock is shown').toBeVisible();
  const items = await grp.evaluate((g) => [...g.children].filter((e) => e.offsetParent || e.getClientRects().length).map((e) => {
    if (e.tagName !== 'BUTTON') return '|';
    const tip = e.getAttribute('data-tip') || e.getAttribute('title') || '';
    const txt = [...e.querySelectorAll('span')].filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.textContent.trim()).join('/');
    return (e.getAttribute('aria-label') || '') + '#' + tip + '#' + txt;
  }));
  const want = [
    'Add pictures to the board#Add pictures to the board#',
    'Duplicate board#Duplicate board (Ctrl+D)#',
    'Delete board#Delete board (Del)#',
    '|',
    'Copy board#Copy board (Ctrl+C)#',
  ];
  expect(items.slice(0, 5)).toEqual(want);
  expect(items[5], 'Download pill').toMatch(NARROW(testInfo) ? /##Download board\/Save$|##Save$/ : /##Download board$/);
  if (NARROW(testInfo)) expect(items[6]).toBe('Board settings#Board settings#');
  else expect(items.length, 'no Board settings button on wide screens').toBe(6);
  const box = await grp.boundingBox();
  const draft = await page.screenshot({ clip: { x: 0, y: Math.max(0, box.y - 20), width: testInfo.project.use.viewport.width, height: box.height + 40 } });
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await setupBoard(pp, testInfo, 'pimg'); const gg = pp.locator(Q.dockGroup).first(); await gg.scrollIntoViewIfNeeded(); const bb = await gg.boundingBox();
    return pp.screenshot({ clip: { x: 0, y: Math.max(0, bb.y - 20), width: testInfo.project.use.viewport.width, height: bb.height + 40 } });
  });
  await compare(testInfo, 'BOARD-18-board-dock', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-19][REG-066] a board on an otherwise empty canvas still gets its toolbar', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT, { images: [] });
  if (!isTouch(testInfo)) { // pimg starts in hand mode on a mouse; the board is still selected right after creation
    expect(frameOf(await grab(page)), 'new board selected').not.toBeNull();
  }
  const grp = page.locator(Q.dockGroup).first();
  await grp.scrollIntoViewIfNeeded().catch(() => {});
  await expect(grp).toBeVisible();
  await expect(page.locator(Q.dockDup)).toHaveCount(1);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-20] board settings: size, presets, background controls', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  if (NARROW(testInfo)) {
    await expect(page.getByText('Board size', { exact: true }), 'panel hidden on phones until asked for').toBeHidden();
    await pressEl(page, testInfo, page.locator(Q.dockSettings));
    await page.waitForTimeout(500);
  }
  await expect(page.getByText('Board size', { exact: true })).toBeVisible();
  await expect(page.locator(Q.panelW).first()).toHaveValue('1080');
  const seg = await page.getByText('Pattern', { exact: true }).first().evaluate((b) => [...b.parentElement.children].map((e) => e.textContent.trim()));
  expect(seg).toEqual(['Color', 'Pattern', 'Gradient', 'None']);
  const sw = await page.locator('[data-c1]').evaluateAll((l) => l.filter((e) => e.tagName === 'BUTTON').map((e) => e.getAttribute('aria-label')));
  expect(sw).toEqual(['White', 'Black', 'Pink', 'Mint', 'Butter', 'Sky']);
  const preset = page.locator('select[aria-label="Board size presets"]:visible, #cv-bk-preset:visible').first();
  await expect(preset).toBeVisible();
  expect(await preset.evaluate((s) => s.options[0].textContent)).toBe('Choose a size…');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-21] background swatch recolours the board', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  if (NARROW(testInfo)) { await pressEl(page, testInfo, page.locator(Q.dockSettings)); await page.waitForTimeout(500); }
  await pressEl(page, testInfo, page.locator(Q.swatch('#111111')));
  await page.waitForTimeout(400);
  if (NARROW(testInfo)) { // close the sheet again by pressing the settings button
    await pressEl(page, testInfo, page.locator(Q.dockSettings)).catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const p = await grab(page);
  const r = { x: f.x + 10, y: f.y + 10, w: Math.min(f.w - 20, 120), h: Math.min(f.h - 20, 80) };
  expect(share(p, (a, b, c) => a < 30 && b < 30 && c < 30, r), 'board fill is black').toBeGreaterThan(0.85);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-22] typing a width in the settings resizes the board', async ({ page }, testInfo) => {
  test.skip(NARROW(testInfo), 'panel inputs are covered at ≥ 721 px; the phone sheet belongs to the panel region');
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  const w = page.locator(Q.panelW).first();
  await pressEl(page, testInfo, w);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('540');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  const g = frameOf(await grab(page));
  expect(g).not.toBeNull();
  expect(near(g.w, f.w / 2, 5), `width halves: ${g.w} vs ${f.w}`).toBe(true);
  expect(near(g.h, f.h, 5), 'height unchanged').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-23] Download board saves a 1080 × 1080 PNG of the board', async ({ page }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const dl = page.waitForEvent('download', { timeout: 10000 });
  await pressEl(page, testInfo, page.locator(`${Q.dockGroup} >> text=/^(Download board|Save)$/`).locator('xpath=ancestor-or-self::button'));
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/board-1080x1080\.png$/);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-24] Copy board puts a PNG of the board on the clipboard', async ({ page, context }, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors } = await setupBoard(page, testInfo, SUT);
  await pressEl(page, testInfo, page.locator(Q.dockCopy));
  await page.waitForTimeout(1200);
  const types = await page.evaluate(async () => { try { const l = await navigator.clipboard.read(); return l.flatMap((i) => i.types); } catch (e) { return ['error: ' + e.message]; } });
  expect(types).toContain('image/png');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-25] board context menu (right-click / long-press): head, items, order, shortcuts', async ({ page, browser }, testInfo) => {
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  const at = { x: f.x + f.w * 0.3, y: f.y + f.h * 0.3 };
  await contextMenuAt(page, testInfo, at.x, at.y);
  const menu = page.locator(Q.menu).first();
  await expect(menu).toBeVisible();
  await expect(menu.locator(Q.menuHead)).toHaveText('Board · 1080 × 1080');
  const items = await menu.evaluate((m) => [...m.querySelectorAll('.pc-m-i, .cv-menu-i, .pc-m-sep, .cv-menu-hr')].map((e) => {
    if (!e.matches('button')) return '—';
    const t = e.querySelector('.pc-m-t, .cv-menu-t')?.textContent.trim();
    const k = e.querySelector('.pc-m-k, .cv-menu-k')?.textContent.trim();
    return t + (k ? ' [' + k + ']' : '') + (e.classList.contains('is-danger') ? ' (danger)' : '');
  }));
  expect(items).toEqual(['Copy board [Ctrl+C]', 'Download board', '—', 'Add pictures to the board…', 'Add text', 'Duplicate board [Ctrl+D]', '—', 'Delete board [Del] (danger)']);
  const icons = await menu.evaluate((m) => [...m.querySelectorAll('.pc-m-i, .cv-menu-i')].map((e) => !!e.querySelector('svg')));
  expect(icons.every(Boolean), 'every item has an icon').toBe(true);
  const draft = await grabBuf(page);
  // tapping outside closes it
  await press(page, testInfo, emptyPoint(f, testInfo).x, emptyPoint(f, testInfo).y);
  await expect(page.locator(Q.menu)).toHaveCount(0);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await setupBoard(pp, testInfo, 'pimg'); const ff = frameOf(await grab(pp));
    await contextMenuAt(pp, testInfo, ff.x + ff.w * 0.3, ff.y + ff.h * 0.3); await pp.waitForTimeout(300); return grabBuf(pp);
  });
  await compare(testInfo, 'BOARD-25-board-menu', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[BOARD-26] touch: one finger moves the board; on phones the rail hides while the board is selected', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'touch-only behaviour');
  const { errors } = await setupBoard(page, testInfo, SUT);
  const f = frameOf(await grab(page));
  expect(f).not.toBeNull();
  if (NARROW(testInfo)) await expect(page.locator(Q.newBoard), 'rail hidden (css .pc[data-sel=board] .pc-rail{display:none})').toHaveCount(0);
  else await expect(page.locator(Q.newBoard), 'rail stays on wide touch screens').toHaveCount(1);
  const sx = f.x + f.w * 0.5, sy = f.y + f.h * 0.4, dx = -Math.round(Math.min(40, f.w * 0.15));
  await drag(page, testInfo, sx, sy, sx + dx, sy + 25);
  const g = frameOf(await grab(page));
  expect(g, 'still selected after the drag').not.toBeNull();
  expect(near(g.x - f.x, dx, 8) && near(g.y - f.y, 25, 8), `finger moved the board by (${g.x - f.x}, ${g.y - f.y})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[REG-085] the editor loads with zero console errors', async ({ page }, testInfo) => {
  test.skip(SUT === 'pimg', 'gate is for the draft');
  const { errors } = await open(page, SUT, { images: [] });
  await page.waitForTimeout(1500);
  expect(errors, 'console errors').toEqual([]);
});

test('[REG-097] dragging a board with a picture on it causes no long tasks beyond pimg\'s own', async ({ page, browser }, testInfo) => {
  // Headless Chromium has no GPU here, so every full-canvas redraw is a 70-110 ms "long task" even on pimg (measured
  // 2026-12-30: 34 long tasks of 72-107 ms for this drag at DPR 2). An absolute "zero" cannot pass on pimg either, so
  // the bar is pimg itself, run side by side: no single task over 250 ms (a visible freeze), and no more / no longer
  // tasks than pimg needs for the same drag (+50 % / +50 ms slack for machine noise).
  const { errors, f } = await boardWithImage(page, testInfo);
  const sx = f.x + f.w * 0.5, sy = f.y + f.h * 0.08;
  const lt = (await longTasksDuring(page, () => drag(page, testInfo, sx, sy, sx + 60, sy + 40, null, 30))).filter((v) => typeof v === 'number');
  testInfo.annotations.push({ type: 'long tasks (ms)', description: JSON.stringify(lt) });
  expect(lt.filter((v) => v > 250), 'long tasks over 250 ms (freeze) during the drag').toEqual([]);
  if (SUT !== 'pimg') {
    const ref = await pimgShot(browser, testInfo, async (pp) => {
      const r = await boardWithImage(pp, testInfo, { site: 'pimg' });
      const x = r.f.x + r.f.w * 0.5, y = r.f.y + r.f.h * 0.08;
      return (await longTasksDuring(pp, () => drag(pp, testInfo, x, y, x + 60, y + 40, null, 30))).filter((v) => typeof v === 'number');
    });
    if (ref) {
      testInfo.annotations.push({ type: 'pimg long tasks (ms)', description: JSON.stringify(ref) });
      expect(lt.length, `long-task count vs pimg ${ref.length}`).toBeLessThanOrEqual(Math.ceil(ref.length * 1.5) + 3);
      expect(Math.max(0, ...lt), `longest task vs pimg ${Math.max(0, ...ref)} ms`).toBeLessThanOrEqual(Math.max(0, ...ref) + 50);
    }
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});
