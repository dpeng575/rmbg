import { recordConsole } from '../lib/console.mjs';
// Canvas basics (add, zoom, pan, select, snap, marquee, keyboard, trash, canvas menu, autosave). Spec: spec/canvas.md.
// Regression rows: REG-011 023 032 035 036 037 039 040 046 049 053 061 067 071 (+ a heavier REG-097 drag).
// Real input only (mouse + keyboard on desktop, CDP touch on touch projects). Assertions read the DOM, the cursor and
// screenshot pixels, so CANVAS_SUT=pimg runs the same file against pimg as a sanity check of the assertions.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { isTouch, cursorAt, tap, touchDrag, pinch, touchStart, touchMove, touchEnd } from '../lib/input.mjs';
import { attachCompare } from '../lib/compare.mjs';
import { FIX, SITES } from '../lib/sites.mjs';
import {
  SUT, gate, Q, open, openCanvas, press, pressEl, pressKey, center, drag, contextAt, deselect, zoomPct, zoomStep,
  shot, shotBuf, selFrame, isSel, isPink, isBlue, isMintGuide, lines, share, pixel, bgTiles, emptyPoint, emptyPointFrom,
  darkBox, redBox, greenBox, handleSize, uiRects, frameColour, accentVerticals, waitToast, toastText, btnState, visibleCount, longTasksDuring,
} from './helpers/canvas.mjs';

test.setTimeout(240_000); // two sites (draft + pimg compare) over a slow, shared, flaky link

const NARROW = (ti) => ti.project.use.viewport.width <= 720; // pimg phone layout (max-width:720px)
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const TWO = { images: ['light-1200x800.png'], extra: ['dark-800x1200.png'] }; // light left, dark right, two separate adds

/** Run the same steps on pimg in a second context and return its screenshot (null if pimg is unreachable). */
async function pimgShot(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const ctx = await browser.newContext({ ...testInfo.project.use });
  try { return await steps(await ctx.newPage()); } catch (e) {
    testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
async function compare(testInfo, name, pimgBuf, draftBuf) { if (pimgBuf && draftBuf) await attachCompare(testInfo, name, pimgBuf, draftBuf); }

/** Press the dark picture and return its selection frame (null if no frame shows). */
async function selectDark(page, testInfo) {
  const d = darkBox(await shot(page));
  expect(d, 'dark picture visible on the canvas').not.toBeNull();
  await press(page, testInfo, d.cx, d.cy);
  await page.waitForTimeout(250);
  const p = await shot(page), f = selFrame(p);
  if (!f) {
    const d1 = darkBox(p), ui = await uiRects(page);
    const hidden = d1 && ui.some((r) => r.w < 400 && r.x < d1.x + d1.w + 4 && r.x + r.w > d1.x + d1.w - 4 && r.y < d1.y + d1.h && r.y + r.h > d1.y);
    if (hidden) testInfo.annotations.push({ type: 'note', description: 'the selected picture sits partly under a floating panel (pimg fits the view clear of the 272 px panel, L273-L283), so its frame is not fully visible' });
  }
  return f;
}
/** Press inside the light picture (just below-right of its red corner marker). */
async function selectLight(page, testInfo) {
  const r = redBox(await shot(page));
  expect(r, 'light picture (red marker) visible').not.toBeNull();
  await press(page, testInfo, r.x + r.w * 2.5, r.y + r.h * 2.5);
  await page.waitForTimeout(250);
  return selFrame(await shot(page));
}
/** Light picture rect from its 120 px red marker (picture 1200 × 800). */
function lightRect(r) { const z = r.w / 120; return { x: r.x, y: r.y, w: 1200 * z, h: 800 * z, z }; }

// ---------------------------------------------------------------------------------------------------------------
// Controls

const TIPS = [
  ['mode-select', '[data-act="mode-select"], #cv-selmove', 'Select and move (V)', true],
  ['mode-hand', '[data-act="mode-hand"], #cv-hand', 'Pan the canvas (H, or hold Space)', true],
  ['paste', '.pc-rail [data-act="paste"], #cv-paste', 'Paste image from clipboard (Ctrl+V)', false],
  ['samples', '.pc-rail [data-act="samples"], #cv-samplebtn', 'Add sample pictures', false],
  ['select-all', '.pc-rail [data-act="select-all"], #cv-selallbtn', 'Select all images (Ctrl+A)', false],
  ['trash', '.pc-rail [data-act="trash"], #cv-trashbtn', 'Trash: restore deleted images', false],
  ['undo', '.pc-top [data-act="undo"], #cv-undo', 'Undo (Ctrl+Z)', false],
  ['redo', '.pc-top [data-act="redo"], #cv-redo', 'Redo (Ctrl+Shift+Z)', false],
  ['zoom-out', '[data-act="zoom-out"], #cv-zoomout', 'Zoom out', true],
  ['zoom-100', '.pc-zoom, #cv-zoomval', 'Zoom to 100%', false],
  ['zoom-in', '[data-act="zoom-in"], #cv-zoomin', 'Zoom in', true],
  ['fit', '.pc-top [data-act="fit"], #cv-zoomfit', 'Fit all images (Shift+1)', false],
  ['multi', '.pc-top [data-act="multi"], #cv-multibtn', 'Select several: tap pictures one by one', false],
  ['help', '.pc-top [data-act="help"], #cv-shortcutbtn', 'Shortcuts', true],
];

test('[CANVAS-40][CANVAS-41][CANVAS-42] canvas controls: tooltips as pimg; ≤720 px hides select/hand/zoom ± /shortcuts', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  const got = {}, want = {}, vis = {}, wantVis = {};
  for (const [k, sel, tip, hideNarrow] of TIPS) {
    const loc = page.locator(sel).first();
    want[k] = tip; wantVis[k] = !(hideNarrow && NARROW(testInfo));
    if (!(await loc.count())) { got[k] = '(missing)'; vis[k] = false; continue; }
    got[k] = await loc.evaluate((e) => e.getAttribute('data-tip') || e.getAttribute('title') || '');
    vis[k] = await loc.evaluate((e) => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  }
  expect.soft(got, 'tooltip texts').toEqual(want);
  expect(vis, 'which controls show at this width').toEqual(wantVis);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Adding pictures

test('[CANVAS-01] adding one picture (file input): toast "Image added", the picture is selected and fitted', async ({ page, browser }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  await page.waitForTimeout(1500);
  await page.locator(SITES[SUT].fileInput).first().setInputFiles(FIX('dark-800x1200.png'));
  expect(await waitToast(page, /added/, 8000)).toBe('Image added');
  await page.waitForTimeout(800);
  const p = await shot(page);
  const d = darkBox(p);
  expect(d, 'picture on the canvas').not.toBeNull();
  const f = selFrame(p);
  expect(f, 'the added picture is selected (accent frame)').not.toBeNull();
  expect(near(f.x, d.x, 6) && near(f.w, d.w, 8), 'frame sits on the picture').toBe(true);
  expect(await zoomPct(page), 'fit never zooms above 100%').toBeLessThanOrEqual(100);
  const draft = await shotBuf(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await open(pp, 'pimg', { images: ['dark-800x1200.png'] }); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-01-added', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-01][REG-036] two pictures added together sit side by side and stay independent (not grouped)', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  await page.waitForTimeout(1500);
  await page.locator(SITES[SUT].fileInput).first().setInputFiles([FIX('light-1200x800.png'), FIX('dark-800x1200.png')]);
  expect(await waitToast(page, /added/, 8000)).toBe('2 images added');
  await page.waitForTimeout(2700);
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  await deselect(page, testInfo);
  let p = await shot(page);
  const r0 = redBox(p), d0 = darkBox(p), g0 = greenBox(p);
  expect(r0 && d0 && g0, 'both pictures visible').toBeTruthy();
  expect(r0.x < d0.x, 'in a row: light left of dark').toBe(true);
  // drag only the dark picture up (measured on its bottom-right green marker, which stays clear of the toolbars)
  const dy = Math.round(Math.min(90, d0.h * 0.25));
  await drag(page, testInfo, d0.cx, d0.cy, d0.cx, d0.cy - dy);
  p = await shot(page);
  const r1 = redBox(p), g1 = greenBox(p);
  expect(g1, 'dark picture still visible').not.toBeNull();
  expect(near(g1.cy - g0.cy, -dy, 5), `dragged picture moved ${g1.cy - g0.cy} ≈ ${-dy}`).toBe(true);
  expect(near(r1.x, r0.x, 2) && near(r1.y, r0.y, 2), 'the other picture did not move with it').toBe(true);
  // pressing the light picture selects only it (one frame, two accent verticals)
  await press(page, testInfo, r1.x + r1.w * 2.5, r1.y + r1.h * 2.5);
  await page.waitForTimeout(250);
  p = await shot(page);
  expect(accentVerticals(p), 'only one picture selected').toBe(2);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-02] Ctrl+V with an image on the clipboard adds it as a new picture', async ({ page, context }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard paste is a desktop path');
  const { errors } = await openCanvas(page, testInfo, { images: ['light-1200x800.png'] });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
  const b64 = fs.readFileSync(FIX('dark-800x1200.png')).toString('base64');
  const wrote = await page.evaluate(async (b) => {
    try { const blob = await (await fetch('data:image/png;base64,' + b)).blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch (e) { return String(e); }
  }, b64);
  test.skip(wrote !== true, 'headless clipboard unavailable: ' + wrote);
  await page.mouse.move(5, 450);
  await page.keyboard.press('Control+V');
  expect(await waitToast(page, /added/)).toBe('Image added');
  await page.waitForTimeout(900);
  const p = await shot(page);
  expect(darkBox(p), 'pasted picture on the canvas').not.toBeNull();
  expect(redBox(p), 'the earlier picture stays').not.toBeNull();
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-03] dropping image files on the canvas adds them', async ({ page }, testInfo) => {
  // There is no real-input way to drag an OS file into a page; this dispatches dragenter/dragover/drop with a real File.
  testInfo.annotations.push({ type: 'input', description: 'file drop uses a DataTransfer (no OS drag source in Playwright)' });
  const { errors } = await open(page, SUT, { images: [] });
  const b64 = fs.readFileSync(FIX('dark-800x1200.png')).toString('base64');
  const { width: W, height: H } = testInfo.project.use.viewport;
  await page.evaluate(async ([b, x, y]) => {
    const blob = await (await fetch('data:image/png;base64,' + b)).blob();
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'dark.png', { type: 'image/png' }));
    const t = document.elementFromPoint(x, y);
    for (const type of ['dragenter', 'dragover', 'drop']) t.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
  }, [b64, W / 2, H / 2]);
  expect(await waitToast(page, /added/)).toBe('Image added');
  await page.waitForTimeout(900);
  expect(darkBox(await shot(page)), 'dropped picture on the canvas').not.toBeNull();
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-04] Add sample pictures adds 4 pictures with pimg\'s toast', async ({ page }, testInfo) => {
  const { errors } = await open(page, SUT, { images: [] });
  await pressEl(page, testInfo, page.locator(Q.samples));
  const t = await waitToast(page, /[Ss]ample/);
  expect(t).toBe(isTouch(testInfo) ? 'Sample pictures added. Tap Add to use your own photos.' : '4 sample pictures added. Try Side by side, Stack or Grid!');
  await page.waitForTimeout(900);
  // the four samples are selected together after the add (each gets an accent outline)
  expect(accentVerticals(await shot(page), 30), 'the samples are outlined as one selection (row, no gap)').toBeGreaterThanOrEqual(3);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Zoom

test('[CANVAS-05][CANVAS-06] zoom buttons step ×1.25 / ×0.8; pressing the zoom % resets to 100%', async ({ page }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  const z0 = await zoomPct(page);
  expect(z0).toBeGreaterThan(0);
  await pressEl(page, testInfo, page.locator(Q.zoomLabel));
  await page.waitForTimeout(300);
  expect(await zoomPct(page), 'zoom % click → 100%').toBe(100);
  if (NARROW(testInfo)) {
    expect(await page.locator(Q.zoomIn).count(), '≤720 px: no zoom-in button (pimg .pc-hide-s)').toBe(0);
    expect(await page.locator(Q.zoomOut).count(), '≤720 px: no zoom-out button').toBe(0);
  } else {
    await pressEl(page, testInfo, page.locator(Q.zoomIn)); await page.waitForTimeout(250);
    expect(await zoomPct(page), 'zoom in from 100%').toBe(125);
    await pressEl(page, testInfo, page.locator(Q.zoomOut)); await page.waitForTimeout(250);
    expect(await zoomPct(page)).toBe(100);
    await pressEl(page, testInfo, page.locator(Q.zoomOut)); await page.waitForTimeout(250);
    expect(await zoomPct(page), 'zoom out from 100%').toBe(80);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-07] Ctrl+wheel zooms around the pointer; plain wheel does not zoom; Shift+wheel pans sideways', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'wheel is a mouse/trackpad input');
  const { errors } = await openCanvas(page, testInfo);
  let p = await shot(page);
  const g0 = greenBox(p);
  expect(g0, 'green corner marker of the dark picture').not.toBeNull();
  const z0 = await zoomPct(page);
  await page.mouse.move(g0.cx, g0.cy);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  const z1 = await zoomPct(page);
  expect(z1, `Ctrl+wheel up zooms in (${z0}% → ${z1}%)`).toBeGreaterThan(z0 * 1.2);
  p = await shot(page);
  const g1 = greenBox(p);
  expect(g1 && near(g1.cx, g0.cx, 8) && near(g1.cy, g0.cy, 8), `point under the pointer stays put (${g0.cx},${g0.cy} → ${g1 && g1.cx},${g1 && g1.cy})`).toBe(true);
  // plain wheel: the page scrolls, the canvas zoom does not change (pimg L1286)
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(400);
  expect(await zoomPct(page), 'plain wheel keeps the zoom').toBe(z1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  // Shift+wheel: horizontal pan
  const before = greenBox(await shot(page));
  await page.mouse.move(before.cx, before.cy);
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  const after = greenBox(await shot(page));
  expect(after && Math.abs(after.cx - before.cx) >= 40 && near(after.cy, before.cy, 3), `Shift+wheel pans horizontally (${before.cx} → ${after && after.cx})`).toBe(true);
  expect(await zoomPct(page)).toBe(z1);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-08][REG-035] two-finger pinch zooms the canvas', async ({ page, browser }, testInfo) => {
  test.skip(!isTouch(testInfo), 'pinch is a touch gesture');
  const { errors } = await openCanvas(page, testInfo);
  const { width: W, height: H } = testInfo.project.use.viewport;
  const z0 = await zoomPct(page), d0 = darkBox(await shot(page));
  await pinch(page, W / 2, H / 2, 60, 180);
  await page.waitForTimeout(300);
  const z1 = await zoomPct(page), d1 = darkBox(await shot(page));
  expect(z1, `pinch out zooms in (${z0}% → ${z1}%)`).toBeGreaterThan(z0 * 2);
  const draft = await shotBuf(page);
  await pinch(page, W / 2, H / 2, 180, 60);
  await page.waitForTimeout(300);
  expect(Math.abs((await zoomPct(page)) - z0), 'pinch in zooms back').toBeLessThanOrEqual(Math.max(2, z0 * 0.08));
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openCanvas(pp, testInfo, { site: 'pimg' }); await pinch(pp, W / 2, H / 2, 60, 180); await pp.waitForTimeout(300); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-08-zoomed-in', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-09] zoom range is 2 % … 1600 %', async ({ page }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  const { width: W, height: H } = testInfo.project.use.viewport;
  const hasBtn = !!(await page.locator(Q.zoomIn).count());
  const step = async (dir, n) => {
    for (let i = 0; i < n; i++) {
      if (hasBtn) { const c = await center(page.locator(dir > 0 ? Q.zoomIn : Q.zoomOut)); for (let j = i; j < n; j++) { if (isTouch(testInfo)) await tap(page, c.x, c.y); else await page.mouse.click(c.x, c.y); await page.waitForTimeout(40); } break; }
      else { await pinch(page, W / 2, H / 2, dir > 0 ? 40 : 300, dir > 0 ? 300 : 40, { steps: 8 }); }
    }
    await page.waitForTimeout(300);
  };
  await step(-1, hasBtn ? 22 : 4);
  expect(await zoomPct(page), 'minimum zoom').toBe(2);
  await step(1, hasBtn ? 34 : 5);
  expect(await zoomPct(page), 'maximum zoom').toBe(1600);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-10][REG-049] selection handles keep their on-screen size at every zoom', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  let f = await selectDark(page, testInfo);
  expect(f, 'selected picture frame').not.toBeNull();
  const sizes = [];
  const measure = async (label) => {
    const p = await shot(page); const g = selFrame(p);
    expect(g, `frame at ${label}`).not.toBeNull();
    const { width: W, height: H } = testInfo.project.use.viewport;
    const corners = [[g.x, g.y], [g.x + g.w, g.y], [g.x, g.y + g.h], [g.x + g.w, g.y + g.h]].filter(([x, y]) => x > 20 && y > 20 && x < W - 20 && y < H - 20);
    const hs = corners.map(([x, y]) => handleSize(p, x, y)).sort((a, b) => b.w - a.w)[0];
    sizes.push({ label, frameW: Math.round(g.w), handle: hs });
    return p;
  };
  // fit, three steps out, then one step back in (the frame stays fully on screen at every width)
  await measure('fit');
  await zoomStep(page, testInfo, -1); await zoomStep(page, testInfo, -1); await zoomStep(page, testInfo, -1);
  await measure('zoom out ×3');
  await zoomStep(page, testInfo, 1);
  const zoomed = await shotBuf(page);
  await measure('zoom in ×1');
  testInfo.annotations.push({ type: 'sizes', description: JSON.stringify(sizes) });
  expect(sizes[1].frameW < sizes[0].frameW * 0.75 && sizes[2].frameW > sizes[1].frameW * 1.1, 'the zoom really changed: ' + JSON.stringify(sizes)).toBe(true);
  for (const s of sizes) expect(s.handle.w >= 5 && s.handle.w <= 22, `white handle visible and small at ${s.label}: ${JSON.stringify(s.handle)}`).toBe(true);
  const ws = sizes.map((s) => s.handle.w);
  expect(Math.max(...ws) - Math.min(...ws), 'handle size constant on screen: ' + JSON.stringify(sizes)).toBeLessThanOrEqual(2);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openCanvas(pp, testInfo, { site: 'pimg' }); await selectDark(pp, testInfo); for (let i = 0; i < 3; i++) await zoomStep(pp, testInfo, -1); await zoomStep(pp, testInfo, 1); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-10-zoomed-selected', ref, zoomed);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Pan

test('[CANVAS-11] hand tool: dragging anywhere pans; a click on a picture then selects it', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  const hand = page.locator(Q.modeHand);
  test.skip(!(await hand.count()), 'hand button hidden at this width (pimg .pc-hide-s ≤720 px); touch pans with one finger, see CANVAS-14');
  await deselect(page, testInfo);
  await pressEl(page, testInfo, hand);
  expect((await btnState(hand)).on, 'hand button shows its active state').toBe(true);
  const d0 = darkBox(await shot(page)), g0 = greenBox(await shot(page));
  // start the drag on the picture itself: in hand mode it pans instead of moving the picture
  let mid = null;
  await drag(page, testInfo, d0.cx, d0.cy, d0.cx - 100, d0.cy - 50, async () => { mid = await shotBuf(page); });
  const d1 = darkBox(await shot(page)), g1 = greenBox(await shot(page));
  expect(g1 && near(g1.cx - g0.cx, -100, 4) && near(g1.cy - g0.cy, -50, 4), `view panned by the drag (${g1.cx - g0.cx}, ${g1.cy - g0.cy})`).toBe(true);
  expect(selFrame(await shot(page)), 'panning selects nothing').toBeNull();
  await press(page, testInfo, d1.cx, d1.cy);
  await page.waitForTimeout(250);
  expect(selFrame(await shot(page)), 'a click on a picture in hand mode selects it (pimg L1263)').not.toBeNull();
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg' }); await deselect(pp, testInfo); await pressEl(pp, testInfo, pp.locator(Q.modeHand));
    const dd = darkBox(await shot(pp)); let b = null; await drag(pp, testInfo, dd.cx, dd.cy, dd.cx - 100, dd.cy - 50, async () => { b = await shotBuf(pp); }); return b;
  });
  await compare(testInfo, 'CANVAS-11-panning', ref, mid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-12][REG-037] Space + drag pans; cursor is the plain CSS grab hand', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'Space and cursors exist only with a keyboard + mouse');
  const { errors } = await openCanvas(page, testInfo);
  await deselect(page, testInfo);
  const d0 = darkBox(await shot(page)), g0 = greenBox(await shot(page));
  await page.mouse.move(d0.cx, d0.cy);
  await page.keyboard.down(' ');
  await page.waitForTimeout(100);
  const hover = await cursorAt(page, d0.cx, d0.cy);
  await page.mouse.down();
  await page.mouse.move(d0.cx - 80, d0.cy - 40, { steps: 10 });
  const during = await page.evaluate(([x, y]) => { let el = document.elementFromPoint(x, y); while (el) { const c = getComputedStyle(el).cursor; if (c && c !== 'auto') return c; el = el.parentElement; } return 'auto'; }, [d0.cx - 80, d0.cy - 40]);
  await page.mouse.up();
  await page.keyboard.up(' ');
  await page.waitForTimeout(200);
  const d1 = darkBox(await shot(page)), g1 = greenBox(await shot(page));
  expect(g1 && near(g1.cx - g0.cx, -80, 4) && near(g1.cy - g0.cy, -40, 4), `Space+drag panned (${g1.cx - g0.cx}, ${g1.cy - g0.cy})`).toBe(true);
  expect(selFrame(await shot(page)), 'the picture under the pointer was not picked up').toBeNull();
  expect(hover, 'Space held: CSS grab cursor (system hand, not an image)').toBe('grab');
  expect(during, 'while panning: the hand stays (pimg keeps the inline grab cursor while Space is held)').toMatch(/^grab(bing)?$/);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-13] middle mouse button drag pans in any mode', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'middle button is a mouse input');
  const { errors } = await openCanvas(page, testInfo);
  await deselect(page, testInfo);
  const d0 = darkBox(await shot(page)), g0 = greenBox(await shot(page));
  await drag(page, testInfo, d0.cx, d0.cy, d0.cx - 70, d0.cy - 30, null, { button: 'middle' });
  const d1 = darkBox(await shot(page)), g1 = greenBox(await shot(page));
  expect(g1 && near(g1.cx - g0.cx, -70, 4) && near(g1.cy - g0.cy, -30, 4), `middle-drag panned (${g1.cx - g0.cx}, ${g1.cy - g0.cy})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-14][REG-035] touch: one-finger drag on the empty canvas pans', async ({ page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'touch gesture');
  const { errors } = await openCanvas(page, testInfo);
  const p = await shot(page);
  const d0 = darkBox(p), g0 = greenBox(p);
  const e = emptyPointFrom(p, testInfo, { avoid: [d0] });
  expect(e, 'an empty spot on the canvas').not.toBeNull();
  await touchDrag(page, e.x, e.y, e.x - 40, e.y - 50, { steps: 12 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  const d1 = darkBox(await shot(page)), g1 = greenBox(await shot(page));
  expect(g1 && near(g1.cx - g0.cx, -40, 5) && near(g1.cy - g0.cy, -50, 5), `canvas panned with the finger (${d1 && g1.cx - g0.cx}, ${d1 && g1.cy - g0.cy})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Background, selection look

test('[CANVAS-15][REG-046] canvas background: light colour with grey dots at every zoom, not a checker', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  await deselect(page, testInfo);
  const res = [];
  const check = async (label) => {
    const t = bgTiles(await shot(page));
    const r = { label, zoom: await zoomPct(page), dot: t.filter((x) => x.kind === 'dot').length, checker: t.filter((x) => x.kind === 'checker').length, plain: t.filter((x) => x.kind === 'plain').length };
    res.push(r); return r;
  };
  // phones: one picture fills the width at fit, so measure from three steps out; desktop also checks above 100 %
  if (NARROW(testInfo)) for (let i = 0; i < 3; i++) await zoomStep(page, testInfo, -1);
  await check(NARROW(testInfo) ? 'fit, 3 steps out' : 'fit');
  const fitBuf = await shotBuf(page);
  for (let i = 0; i < 3; i++) await zoomStep(page, testInfo, -1);
  await check('3 more steps out');
  for (let i = 0; i < (NARROW(testInfo) ? 4 : 7); i++) await zoomStep(page, testInfo, 1);
  await check('zoomed back in');
  testInfo.annotations.push({ type: 'tiles', description: JSON.stringify(res) });
  for (const r of res) {
    expect(r.dot, `dots visible at ${r.label} (${r.zoom}%): ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(3);
    expect(r.checker, `no checker background at ${r.label}`).toBeLessThanOrEqual(Math.max(2, r.dot * 0.1));
  }
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openCanvas(pp, testInfo, { site: 'pimg' }); await deselect(pp, testInfo); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-15-background', ref, fitBuf);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-16][REG-023] every picture gets the same selection frame: accent line, white handles of one size', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  const look = async (f) => {
    const p = await shot(page);
    const hs = handleSize(p, f.x + f.w, f.y + f.h), hn = handleSize(p, f.x, f.y);
    return { colour: frameColour(p, f), se: hs, nw: hn, ring: share(p, isSel, { x: f.x + f.w - 10, y: f.y + f.h - 10, w: 20, h: 20 }) };
  };
  const fd = await selectDark(page, testInfo);
  expect(fd, 'dark picture selected').not.toBeNull();
  const a = await look(fd);
  const darkSel = await shotBuf(page);
  const fl = await selectLight(page, testInfo);
  expect(fl, 'light picture selected').not.toBeNull();
  expect(fl.w / fl.h > 1.3, 'the frame moved to the landscape picture').toBe(true);
  const b = await look(fl);
  testInfo.annotations.push({ type: 'looks', description: JSON.stringify({ dark: a, light: b }) });
  for (const [k, l] of [['dark', a], ['light', b]]) {
    expect(l.colour, `${k}: accent frame colour`).not.toBeNull();
    expect(l.se.w >= 5 && l.nw.w >= 5, `${k}: white handle centres ${JSON.stringify(l)}`).toBe(true);
    expect(l.ring, `${k}: accent ring around the handle`).toBeGreaterThan(0.05);
  }
  expect(a.colour.reduce((s, v, i) => s + Math.abs(v - b.colour[i]), 0), 'same frame colour on both pictures (anti-aliasing against a light vs dark picture allowed)').toBeLessThanOrEqual(80);
  expect(Math.abs(a.se.w - b.se.w) <= 2 && Math.abs(a.nw.w - b.nw.w) <= 2, 'same handle size on both pictures').toBe(true);
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await selectDark(pp, testInfo); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-16-selected', ref, darkSel);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-15][CANVAS-16][REG-071] brand blue, never pink: selection frame, handle rings and canvas tint (D1)', async ({ page }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  const f = await selectDark(page, testInfo);
  expect(f, 'selection frame').not.toBeNull();
  const p = await shot(page);
  const c = frameColour(p, f);
  expect(c && isBlue(...c), `selection frame is blue (got ${c})`).toBe(true);
  expect(share(p, isPink, { x: f.x - 12, y: f.y - 12, w: f.w + 24, h: f.h + 24 }), 'no pink anywhere around the selection').toBeLessThan(0.0005);
  await deselect(page, testInfo);
  if (NARROW(testInfo)) for (let i = 0; i < 3; i++) await zoomStep(page, testInfo, -1);
  const t = bgTiles(await shot(page)).filter((x) => x.kind === 'dot');
  expect(t.length, 'background tiles found').toBeGreaterThanOrEqual(3);
  const base = [0, 1, 2].map((k) => Math.round(t.reduce((s, x) => s + x.base[k], 0) / t.length));
  const dots = t.filter((x) => x.dot);
  const dot = [0, 1, 2].map((k) => Math.round(dots.reduce((s, x) => s + x.dot[k], 0) / Math.max(1, dots.length)));
  testInfo.annotations.push({ type: 'background', description: `base ${base} dot ${dot}` });
  expect(base[2] > base[0] + 4, `background tint is blue-family (got rgb ${base})`).toBe(true);
  expect(dot[2] > dot[0] + 8, `dot colour is blue-grey, not pink/purple (got rgb ${dot})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Resize, cursors

test('[CANVAS-17][REG-011] corner drag keeps the aspect ratio; the lock is on by default and toggles', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  let f = await selectDark(page, testInfo);
  expect(f, 'selected picture').not.toBeNull();
  if (!NARROW(testInfo)) {
    const lock = page.locator(Q.lock);
    expect(await lock.count(), '"Keep proportions" lock in the size panel').toBeGreaterThan(0);
    const s0 = await btnState(lock);
    expect(s0.on, 'lock is on by default').toBe(true);
    await pressEl(page, testInfo, lock);
    const s1 = await btnState(lock);
    expect(s1.on, 'pressing the lock turns it off').toBe(false);
    await pressEl(page, testInfo, lock);
    expect((await btnState(lock)).on, 'and on again').toBe(true);
  }
  f = selFrame(await shot(page)); // after the panel presses
  const d0 = darkBox(await shot(page));
  // drag the bottom-right corner in a direction that is NOT the picture's ratio
  let mid = null;
  await drag(page, testInfo, f.x + f.w, f.y + f.h, f.x + f.w - Math.round(f.w * 0.3), f.y + f.h - Math.round(f.h * 0.15), async () => { mid = await shotBuf(page); });
  const g = darkBox(await shot(page)); // the picture itself (its pixels), not the frame
  expect(g, 'picture after the resize').not.toBeNull();
  expect(Math.abs(g.w - d0.w) > 8, `size changed (${d0.w} → ${g.w})`).toBe(true);
  expect(near((g.w + 1) / (g.h + 1), 800 / 1200, 0.03), `ratio kept: ${((g.w + 1) / (g.h + 1)).toFixed(3)} vs 0.667`).toBe(true);
  expect(near(g.x, f.x, 4) && near(g.y, f.y, 4), 'opposite corner stays put').toBe(true);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg' }); const ff = await selectDark(pp, testInfo); let b = null;
    await drag(pp, testInfo, ff.x + ff.w, ff.y + ff.h, ff.x + ff.w - Math.round(ff.w * 0.3), ff.y + ff.h - Math.round(ff.h * 0.15), async () => { b = await shotBuf(pp); }); return b;
  });
  await compare(testInfo, 'CANVAS-17-resizing', ref, mid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-18][REG-037] hover cursors: resize arrows on handles, move on the picture, default on empty canvas, grab in hand mode', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hover cursors exist only for a mouse');
  const { errors } = await openCanvas(page, testInfo);
  const f = await selectDark(page, testInfo);
  expect(f).not.toBeNull();
  const e = await emptyPoint(page, testInfo, { avoid: [f] });
  const want = [
    ['nw', f.x, f.y, 'nwse-resize'], ['ne', f.x + f.w, f.y, 'nesw-resize'], ['se', f.x + f.w, f.y + f.h, 'nwse-resize'], ['sw', f.x, f.y + f.h, 'nesw-resize'],
    ['n', f.x + f.w / 2, f.y, 'ns-resize'], ['e', f.x + f.w, f.y + f.h / 2, 'ew-resize'], ['body', f.x + f.w * 0.4, f.y + f.h * 0.4, 'move'],
  ];
  const got = {};
  for (const [k, x, y] of want) got[k] = await cursorAt(page, x, y);
  got.empty = /^(auto|default)$/.test(await cursorAt(page, e.x, e.y)) ? 'default' : await cursorAt(page, e.x, e.y);
  await pressEl(page, testInfo, page.locator(Q.modeHand));
  got.handEmpty = await cursorAt(page, e.x, e.y);
  got.handPicture = await cursorAt(page, f.x + f.w * 0.4, f.y + f.h * 0.4);
  expect(got).toEqual({ ...Object.fromEntries(want.map(([k, , , c]) => [k, c])), empty: 'default', handEmpty: 'grab', handPicture: 'grab' });
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Snapping

test('[CANVAS-19][REG-039] moving a picture near another shows mint snap guides and snaps, every time', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  const results = [];
  let firstMid = null;
  for (let i = 0; i < 3; i++) {
    const p0 = await shot(page);
    const d = darkBox(p0), r = redBox(p0);
    expect(d && r, 'both pictures visible').toBeTruthy();
    const res = await drag(page, testInfo, d.cx, d.cy, d.cx - 24, d.cy + 4, async () => {
      if (!firstMid) firstMid = await shotBuf(page);
      const p = await shot(page);
      const L = lines(p, isMintGuide, { min: 60, gap: 6 });
      return { guides: L.v.length + L.h.length };
    }, { steps: 16 });
    const d1 = darkBox(await shot(page));
    results.push({ ...res, topDelta: d1 ? Math.round(d1.y - r.y) : null });
  }
  testInfo.annotations.push({ type: 'snap', description: JSON.stringify(results) });
  for (const [i, r] of results.entries()) {
    expect(r.guides, `drag ${i + 1}: a mint guide line shows while moving`).toBeGreaterThan(0);
    expect(Math.abs(r.topDelta), `drag ${i + 1}: top edge snapped to the other picture (Δ ${r.topDelta}px)`).toBeLessThanOrEqual(1);
  }
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await deselect(pp, testInfo);
    const d = darkBox(await shot(pp)); let b = null; await drag(pp, testInfo, d.cx, d.cy, d.cx - 24, d.cy + 4, async () => { b = await shotBuf(pp); }, { steps: 16 }); return b;
  });
  await compare(testInfo, 'CANVAS-19-snap-move', ref, firstMid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-20][REG-067] resizing a picture near another shows snap guides / same-size marks too', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  const f = await selectDark(page, testInfo);
  expect(f, 'dark picture selected').not.toBeNull();
  const z = f.h / 1200;
  // bring the height close to the light picture's 800 px (bottom edges line up), keeping the ratio
  const tx = f.x + 533 * z + 3, ty = f.y + 800 * z + 4;
  let mid = null;
  const mint = await drag(page, testInfo, f.x + f.w, f.y + f.h, tx, ty, async () => {
    mid = await shotBuf(page);
    const p = await shot(page);
    const L = lines(p, isMintGuide, { min: 30, gap: 6 });
    return { lines: L.v.length + L.h.length, px: Math.round(share(p, isMintGuide, { x: 0, y: 0, w: p.width, h: p.height }) * p.width * p.height) };
  }, { steps: 18 });
  testInfo.annotations.push({ type: 'mint', description: JSON.stringify(mint) });
  expect(mint.lines > 0 || mint.px > 150, `mint guide / "Same height" marker while resizing: ${JSON.stringify(mint)}`).toBe(true);
  const g = selFrame(await shot(page));
  expect(g && near(g.h, 800 * z, 2), `height snapped to the other picture's 800 px (${g && g.h} vs ${800 * z})`).toBe(true);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); const ff = await selectDark(pp, testInfo); const zz = ff.h / 1200; let b = null;
    await drag(pp, testInfo, ff.x + ff.w, ff.y + ff.h, ff.x + 533 * zz + 3, ff.y + 800 * zz + 4, async () => { b = await shotBuf(pp); }, { steps: 18 }); return b;
  });
  await compare(testInfo, 'CANVAS-20-snap-resize', ref, mid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-21] a lone picture has nothing to snap to: no guides (pimg has no canvas-centre snap)', async ({ page }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo);
  await deselect(page, testInfo);
  const { width: W, height: H } = testInfo.project.use.viewport;
  const d = darkBox(await shot(page));
  // end with the picture's centre exactly on the canvas centre
  const r = await drag(page, testInfo, d.cx, d.cy, W / 2 + 2, H / 2 + 2, async () => { const L = lines(await shot(page), isMintGuide, { min: 60, gap: 6 }); return L.v.length + L.h.length; }, { steps: 16 });
  expect(r, 'no snap guide lines').toBe(0);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Selecting several

test('[CANVAS-22][REG-040] dragging on the empty canvas draws a visible marquee and selects what it touches', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  if (isTouch(testInfo)) await pressEl(page, testInfo, page.locator(Q.multi)); // touch: a drag on empty space pans unless multi-select is on (L1116)
  else if (await page.locator(Q.modeSelect).count()) await pressEl(page, testInfo, page.locator(Q.modeSelect));
  await page.waitForTimeout(2700); // multi-select toast fades
  const L = lightRect(redBox(await shot(page)));
  const s = { x: Math.round(L.x + L.w * 0.35), y: Math.round(L.y + L.h + 40) };
  const e = { x: Math.round(L.x + L.w * 0.15), y: Math.round(L.y + L.h - L.h * 0.2) };
  const before = await shot(page);
  let mid = null;
  const vis = await drag(page, testInfo, s.x, s.y, e.x, e.y, async () => {
    mid = await shotBuf(page);
    const p = await shot(page);
    // inside the rectangle (below the picture) vs the same rows to the right of it, and the rectangle's bottom edge
    const band = { x: e.x + 6, y: L.y + L.h + 6, w: s.x - e.x - 12, h: s.y - (L.y + L.h) - 12 };
    const avg = (q, r) => { let n = 0; const c = [0, 0, 0]; for (let y = Math.round(r.y); y < r.y + r.h; y++) for (let x = Math.round(r.x); x < r.x + r.w; x++) { const v = pixel(q, x, y); c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; n++; } return c.map((v) => v / Math.max(1, n)); };
    const a = avg(p, band), b = avg(before, band);
    const edge = share(p, (r, g, bb) => isSel(r, g, bb) || (bb > 180 && bb - r > 50), { x: e.x, y: s.y - 2, w: s.x - e.x, h: 4 });
    return { fillDiff: Math.round(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])), edge: +edge.toFixed(3) };
  }, { steps: 16 });
  testInfo.annotations.push({ type: 'marquee', description: JSON.stringify(vis) });
  expect(vis.fillDiff >= 10 || vis.edge >= 0.2, `marquee visible while dragging: ${JSON.stringify(vis)}`).toBe(true);
  const f = selFrame(await shot(page));
  expect(f, 'the touched picture is selected').not.toBeNull();
  expect(f.w / f.h > 1.3, 'it is the landscape picture the marquee touched').toBe(true);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await deselect(pp, testInfo);
    if (isTouch(testInfo)) await pressEl(pp, testInfo, pp.locator(Q.multi)); else await pressEl(pp, testInfo, pp.locator(Q.modeSelect));
    await pp.waitForTimeout(2700);
    const LL = lightRect(redBox(await shot(pp))); let b = null;
    await drag(pp, testInfo, Math.round(LL.x + LL.w * 0.35), Math.round(LL.y + LL.h + 40), Math.round(LL.x + LL.w * 0.15), Math.round(LL.y + LL.h * 0.8), async () => { b = await shotBuf(pp); }, { steps: 16 }); return b;
  });
  await compare(testInfo, 'CANVAS-22-marquee', ref, mid);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-23][REG-032] multi-select toggle shows its active state; presses then add pictures to the selection', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  const btn = page.locator(Q.multi);
  const s0 = await btnState(btn);
  await pressEl(page, testInfo, btn);
  const s1 = await btnState(btn);
  expect(s0.on, 'off before').toBe(false);
  expect(s1.on, 'toggle marked active (is-on / aria-pressed)').toBe(true);
  expect(s1.bg !== s0.bg, `active background differs (${s0.bg} → ${s1.bg})`).toBe(true);
  expect(await waitToast(page, /Multi-select/)).toBe('Multi-select is on: tap pictures to pick several, drag on empty space to pick an area.');
  await selectLight(page, testInfo);
  const v1 = accentVerticals(await shot(page));
  expect(v1, 'first press selects the light picture').toBeGreaterThanOrEqual(2);
  const d = darkBox(await shot(page));
  await press(page, testInfo, d.cx, d.cy);
  await page.waitForTimeout(300);
  const draft = await shotBuf(page);
  const v2 = accentVerticals(await shot(page));
  expect(v2 > v1, `second press adds the dark picture; the first stays selected (outlines ${v1} → ${v2})`).toBe(true);
  await pressEl(page, testInfo, btn);
  expect((await btnState(btn)).on, 'pressing again turns it off').toBe(false);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await deselect(pp, testInfo); await pressEl(pp, testInfo, pp.locator(Q.multi));
    await selectLight(pp, testInfo); const dd = darkBox(await shot(pp)); await press(pp, testInfo, dd.cx, dd.cy); await pp.waitForTimeout(300); return shotBuf(pp);
  });
  await compare(testInfo, 'CANVAS-23-multi', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-24][REG-053] Select all (left toolbar, Ctrl+A) selects every picture', async ({ page }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  await pressEl(page, testInfo, page.locator(Q.selectAll));
  const toast = await waitToast(page, /Side by side/);
  await page.waitForTimeout(300);
  expect(accentVerticals(await shot(page)), 'both pictures outlined').toBeGreaterThanOrEqual(4);
  expect(toast, 'pimg toast after Select all').toBe('Now pick Side by side, Stack or Grid');
  if (!isTouch(testInfo)) {
    await deselect(page, testInfo);
    expect(accentVerticals(await shot(page)), 'Esc cleared the selection').toBe(0);
    await pressKey(page, 'Control+A');
    expect(accentVerticals(await shot(page)), 'Ctrl+A selects both').toBeGreaterThanOrEqual(4);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Keyboard

test('[CANVAS-25] arrows nudge the selection 1 px, Shift+arrows 10 px', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const { errors } = await openCanvas(page, testInfo);
  await pressEl(page, testInfo, page.locator(Q.zoomLabel)); // 100 %: 1 world px = 1 screen px
  await page.waitForTimeout(300);
  expect(await zoomPct(page)).toBe(100);
  await selectDark(page, testInfo);
  await page.mouse.move(5, 450);
  const x0 = darkBox(await shot(page)).x;
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const x1 = darkBox(await shot(page)).x;
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowLeft');
  await page.waitForTimeout(200);
  const x2 = darkBox(await shot(page)).x;
  expect(near(x1 - x0, 10, 1), `10 × → moved ${x1 - x0}px`).toBe(true);
  expect(near(x2 - x1, -30, 1), `3 × Shift+← moved ${x2 - x1}px`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-26] Delete moves the picture to the trash; Ctrl+Z brings it back; Ctrl+Shift+Z deletes again', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const { errors } = await openCanvas(page, testInfo, TWO);
  await selectDark(page, testInfo);
  await page.mouse.move(5, 450);
  await pressKey(page, 'Delete');
  expect(await waitToast(page, /trash/)).toBe('Moved to the trash. Undo with Ctrl+Z');
  expect(darkBox(await shot(page)), 'deleted').toBeNull();
  expect(redBox(await shot(page)), 'the other picture stays').not.toBeNull();
  await pressKey(page, 'Control+Z');
  await page.waitForTimeout(300);
  expect(darkBox(await shot(page)), 'Ctrl+Z restored it').not.toBeNull();
  await pressKey(page, 'Control+Shift+Z');
  await page.waitForTimeout(300);
  expect(darkBox(await shot(page)), 'Ctrl+Shift+Z redid the delete').toBeNull();
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-27] Ctrl+D duplicates the selection 30 px down-right and selects the copy', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const { errors } = await openCanvas(page, testInfo);
  const f = await selectDark(page, testInfo);
  const d0 = darkBox(await shot(page));
  const z = f.h / 1200;
  await page.mouse.move(5, 450);
  await pressKey(page, 'Control+D');
  await page.waitForTimeout(300);
  const p = await shot(page);
  const d1 = darkBox(p), g = selFrame(p);
  expect(d1 && near(d1.w - d0.w, 30 * z, 3) && near(d1.h - d0.h, 30 * z, 3), `two overlapping copies, offset 30 world px (${d1 && d1.w - d0.w} vs ${30 * z})`).toBe(true);
  expect(g && near(g.x - f.x, 30 * z, 3) && near(g.y - f.y, 30 * z, 3), 'the copy is selected').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-28] Ctrl+C copies the selected picture as PNG; Ctrl+V pastes it back as a new picture', async ({ page, context }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const { errors } = await openCanvas(page, testInfo);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
  await selectDark(page, testInfo);
  const w0 = darkBox(await shot(page)).w;
  await page.mouse.move(5, 450);
  await page.keyboard.press('Control+C');
  expect(await waitToast(page, /Copied|cannot copy|blocked/)).toBe('Copied 800 × 1200 PNG. Paste it anywhere!');
  await page.waitForTimeout(2700);
  await page.keyboard.press('Control+V');
  expect(await waitToast(page, /added/)).toBe('Image added');
  await page.waitForTimeout(900);
  expect(darkBox(await shot(page)).w > w0 * 1.3, 'a second copy of the picture is on the canvas').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-29] Esc turns multi-select off first, then clears the selection', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard');
  const { errors } = await openCanvas(page, testInfo);
  await selectDark(page, testInfo);
  const btn = page.locator(Q.multi);
  await pressEl(page, testInfo, btn);
  expect((await btnState(btn)).on).toBe(true);
  await page.mouse.move(5, 450);
  await pressKey(page, 'Escape');
  expect((await btnState(btn)).on, 'first Esc: multi-select off').toBe(false);
  expect(selFrame(await shot(page)), 'selection kept').not.toBeNull();
  await pressKey(page, 'Escape');
  expect(selFrame(await shot(page)), 'second Esc: nothing selected').toBeNull();
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// Trash, canvas menu, autosave, performance

test('[CANVAS-30] trash: deleted picture is listed for 30 days and Restore puts it back', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await selectDark(page, testInfo);
  if (isTouch(testInfo)) await pressEl(page, testInfo, page.locator('button[aria-label="Delete"]:visible'));
  else { await page.mouse.move(5, 450); await pressKey(page, 'Delete'); }
  await page.waitForTimeout(300);
  expect(darkBox(await shot(page)), 'deleted').toBeNull();
  await deselect(page, testInfo);
  const tb = page.locator(Q.trash);
  expect(await tb.first().innerText(), 'trash badge shows 1').toMatch(/\b1\b/);
  await pressEl(page, testInfo, tb);
  await page.waitForTimeout(400);
  const box = page.locator(Q.trashBox).first();
  await expect(box).toBeVisible();
  const txt = await box.innerText();
  expect(txt).toContain('Trash');
  expect(txt).toContain('1 picture');
  expect(txt).toContain('Deleted pictures wait here for 30 days, only in this browser.');
  expect(txt).toMatch(/30 days left/);
  const draft = await shotBuf(page);
  await pressEl(page, testInfo, page.locator(Q.restoreBtn));
  expect(await waitToast(page, /Restored/)).toBe('Restored 1 picture');
  await page.waitForTimeout(500);
  expect(darkBox(await shot(page)), 'picture is back').not.toBeNull();
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await selectDark(pp, testInfo);
    if (isTouch(testInfo)) await pressEl(pp, testInfo, pp.locator('button[aria-label="Delete"]:visible')); else { await pp.mouse.move(5, 450); await pressKey(pp, 'Delete'); }
    await deselect(pp, testInfo); await pressEl(pp, testInfo, pp.locator(Q.trash)); await pp.waitForTimeout(400); return shotBuf(pp);
  });
  await compare(testInfo, 'CANVAS-30-trash', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

const CANVAS_MENU = [
  ['Paste image', 'Ctrl+V'], ['Add images…', ''], ['Add sample pictures', ''], ['New board', ''], ['New carousel board (3 slides)', ''], ['Add text', ''], '-',
  ['Select all', 'Ctrl+A'], ['Fit all images', '⇧1'], ['Zoom to 100%', ''], '-', ['Remove all images', ''],
];
test('[CANVAS-31] right-click / long-press on the empty canvas: "Canvas · 2 images" menu with pimg\'s rows', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  const e = await emptyPoint(page, testInfo);
  expect(e, 'empty canvas spot').not.toBeNull();
  await contextAt(page, testInfo, e.x, e.y);
  const menu = page.locator(Q.menu).first();
  await expect(menu).toBeVisible();
  const read = await menu.evaluate((m) => {
    const head = m.querySelector('.pc-m-head, .cv-menu-head');
    const rows = [...m.querySelectorAll('.pc-m-i, .cv-menu-i, .pc-m-sep, .cv-menu-sep, [role=separator], [role=menuitem]')]
      .filter((e, i, a) => a.indexOf(e) === i && !e.closest('.pc-m-sub, .cv-menu-sub'))
      .map((b) => { if (b.matches('.pc-m-sep, .cv-menu-sep, [role=separator]')) return '-'; const t = b.querySelector('.pc-m-t, .cv-menu-t'); const k = b.querySelector('.pc-m-k, .cv-menu-k'); return [(t ? t.innerText : b.innerText).trim(), k ? k.innerText.trim() : '', b.classList.contains('is-danger') || /danger/.test(b.className)]; });
    return { head: head ? head.innerText.trim() : '', rows };
  });
  expect(read.head).toBe('Canvas · 2 images');
  expect(read.rows.map((r) => (r === '-' ? '-' : [r[0], r[1]]))).toEqual(CANVAS_MENU);
  expect(read.rows[read.rows.length - 1][2], 'Remove all images is the danger row').toBe(true);
  const draft = await shotBuf(page);
  await pressKey(page, 'Escape');
  const ref = await pimgShot(browser, testInfo, async (pp) => { await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await deselect(pp, testInfo); const ee = await emptyPoint(pp, testInfo); await contextAt(pp, testInfo, ee.x, ee.y); return shotBuf(pp); });
  await compare(testInfo, 'CANVAS-31-menu', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-32][REG-061] every edit is saved locally: after a move, a reload restores the canvas', async ({ page, browser }, testInfo) => {
  const { errors } = await openCanvas(page, testInfo, TWO);
  await deselect(page, testInfo);
  let p = await shot(page);
  const d0 = darkBox(p), g0 = greenBox(p);
  await drag(page, testInfo, d0.cx, d0.cy, d0.cx, d0.cy - Math.round(d0.h * 0.15));
  await deselect(page, testInfo);
  p = await shot(page);
  const d1 = greenBox(p), r1 = redBox(p);
  expect(d1 && d1.cy < g0.cy - 10, 'picture moved').toBe(true);
  await page.waitForTimeout(1800); // pimg saves 700 ms after the last change (L170)
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo(0, 0));
  p = await shot(page);
  const d2 = greenBox(p), r2 = redBox(p);
  expect(d2 && r2, 'both pictures restored after reload').toBeTruthy();
  expect(near(d2.cx, d1.cx, 4) && near(d2.cy, d1.cy, 4), `moved picture restored where it was (${d1.cx},${d1.cy} → ${d2.cx},${d2.cy})`).toBe(true);
  expect(near(r2.x, r1.x, 4) && near(r2.y, r1.y, 4), 'other picture and the view restored').toBe(true);
  const draft = await shotBuf(page);
  const ref = await pimgShot(browser, testInfo, async (pp) => {
    await openCanvas(pp, testInfo, { site: 'pimg', ...TWO }); await deselect(pp, testInfo); const dd = darkBox(await shot(pp));
    await drag(pp, testInfo, dd.cx, dd.cy, dd.cx, dd.cy - Math.round(dd.h * 0.15)); await deselect(pp, testInfo); await pp.waitForTimeout(1800);
    await pp.reload({ waitUntil: 'domcontentloaded' }); await pp.waitForLoadState('load', { timeout: 15000 }).catch(() => {}); await pp.waitForTimeout(800); await pp.evaluate(() => window.scrollTo(0, 0)); return shotBuf(pp);
  });
  await compare(testInfo, 'CANVAS-32-restored', ref, draft);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[CANVAS-33][REG-097] dragging 9 selected pictures for 2 s: no long task over 200 ms', async ({ page }, testInfo) => {
  const nine = ['dark-800x1200.png', 'light-1200x800.png', 'mid-900x900.png', 'light-1200x800.png', 'mid-900x900.png', 'light-1200x800.png', 'mid-900x900.png', 'light-1200x800.png', 'mid-900x900.png'];
  const { errors } = await openCanvas(page, testInfo, { images: nine });
  await deselect(page, testInfo);
  await pressEl(page, testInfo, page.locator(Q.selectAll));
  await page.waitForTimeout(2700);
  const d = darkBox(await shot(page));
  expect(d, 'first picture visible').not.toBeNull();
  const N = 60, dx = 140, dy = 70;
  const long = await longTasksDuring(page, async () => {
    if (isTouch(testInfo)) {
      await touchStart(page, [{ x: d.cx, y: d.cy }]);
      for (let i = 1; i <= N; i++) { await touchMove(page, [{ x: d.cx + (dx * i) / N, y: d.cy + (dy * i) / N }]); await page.waitForTimeout(33); }
      await touchEnd(page);
    } else {
      await page.mouse.move(d.cx, d.cy); await page.mouse.down();
      for (let i = 1; i <= N; i++) { await page.mouse.move(d.cx + (dx * i) / N, d.cy + (dy * i) / N); await page.waitForTimeout(33); }
      await page.mouse.up();
    }
  });
  testInfo.annotations.push({ type: 'long tasks', description: JSON.stringify(long) });
  const d1 = darkBox(await shot(page));
  expect(d1 && d1.cx - d.cx > dx * 0.6, 'the selection moved with the pointer').toBe(true);
  expect(long.filter((v) => typeof v === 'number' && v > 200), 'long tasks > 200 ms').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});
