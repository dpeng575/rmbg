// Board-region helpers: site-agnostic selectors, real-input wrappers and pixel probes.
// Everything is read from what the user sees (DOM + screenshot pixels), so the same assertions
// run on pimg (sanity check: BOARD_SUT=pimg) and on the draft.
import { PNG } from 'pngjs';
import { openSite, FIX } from '../../lib/sites.mjs';
import { tap, touchStart, touchMove, touchEnd, longPress, mouseDrag, isTouch } from '../../lib/input.mjs';

/** Site under test. Default 'draft'; BOARD_SUT=pimg runs the whole file against pimg to sanity-check the assertions. */
export const SUT = process.env.BOARD_SUT || 'draft';

/** Console gate: on the draft every error counts; in pimg sanity mode pimg's own aborted beacons are not our business. */
export const gate = (errors) => (SUT === 'pimg' ? [] : errors);

// Selectors that work on both sides (pimg: .pc-* / data-act, draft: #cv-* / cv-*). Both copy pimg's aria-labels.
export const Q = {
  newBoard: '[data-act="board-new"]:visible, #cv-board-new:visible',
  fit: '[data-act="fit"]:visible, #cv-zoomfit:visible',
  dockAdd: 'button[aria-label="Add pictures to the board"]:visible',
  dockDup: 'button[aria-label="Duplicate board"]:visible',
  dockDel: 'button[aria-label="Delete board"]:visible',
  dockCopy: 'button[aria-label="Copy board"]:visible',
  dockSettings: 'button[aria-label="Board settings"]:visible',
  dockGroup: '.pc-grp[data-for="board"], #cv-dock [data-for="board"]',
  toast: '.pc-toast, #cv-toast',
  menu: '.pc-menu:visible, .cv-menu:visible',
  menuHead: '.pc-m-head, .cv-menu-head',
  menuItem: '.pc-m-i, .cv-menu-i',
  menuText: '.pc-m-t, .cv-menu-t',
  menuKey: '.pc-m-k, .cv-menu-k',
  panelW: '[data-bk="w"], #cv-bk-w',
  panelH: '[data-bk="h"], #cv-bk-h',
  swatch: (c) => `[data-c1="${c}"]:visible`,
};

/** openSite with a retry: the shared runner sees transient ERR_CONNECTION_CLOSED from pimg/switchbg. */
export async function open(page, site, opts) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { return await openSite(page, site, opts); } catch (e) { last = e; await page.waitForTimeout(3000 + i * 4000); }
  }
  throw last;
}

/** Second page for compare cases, same device settings as the project. */
export async function pimgPage(browser, testInfo) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  return { ctx, page: await ctx.newPage() };
}

// ---------- real input ----------
export async function press(page, testInfo, x, y) {
  if (isTouch(testInfo)) await tap(page, x, y);
  else { await page.mouse.click(x, y); await page.waitForTimeout(120); }
}
export async function center(loc) {
  const l = loc.first();
  await l.scrollIntoViewIfNeeded().catch(() => {});
  const r = await l.boundingBox();
  if (!r) throw new Error('element has no box: ' + loc);
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, r };
}
export async function pressEl(page, testInfo, loc) {
  const c = await center(loc);
  await press(page, testInfo, c.x, c.y);
}
/** Drag with the project's pointer; `during` (optional) runs while the pointer is still down at the end point. */
export async function drag(page, testInfo, x0, y0, x1, y1, during, steps = 12) {
  let r;
  if (isTouch(testInfo)) {
    await touchStart(page, [{ x: x0, y: y0 }]);
    for (let i = 1; i <= steps; i++) { await touchMove(page, [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }]); await page.waitForTimeout(16); }
    await page.waitForTimeout(60);
    if (during) r = await during();
    await touchEnd(page);
  } else {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps });
    await page.waitForTimeout(60);
    if (during) r = await during();
    await page.mouse.up();
  }
  await page.waitForTimeout(200);
  return r;
}
export async function contextMenuAt(page, testInfo, x, y) {
  if (isTouch(testInfo)) await longPress(page, x, y, 700);
  else { await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300); }
}

/** Open a site with the dark reference image (left), then create a board with the New board button. */
export async function setupBoard(page, testInfo, site = SUT, { images = ['dark-800x1200.png'], fit = false } = {}) {
  const o = await open(page, site, { images });
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); } // pimg starts in hand mode on mouse devices
  await revealRail(page, testInfo);
  await pressEl(page, testInfo, page.locator(Q.newBoard));
  await page.waitForTimeout(900);
  if (fit) await fitAll(page, testInfo);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  return o;
}
/**
 * pimg ≤ 720 px hides the left rail (with New board) while a picture is selected (css `.pc[data-sel=one] .pc-rail{display:none}`),
 * and an added picture starts selected. A user first taps the empty canvas to deselect; do the same.
 */
export async function revealRail(page, testInfo) {
  if (await page.locator(Q.newBoard).count()) return;
  const { width: W, height: H } = testInfo.project.use.viewport;
  for (const [x, y] of [[W - 8, 150], [W - 8, Math.round(H / 2)], [8, Math.round(H / 2)]]) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await press(page, testInfo, x, y);
    await page.waitForTimeout(250);
    if (await page.locator(Q.newBoard).count()) return;
  }
}
export async function fitAll(page, testInfo) {
  await pressEl(page, testInfo, page.locator(Q.fit));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
}
/** Click the dock "Add pictures to the board" button and pick a fixture through the real file chooser. */
export async function addViaDock(page, testInfo, file = 'light-1200x800.png') {
  const fc = page.waitForEvent('filechooser', { timeout: 8000 });
  await pressEl(page, testInfo, page.locator(Q.dockAdd));
  const chooser = await fc;
  await chooser.setFiles(FIX(file));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1600);
}

// ---------- pixels ----------
/** Floating side panel (pimg .pc-panel, draft cv-*panel): its swatches/buttons would read as board pixels, and boards under it are hidden anyway. */
const PANEL = '.pc-panel, [id^="cv-"][id*="panel"], [class*="cv-panel"], [id^="cv-"][id*="inspector"]';
/** Screenshot (CSS px) with the visible side panel painted neutral grey so pixel probes only see the canvas. */
export async function grab(page) {
  const p = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  const rects = await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => { const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && e.getClientRects().length; })
    .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 150 && r.height > 150 && r.width < innerWidth * 0.6).map((r) => [r.x, r.y, r.width, r.height]), PANEL).catch(() => []);
  for (const [x, y, w, h] of rects) for (let j = Math.max(0, Math.floor(y)); j < Math.min(p.height, Math.ceil(y + h)); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(p.width, Math.ceil(x + w)); i++) { const k = (j * p.width + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 128; }
  return p;
}
export async function grabBuf(page) { return page.screenshot({ scale: 'css' }); }

export const isPink = (r, g, b) => r > 200 && r - g > 70 && b > g + 15;               // pimg #FF5C8A / #E23C6E
export const isBlue = (r, g, b) => b > 200 && b - r > 70 && b - g > 40 && r < 170;     // draft brand blue (deviation D1)
export const isAccent = (r, g, b) => isPink(r, g, b) || isBlue(r, g, b);
export const isMint = (r, g, b) => g > 150 && g - r > 50 && g > b + 10;              // snap guides #2BB894
export const isRed = (r, g, b) => r > 200 && g < 100 && b < 100;                      // light fixture's corner marker
export const isDark = (r, g, b) => r < 50 && g < 50 && b < 60;                        // dark fixture
export const isWhite = (r, g, b) => r > 250 && g > 250 && b > 250;
export const isGreyTitle = (r, g, b) => Math.abs(r - 138) < 35 && Math.abs(g - 128) < 35 && Math.abs(b - 163) < 35 && b > r + 10; // #8A80A3

const px = (p, x, y) => { const i = (y * p.width + x) * 4; return [p.data[i], p.data[i + 1], p.data[i + 2]]; };

function runs(len, test, gap) {
  // longest run of `test(i)` along one line, allowing small interruptions (handles sit on the frame line)
  let best = null, cur = null;
  for (let i = 0; i < len; i++) {
    if (!test(i)) continue;
    if (cur && i - cur.e <= gap) cur.e = i; else cur = { s: i, e: i };
    if (!best || cur.e - cur.s > best.e - best.s) best = { s: cur.s, e: cur.e };
  }
  return best;
}
function clusters(lines) {
  const out = [];
  for (const l of lines) {
    const c = out[out.length - 1];
    if (c && l.k - c.k1 <= 3) { c.k1 = l.k; c.s = Math.min(c.s, l.s); c.e = Math.max(c.e, l.e); } else out.push({ k0: l.k, k1: l.k, s: l.s, e: l.e });
  }
  return out.map((c) => ({ k: (c.k0 + c.k1) / 2, s: c.s, e: c.e }));
}
/** Long straight lines of a colour: vertical and horizontal clusters. */
export function lines(p, pred, { min = 80, gap = 34, region } = {}) {
  const x0 = region ? Math.max(0, Math.round(region.x)) : 0, y0 = region ? Math.max(0, Math.round(region.y)) : 0;
  const x1 = region ? Math.min(p.width, Math.round(region.x + region.w)) : p.width, y1 = region ? Math.min(p.height, Math.round(region.y + region.h)) : p.height;
  const v = [], h = [];
  for (let x = x0; x < x1; x++) { const r = runs(y1 - y0, (i) => pred(...px(p, x, y0 + i)), gap); if (r && r.e - r.s >= min) v.push({ k: x, s: y0 + r.s, e: y0 + r.e }); }
  for (let y = y0; y < y1; y++) { const r = runs(x1 - x0, (i) => pred(...px(p, x0 + i, y)), gap); if (r && r.e - r.s >= min) h.push({ k: y, s: x0 + r.s, e: x0 + r.e }); }
  return { v: clusters(v), h: clusters(h) };
}
/**
 * The selection frame of the selected board (accent-coloured rectangle) in CSS px, or null.
 * Left/right from the outermost long vertical accent lines, top/bottom from long horizontal ones between them.
 */
export function frameOf(p, pred = isAccent) {
  const { v, h } = lines(p, pred);
  if (v.length < 2) return null;
  let best = null;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
    const L = v[i], R = v[j], w = R.k - L.k;
    if (w < 40) continue;
    const ov = Math.min(L.e, R.e) - Math.max(L.s, R.s);
    if (ov < 0.6 * Math.min(L.e - L.s, R.e - R.s)) continue;
    // horizontal edges: long accent rows that start/end at the two verticals
    const hs = h.filter((c) => c.e - c.s >= 0.6 * w && Math.abs(c.s - L.k) < 14 && Math.abs(c.e - R.k) < 14);
    const score = hs.length * 10000 + w;
    if (!best || score > best.score) best = { L, R, w, hs, score };
  }
  if (!best) return null;
  const { L, R, w, hs } = best;
  const s0 = Math.min(L.s, R.s), e0 = Math.max(L.e, R.e);
  let top = s0, bottom = e0;
  if (hs.length >= 2) { top = hs[0].k; bottom = hs[hs.length - 1].k; }
  else if (hs.length === 1) { if (Math.abs(hs[0].k - e0) < 14) bottom = hs[0].k; else top = hs[0].k; }
  return { x: L.k, y: top, w, h: bottom - top, vCount: v.length, hCount: hs.length };
}
export async function frame(page) { return frameOf(await grab(page)); }

/** Bounding box of a colour blob: columns/rows that hold at least `minPerLine` matching pixels. */
export function blob(p, pred, { minPerLine = 12, region } = {}) {
  const x0 = region ? Math.max(0, Math.round(region.x)) : 0, y0 = region ? Math.max(0, Math.round(region.y)) : 0;
  const x1 = region ? Math.min(p.width, Math.round(region.x + region.w)) : p.width, y1 = region ? Math.min(p.height, Math.round(region.y + region.h)) : p.height;
  const col = new Array(p.width).fill(0), row = new Array(p.height).fill(0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (pred(...px(p, x, y))) { col[x]++; row[y]++; }
  const xs = [], ys = [];
  col.forEach((n, x) => { if (n >= minPerLine) xs.push(x); });
  row.forEach((n, y) => { if (n >= minPerLine) ys.push(y); });
  if (!xs.length || !ys.length) return null;
  return { x: xs[0], y: ys[0], w: xs[xs.length - 1] - xs[0], h: ys[ys.length - 1] - ys[0], cx: (xs[0] + xs[xs.length - 1]) / 2, cy: (ys[0] + ys[ys.length - 1]) / 2 };
}
/** Count separate red markers (light fixture) by splitting the red columns into groups. */
export function redMarkers(p) {
  const col = new Array(p.width).fill(0);
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (isRed(...px(p, x, y))) col[x]++;
  let n = 0, inRun = false;
  const centers = []; let s = 0;
  col.forEach((c, x) => { const on = c >= 4; if (on && !inRun) { n++; s = x; } if (!on && inRun) centers.push((s + x - 1) / 2); inRun = on; });
  if (inRun) centers.push((s + p.width - 1) / 2);
  return centers;
}
export function share(p, pred, r) {
  let hit = 0, n = 0;
  for (let y = Math.max(0, Math.round(r.y)); y < Math.min(p.height, Math.round(r.y + r.h)); y++)
    for (let x = Math.max(0, Math.round(r.x)); x < Math.min(p.width, Math.round(r.x + r.w)); x++) { n++; if (pred(...px(p, x, y))) hit++; }
  return n ? hit / n : 0;
}
export function pixel(p, x, y) { return px(p, Math.round(x), Math.round(y)); }

/** Rows of the board title (text drawn above the top-left corner). Returns { rows, accent, grey }. */
export function titleBand(p, f, pred) {
  const r = { x: Math.round(f.x - 2), y: Math.round(f.y - 32), w: Math.round(Math.min(260, f.w)), h: 28 };
  let top = null, bottom = null, count = 0;
  for (let y = Math.max(0, r.y); y < r.y + r.h; y++) {
    let any = false;
    for (let x = Math.max(0, r.x); x < r.x + r.w; x++) if (pred(...px(p, x, y))) { any = true; count++; }
    if (any) { if (top === null) top = y; bottom = y; }
  }
  return { top, bottom, height: top === null ? 0 : bottom - top + 1, count };
}

/** Long tasks while `fn` runs. */
export async function longTasksDuring(page, fn) {
  await page.evaluate(() => {
    window.__lt = [];
    try { window.__ltObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }); window.__ltObs.observe({ type: 'longtask', buffered: false }); } catch (e) { window.__lt = ['unsupported']; }
  });
  await fn();
  await page.waitForTimeout(300);
  return page.evaluate(() => { window.__ltObs && window.__ltObs.disconnect(); return window.__lt; });
}

/** Visible text of the toast right now. */
export async function toastText(page) {
  return page.evaluate(() => { const t = document.querySelector('.pc-toast.is-on, #cv-toast'); return t ? t.textContent.trim() : ''; });
}
export async function waitToast(page, re, timeout = 3000) {
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < timeout) { last = await toastText(page); if (re.test(last)) return last; await page.waitForTimeout(100); }
  return last;
}
/** Tooltip text of a control: pimg moves title → data-tip on load; both sides keep aria-label. */
export async function tipOf(loc) {
  return loc.first().evaluate((e) => e.getAttribute('data-tip') || e.getAttribute('title') || '');
}
