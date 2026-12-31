// Canvas-region helpers (add, zoom, pan, select, snap, marquee, keyboard, autosave).
// Everything is read from what the user sees (DOM + screenshot pixels), so the same assertions run
// on pimg (sanity check: CANVAS_SUT=pimg) and on the draft. Board helpers are reused where they fit.
import { PNG } from 'pngjs';
import { FIX, SITES, gotoRetry } from '../../lib/sites.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { tap, touchStart, touchMove, touchEnd, longPress, pinch, isTouch } from '../../lib/input.mjs';
import { press, center, grab, frameOf, lines, blob, share, pixel, isAccent, isPink, isBlue } from './board.mjs';

export { press, center, grab, frameOf, lines, blob, share, pixel, isAccent, isPink, isBlue };

/**
 * Like lib/sites.mjs openSite (same steps: clear autosave, reload, dismiss consent, add fixtures), but it does not
 * block on 'networkidle' (pimg's long-lived analytics requests keep the shared, loaded test host from ever reaching it,
 * which made every open retry until the test timed out). Waits for the canvas and for the add toast instead.
 */
export async function open(page, site, opts) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { return await openOnce(page, site, opts); } catch (e) { last = e; if (!/net::ERR_|Timeout/.test(e.message)) throw e; await page.waitForTimeout(3000 + i * 3000); }
  }
  throw last;
}
async function openOnce(page, site, { images = ['light-1200x800.png', 'dark-800x1200.png'] } = {}) {
  const s = SITES[site];
  const errors = watchConsole(page);
  const url = s.url();
  await gotoRetry(page, url, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    try { const dbs = (await indexedDB.databases?.()) || []; await Promise.all(dbs.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }))); } catch {}
  });
  await gotoRetry(page, url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {}); // a hanging third-party request must not block
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.locator(s.canvas).first().waitFor({ state: 'visible', timeout: 30000 });
  const decline = page.getByRole('button', { name: /^Decline$/ });
  if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(500);
  if (images && images.length) {
    await addFiles(page, site, images);
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(300);
  return { errors, site: s };
}

/** Pick fixture files through the file input; if the app's handler was not wired yet (no "added" toast), pick again. */
export async function addFiles(page, site, files) {
  for (let i = 0; i < 3; i++) {
    await page.locator(SITES[site].fileInput).first().setInputFiles(files.map(FIX));
    if (/added/.test(await waitToast(page, /added/, 6000))) return;
    await page.locator(SITES[site].fileInput).first().setInputFiles([]).catch(() => {});
  }
}

/** Site under test. Default 'draft'; CANVAS_SUT=pimg runs the whole file against pimg to sanity-check the assertions. */
export const SUT = process.env.CANVAS_SUT || 'draft';
export const gate = (errors) => (SUT === 'pimg' ? [] : errors);

// Selectors that work on both sides (pimg: .pc-* / data-act, draft: #cv-*).
export const Q = {
  zoomLabel: '.pc-zoom:visible, #cv-zoomval:visible',
  zoomIn: '[data-act="zoom-in"]:visible, #cv-zoomin:visible',
  zoomOut: '[data-act="zoom-out"]:visible, #cv-zoomout:visible',
  fit: '.pc-top [data-act="fit"]:visible, #cv-zoomfit:visible',
  modeSelect: '[data-act="mode-select"]:visible, #cv-selmove:visible',
  modeHand: '[data-act="mode-hand"]:visible, #cv-hand:visible',
  multi: '.pc-top [data-act="multi"]:visible, #cv-multibtn:visible',
  selectAll: '.pc-rail [data-act="select-all"]:visible, #cv-selallbtn:visible',
  trash: '.pc-rail [data-act="trash"]:visible, #cv-trashbtn:visible',
  samples: '.pc-rail [data-act="samples"]:visible, #cv-samplebtn:visible',
  undo: '[data-act="undo"]:visible, #cv-undo:visible',
  redo: '[data-act="redo"]:visible, #cv-redo:visible',
  lock: 'button[aria-label="Keep proportions"]:visible',
  trashBox: '.pc-trash:visible, .cv-trashpanel:visible',
  restoreBtn: 'button:visible:text-is("Restore")',
  menu: '.pc-menu:visible, .cv-menu:visible',
  menuHead: '.pc-m-head, .cv-menu-head',
  toast: '.pc-toast, #cv-toast',
};

// ---------- pixel predicates ----------
export const isDarkFix = (r, g, b) => r <= 42 && g >= 18 && g <= 34 && b >= 28 && b <= 52;     // dark fixture body
export const isGreenFix = (r, g, b) => r < 95 && g > 170 && b < 120;                             // dark fixture's corner marker
export const isRedFix = (r, g, b) => r > 200 && g < 100 && b < 100;                              // light fixture's corner marker
export const isMintGuide = (r, g, b) => Math.abs(r - 43) < 40 && Math.abs(g - 184) < 40 && Math.abs(b - 148) < 40 && g > r + 60; // #2BB894
export const isWhiteH = (r, g, b) => r > 250 && g > 250 && b > 250;
export const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

const px = (p, x, y) => { const i = (y * p.width + x) * 4; return [p.data[i], p.data[i + 1], p.data[i + 2]]; };

/** Floating UI (toolbars, panel, dock, toast, cards): absolutely/fixed positioned boxes with a background. */
export async function uiRects(page) {
  return page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => {
    if (e.tagName === 'CANVAS' || !e.getClientRects().length) return false;
    if (e.matches('.hero-badge, .pc-cmd, .pc-dock, .pc-top, .pc-rail, .pc-panel, .pc-empty-card, #cv-brand, #cv-dock, .cv-zoom, #cv-leftbar') && getComputedStyle(e).visibility !== 'hidden') return true;
    const c = getComputedStyle(e); if (c.visibility === 'hidden' || !/absolute|fixed/.test(c.position)) return false;
    const r = e.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight || r.width < 30 || r.height < 20 || r.width > innerWidth * 0.9) return false;
    return c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none';
  }).map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
}
/** Screenshot (CSS px) with the floating UI painted mid grey, so pixel probes only see the canvas. */
export async function shot(page, { mask = true } = {}) {
  const p = PNG.sync.read(await page.screenshot({ scale: 'css', timeout: 30000 }));
  if (!mask) return p;
  // 6 px border: the multi-select mode outlines the whole canvas (css .pc.is-multi .pc-cv), which is not a selection frame
  for (let j = 0; j < p.height; j++) for (let i = 0; i < p.width; i++) if (i < 6 || j < 6 || i >= p.width - 6 || j >= p.height - 6) { const k = (j * p.width + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 128; }
  for (const r of await uiRects(page)) for (let j = Math.max(0, Math.floor(r.y)); j < Math.min(p.height, Math.ceil(r.y + r.h)); j++) for (let i = Math.max(0, Math.floor(r.x)); i < Math.min(p.width, Math.ceil(r.x + r.w)); i++) { const k = (j * p.width + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 128; }
  return p;
}
/** Selection accent: pimg pink or a saturated brand blue (D1). The draft's pale dashed document outline is not one. */
export const isSel = (r, g, b) => isPink(r, g, b) || (b > 200 && b - r > 110 && b - g > 60);
/** The single-selection frame (solid accent rectangle) in CSS px, or null. */
export function selFrame(p) { return frameOf(p, isSel); }
export const shotBuf = (page) => page.screenshot({ scale: 'css', timeout: 30000 });

/**
 * Classify the viewport in 48 px tiles: a "dot tile" is light, low-variance background holding a few small darker
 * pixels (the dot grid); a "checker tile" holds large darker areas. Toolbars (pure white, no dots), pictures
 * (not light, or no dots) are neither.
 */
export function bgTiles(p, { size = 48 } = {}) {
  const out = [];
  for (let ty = 0; ty + size <= p.height; ty += size) for (let tx = 0; tx + size <= p.width; tx += size) {
    const ls = [], cols = [];
    let ok = true;
    for (let y = ty; y < ty + size && ok; y++) for (let x = tx; x < tx + size; x++) {
      const c = px(p, x, y), l = luma(...c);
      if (l < 150) { ok = false; break; }
      ls.push(l); cols.push(c);
    }
    if (!ok) continue;
    const sorted = ls.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1];
    if (med < 225) continue;
    const dark = ls.filter((l) => l < med - 7).length / ls.length;
    const off = ls.filter((l) => l >= med - 7 && Math.abs(l - med) > 4).length / ls.length; // gradient / picture edge inside the tile
    const sat = cols.filter((c) => Math.max(...c) - Math.min(...c) > 60).length / cols.length;
    if (sat > 0.02) continue; // coloured content (picture, marker, icon)
    const base = cols.filter((c, i) => Math.abs(ls[i] - med) < 2);
    const avg = [0, 1, 2].map((k) => base.reduce((s, c) => s + c[k], 0) / Math.max(1, base.length));
    const dotPx = cols.filter((c, i) => ls[i] < med - 7);
    const dotAvg = [0, 1, 2].map((k) => dotPx.reduce((s, c) => s + c[k], 0) / Math.max(1, dotPx.length));
    out.push({ x: tx, y: ty, w: size, h: size, med, dark, base: avg, dot: dotPx.length ? dotAvg : null, kind: dark > 0.25 ? 'checker' : dark >= 0.003 && dark <= 0.15 && off < 0.03 ? 'dot' : 'plain' });
  }
  return out;
}
/** A point on the empty canvas (centre of a background tile with dots), preferring the given side; null if none. */
export function emptyPointFrom(p, testInfo, { avoid = [], prefer = 'any' } = {}) {
  const { width: W, height: H } = testInfo.project.use.viewport;
  let t = bgTiles(p, { size: 32 }).filter((t) => t.kind === 'dot')
    .filter((t) => !avoid.some((r) => t.x + t.w > r.x - 20 && t.x < r.x + r.w + 20 && t.y + t.h > r.y - 20 && t.y < r.y + r.h + 20));
  // stay away from the floating bars at the very edges and the bottom dock / rail
  // floating bars are already masked out of the shot; keep a small margin from the viewport edges
  t = t.filter((t) => t.y > 10 && t.y + t.h < H - 10 && t.x > 10 && t.x + t.w < W - 10);
  if (!t.length) return null;
  const score = (s) => prefer === 'below' ? -s.y : prefer === 'left' ? s.x : prefer === 'right' ? -s.x : Math.abs(s.x + s.w / 2 - W / 2) * 0 + Math.abs(s.y + s.h / 2 - H / 2);
  t.sort((a, b) => score(a) - score(b));
  return { x: t[0].x + t[0].w / 2, y: t[0].y + t[0].h / 2 };
}
export async function emptyPoint(page, testInfo, opts) { return emptyPointFrom(await shot(page), testInfo, opts); }

/** Bounding box of the dark fixture on screen (null if not visible). */
export function darkBox(p) { return blob(p, isDarkFix, { minPerLine: 14 }); }
export function redBox(p) { return blob(p, isRedFix, { minPerLine: 4 }); }
export function greenBox(p) { return blob(p, isGreenFix, { minPerLine: 4 }); }

/** Longest white run (horizontal and vertical) in a window around a handle point: the handle's on-screen size. */
export function handleSize(p, x, y, r = 18) {
  let bw = 0, bh = 0;
  const x0 = Math.max(0, Math.round(x - r)), x1 = Math.min(p.width - 1, Math.round(x + r));
  const y0 = Math.max(0, Math.round(y - r)), y1 = Math.min(p.height - 1, Math.round(y + r));
  for (let yy = y0; yy <= y1; yy++) { let run = 0; for (let xx = x0; xx <= x1; xx++) { if (isWhiteH(...px(p, xx, yy))) { run++; bw = Math.max(bw, run); } else run = 0; } }
  for (let xx = x0; xx <= x1; xx++) { let run = 0; for (let yy = y0; yy <= y1; yy++) { if (isWhiteH(...px(p, xx, yy))) { run++; bh = Math.max(bh, run); } else run = 0; } }
  return { w: bw, h: bh };
}
/** Dominant accent colour along a frame's left edge. */
export function frameColour(p, f) {
  const cs = [];
  for (let y = Math.round(f.y + f.h * 0.2); y < f.y + f.h * 0.8; y += 2) for (let x = Math.round(f.x - 2); x <= f.x + 2; x++) { const c = pixel(p, x, y); if (isSel(...c)) cs.push(c); }
  if (!cs.length) return null;
  return [0, 1, 2].map((k) => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
}
/** Number of distinct long accent verticals (each selected picture has 2; a single selection = 2). */
export function accentVerticals(p, min = 60) {
  // the multi-select mode outlines the whole canvas (dashed accent, css .pc.is-multi .pc-cv): ignore lines at the viewport edges
  return lines(p, isSel, { min, gap: 34 }).v.filter((l) => l.k > 12 && l.k < p.width - 12).length;
}

// ---------- input ----------
export async function pressKey(page, key) { await page.keyboard.press(key); await page.waitForTimeout(150); }
export async function pressEl(page, testInfo, loc) {
  const c = await center(loc); // scrolls the control into view first (pimg's rail is taller than the 390 px landscape editor)
  await press(page, testInfo, c.x, c.y);
  if (await page.evaluate(() => window.scrollY !== 0)) { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(250); } // and back up to the canvas
}
export async function contextAt(page, testInfo, x, y) {
  if (isTouch(testInfo)) await longPress(page, x, y, 700);
  else { await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300); }
}
/** Drag with the project's pointer; `during` runs while still pressed at the end point. */
export async function drag(page, testInfo, x0, y0, x1, y1, during, { steps = 14, button = 'left', key } = {}) {
  let r;
  if (isTouch(testInfo)) {
    await touchStart(page, [{ x: x0, y: y0 }]);
    for (let i = 1; i <= steps; i++) { await touchMove(page, [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }]); await page.waitForTimeout(16); }
    await page.waitForTimeout(80);
    if (during) r = await during();
    await touchEnd(page);
  } else {
    if (key) await page.keyboard.down(key);
    await page.mouse.move(x0, y0);
    await page.mouse.down({ button });
    await page.mouse.move(x1, y1, { steps });
    await page.waitForTimeout(80);
    if (during) r = await during();
    await page.mouse.up({ button });
    if (key) await page.keyboard.up(key);
  }
  await page.waitForTimeout(220);
  return r;
}
export async function zoomPct(page) {
  const t = await page.locator(Q.zoomLabel).first().innerText().catch(() => '');
  const m = /(\d+)\s*%/.exec(t); return m ? Number(m[1]) : NaN;
}
/** Zoom one step in (+1) or out (-1) with what the project's user has: zoom buttons if shown, else a pinch. */
export async function zoomStep(page, testInfo, dir) {
  const btn = page.locator(dir > 0 ? Q.zoomIn : Q.zoomOut);
  if (await btn.count()) { await pressEl(page, testInfo, btn); await page.waitForTimeout(250); return; }
  const { width: W, height: H } = testInfo.project.use.viewport;
  if (dir > 0) await pinch(page, W / 2, H / 2, 80, 100); else await pinch(page, W / 2, H / 2, 100, 80);
  await page.waitForTimeout(250);
}

/**
 * Open a site with fixture pictures. `images` are added together through the file input; `extra` are added one at a
 * time afterwards (each a separate add, so pictures are never auto-merged by the add itself). Mouse projects then press
 * V (pimg opens in hand mode on a mouse device, L83) and move the pointer off the canvas.
 */
export async function openCanvas(page, testInfo, { site = SUT, images = ['dark-800x1200.png'], extra = [] } = {}) {
  const o = await open(page, site, { images });
  for (const f of extra) { await page.waitForTimeout(2700); await addFiles(page, site, [f]); await page.waitForTimeout(900); }
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2600); // add toast fades (2.6 s in pimg)
  return o;
}
/** Deselect: Esc on desktop, a tap on the empty canvas on touch. */
export async function deselect(page, testInfo) {
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await pressKey(page, 'Escape'); return; }
  const e = await emptyPoint(page, testInfo);
  if (e) await tap(page, e.x, e.y);
  await page.waitForTimeout(250);
}
export async function toastText(page) {
  return page.evaluate(() => { const t = document.querySelector('.pc-toast.is-on, #cv-toast'); return t && t.getClientRects().length ? t.innerText.trim() : ''; });
}
export async function waitToast(page, re, timeout = 3500) {
  const t0 = Date.now(); let seen = '';
  while (Date.now() - t0 < timeout) { const t = await toastText(page); if (re.test(t)) return t; if (t) seen = t; await page.waitForTimeout(80); }
  return seen; // nothing matched: the last toast text that did show (or '')
}
/** A button's "on" state as the user can tell it: class is-on / aria-pressed / active, plus its background colour. */
export async function btnState(loc) {
  return loc.first().evaluate((b) => ({
    on: b.classList.contains('is-on') || b.classList.contains('active') || b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true',
    bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color,
  }));
}
export const visibleCount = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length, sel);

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
