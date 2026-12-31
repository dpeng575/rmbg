// Crop-region helpers (tests/crop.spec.mjs, scripts/capture-crop.mjs).
// Three sides:
//   il    = imglarger.com/cn/features/crop-image (Pintura editor) — the reference for the crop TOOL (deviations.md D3)
//   pimg  = pimg.app — the reference for crop ENTRY / EXIT and the ratio chips
//   draft = the build under test (DRAFT_URL)
// Real input only: page.mouse on desktop, CDP touch (lib/input.mjs) on touch projects.
// CROP_SUT=pimg|il is not supported for the whole file (the sides have different UIs); instead every
// comparison test runs the same assertion on the reference side first, so a broken assertion shows up there.
import { PNG } from 'pngjs';
import { openSite, FIX } from '../../lib/sites.mjs';
import { IMGLARGER_URL } from '../../lib/targets.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { tap, touchStart, touchMove, touchEnd, isTouch } from '../../lib/input.mjs';

export { isTouch };

// ---------------------------------------------------------------------------------------------------------
// selectors

export const D = {
  canvas: '#cv-canvas',
  dock: '#cv-dock',
  cropBtn: '#cv-dock .cv-grp[data-for="one"] button[aria-label^="Crop"]',
  oneGrp: '#cv-dock .cv-grp[data-for="one"]',
  cropbar: '.cv-cropbar',
  ratioLabel: '#cv-cropsize',
  cropsep: '.cv-cropbar .cv-cropsep',
  chip: (r) => `.cv-cropbar .cv-ratiochip[data-ratio="${r}"]`,
  chips: '.cv-cropbar .cv-cropchips .cv-ratiochip',
  sizes: '#cv-crop-sizes',
  apply: '#cv-crop-apply',
  cancel: '#cv-crop-cancel',
  pill: '#cv-croppill',
  tools: '#cv-croptools',
  reset: '#cv-ct-reset',
  rot90: '#cv-ct-rot',
  flip: '#cv-ct-flip',
  rot: { box: '#cv-rotruler', track: '#cv-ruler-dots', thumb: '#cv-ruler-thumb', val: '#cv-ruler-val', label: '#cv-rotruler .cv-rulertag' },
  zoom: { box: '#cv-zoomruler', track: '#cv-zoom-dots', thumb: '#cv-zoom-thumb', val: '#cv-zoom-val', label: '#cv-zoomruler .cv-rulertag' },
  isCrop: () => document.querySelector('#cv-croptools') && getComputedStyle(document.querySelector('#cv-croptools')).display !== 'none' && !!document.querySelector('.cv-cropping'),
};

export const P = {
  canvas: 'canvas.pc-cv',
  dock: '.pc-dock',
  cropBtn: '.pc-dock .pc-grp[data-for="one"] [data-act="crop"]',
  oneGrp: '.pc-dock .pc-grp[data-for="one"]',
  cropGrp: '.pc-dock .pc-grp[data-for="crop"]',
  ratioLabel: '.pc-grp[data-for="crop"] .pc-hint',
  cropsep: '.pc-grp[data-for="crop"] .pc-sep--v',
  chip: (r) => `.pc-grp[data-for="crop"] [data-ratio="${r}"]`,
  chips: '.pc-grp[data-for="crop"] .pc-ratios .pc-chip',
  apply: '.pc-grp[data-for="crop"] [data-act="crop-apply"]',
  cancel: '.pc-grp[data-for="crop"] [data-act="crop-cancel"]',
  isCrop: () => document.querySelector('.pc')?.getAttribute('data-sel') === 'crop',
};

export const IL = {
  root: '.PinturaRoot',
  revert: '.PinturaNavTools button[title="还原"]',
  undo: '.PinturaNavTools button[title="撤销"]',
  rotLeft: '.PinturaUtilHeader button[title="向左旋转"]',
  flipH: '.PinturaUtilHeader button[title="水平翻转"]',
  tabRot: '.PinturaTabList button[role=tab][id$="-rotation"]',
  tabZoom: '.PinturaTabList button[role=tab][id$="-zoom"]',
  // the active slider: inside the visible tab panel, or the lone rotator when Pintura hides the tabs (landscape phones)
  range: '.PinturaUtilFooter .PinturaRangeInput:not(.PinturaTabPanel[aria-hidden="true"] *)',
  rotRange: '.PinturaImageRotator .PinturaRangeInput',
  value: '.PinturaUtilFooter .PinturaRangeInput:not(.PinturaTabPanel[aria-hidden="true"] *) .PinturaRangeInputValue',
  inner: '.PinturaUtilFooter .PinturaRangeInput:not(.PinturaTabPanel[aria-hidden="true"] *) .PinturaRangeInputInner',
  meter: '.PinturaUtilFooter .PinturaRangeInput:not(.PinturaTabPanel[aria-hidden="true"] *) .PinturaRangeInputMeter',
  resetBtn: '.PinturaUtilFooter .PinturaRangeInput:not(.PinturaTabPanel[aria-hidden="true"] *) .PinturaRangeInputReset',
  handle: (d) => `.PinturaRectManipulator[data-direction="${d}"]`,
  footer: '.PinturaUtilFooter',
  save: '[role=dialog] footer button:last-child',
  cancel: '[role=dialog] footer button:first-child',
};

// ---------------------------------------------------------------------------------------------------------
// basic DOM / input

export async function box(page, sel) {
  return page.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.x + r.width, b: r.y + r.height,
      visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && !e.closest('[hidden]') };
  }, sel);
}
export const visible = async (page, sel) => !!(await box(page, sel))?.visible;
export const text = (page, sel) => page.evaluate((s) => (document.querySelector(s)?.textContent || '').trim(), sel);

export async function pressAt(page, testInfo, x, y) {
  if (isTouch(testInfo)) await tap(page, x, y);
  else { await page.mouse.click(x, y); await page.waitForTimeout(150); }
}
export async function press(page, testInfo, sel) {
  const b = await box(page, sel);
  if (!b || !b.visible) throw new Error('control not visible: ' + sel);
  await pressAt(page, testInfo, b.cx, b.cy);
}
export async function dblAt(page, testInfo, x, y) {
  if (isTouch(testInfo)) { await tap(page, x, y); await page.waitForTimeout(60); await tap(page, x, y); }
  else { await page.mouse.dblclick(x, y); await page.waitForTimeout(200); }
}

/**
 * One-pointer drag with real input. `during(i)` (optional) runs after every move and its results are returned.
 * Mouse on desktop projects, one finger (CDP) on touch projects.
 */
export async function drag(page, testInfo, x0, y0, x1, y1, { steps = 12, during, hold = 0 } = {}) {
  const out = [];
  const touch = isTouch(testInfo);
  if (touch) await touchStart(page, [{ x: x0, y: y0 }]); else { await page.mouse.move(x0, y0); await page.mouse.down(); }
  if (hold) await page.waitForTimeout(hold);
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps, y = y0 + ((y1 - y0) * i) / steps;
    if (touch) await touchMove(page, [{ x, y }]); else await page.mouse.move(x, y);
    await page.waitForTimeout(24);
    if (during) out.push(await during(i, x, y));
  }
  if (touch) await touchEnd(page); else await page.mouse.up();
  await page.waitForTimeout(250);
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// opening each side in crop mode

async function retry(fn, page) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { return await fn(); } catch (e) { last = e; await page.waitForTimeout(2000 + i * 3000); }
  }
  throw last;
}

/** imglarger: upload a fixture — the Pintura crop dialog opens by itself. The image never leaves the browser (blob: URLs only). */
export async function openIl(page, fixture = 'dark-800x1200.png') {
  const errors = watchConsole(page);
  await retry(async () => {
    await page.goto(IMGLARGER_URL, { waitUntil: 'load', timeout: 60000 });
    // the upload input only works once React has hydrated it
    await page.waitForFunction(() => { const e = document.querySelector('input[type=file]'); return e && Object.keys(e).some((k) => k.startsWith('__reactProps')); }, null, { timeout: 30000 });
    await page.locator('input[type=file]').first().setInputFiles(FIX(fixture));
    await page.waitForSelector(IL.rotRange, { timeout: 20000 });
  }, page);
  await page.waitForTimeout(1500); // Pintura's intro animation
  return { errors, page, side: 'il' };
}

/** Centre of the canvas element — both apps fit a freshly added single image to the middle of the canvas. */
async function canvasCentre(page, sel) {
  const b = await box(page, sel);
  return { x: b.cx, y: b.cy };
}

/** pimg / draft: add one fixture, select it with a tap/click in its middle, then press the dock's Crop button. */
export async function openEditor(page, site, testInfo, fixture = 'dark-800x1200.png', { enter = true } = {}) {
  const A = site === 'pimg' ? P : D;
  let errors;
  await retry(async () => { ({ errors } = await openSite(page, site, { images: [fixture] })); }, page);
  for (let i = errors.length - 1; i >= 0; i--) if (/requestfailed: net::ERR_ABORTED/.test(errors[i])) errors.splice(i, 1);
  const img = await imageRect(page, fixture);
  const c = img ? { x: img.x + img.w / 2, y: img.y + img.h / 2 } : await canvasCentre(page, A.canvas);
  await pressAt(page, testInfo, c.x, c.y);
  await page.waitForTimeout(300);
  if (enter) { await press(page, testInfo, A.cropBtn); await page.waitForTimeout(900); }
  return { errors, page, side: site, A, fixture };
}

export const inCrop = (S) => S.page.evaluate(S.A.isCrop);

// ---------------------------------------------------------------------------------------------------------
// pixels

export async function shot(page, clip) {
  return page.screenshot(clip ? { clip } : {});
}
export function readPng(buf) { return PNG.sync.read(buf); }
export const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// fixture colour predicates (after browser rendering; small tolerance)
export const IS_DARK = (r, g, b) => r < 52 && g < 46 && b < 62 && b >= r - 4;            // dark-800x1200 body
export const IS_RED = (r, g, b) => r > 190 && g < 110 && b < 110;                        // light-1200x800 corner marker
export const IS_LIGHTIMG = (r, g, b) => b > 240 && r > 205 && r < 240 && g > 222 && g < 245 && b - r > 8; // light-1200x800 body

/**
 * Bounding box (CSS px) of the region where `pred` pixels are dense: a column/row counts when at least
 * `minShare` of its pixels inside `within` match. Robust against thin text and icons of the same colour.
 */
export async function denseBox(page, pred, { within, minShare = 0.3 } = {}) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const vp = page.viewportSize();
  const W = within || { x: 0, y: 0, w: vp.width, h: vp.height };
  const p = readPng(await page.screenshot());
  const x0 = Math.max(0, Math.round(W.x * dpr)), y0 = Math.max(0, Math.round(W.y * dpr));
  const x1 = Math.min(p.width, Math.round((W.x + W.w) * dpr)), y1 = Math.min(p.height, Math.round((W.y + W.h) * dpr));
  const cols = new Array(x1).fill(0), rows = new Array(y1).fill(0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * p.width + x) * 4;
    if (pred(p.data[i], p.data[i + 1], p.data[i + 2])) { cols[x]++; rows[y]++; }
  }
  let L = -1, R = -1, T = -1, B = -1;
  const ch = (y1 - y0), cw = (x1 - x0);
  for (let x = x0; x < x1; x++) if (cols[x] >= ch * minShare * 0.25 && cols[x] >= 6) { if (L < 0) L = x; R = x; }
  for (let y = y0; y < y1; y++) if (rows[y] >= cw * minShare * 0.25 && rows[y] >= 6) { if (T < 0) T = y; B = y; }
  if (L < 0 || T < 0) return null;
  return { x: L / dpr, y: T / dpr, w: (R - L + 1) / dpr, h: (B - T + 1) / dpr };
}

/** Where the fixture image is drawn (CSS px). Light fixture: derived from the 120 px red marker (1/10 of the width). */
export async function imageRect(page, fixture) {
  if (/dark/.test(fixture)) return denseBox(page, IS_DARK, { minShare: 0.3 });
  if (/light/.test(fixture)) {
    const m = await denseBox(page, IS_RED, { minShare: 0.05 });
    if (!m) return null;
    const s = m.w / 120; return { x: m.x, y: m.y, w: 1200 * s, h: 800 * s, marker: m };
  }
  return null;
}

/** Share of `pred` pixels in small squares just inside each corner of `r` (CSS px). */
export async function cornerShares(page, r, pred, { inset = 8, size = 6 } = {}) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const buf = await page.screenshot();
  const sq = (x, y) => ({ x: x * dpr, y: y * dpr, width: size * dpr, height: size * dpr });
  const { pixelShare } = await import('../../lib/compare.mjs');
  return {
    tl: pixelShare(buf, pred, sq(r.x + inset, r.y + inset)),
    tr: pixelShare(buf, pred, sq(r.x + r.w - inset - size, r.y + inset)),
    bl: pixelShare(buf, pred, sq(r.x + inset, r.y + r.h - inset - size)),
    br: pixelShare(buf, pred, sq(r.x + r.w - inset - size, r.y + r.h - inset - size)),
  };
}

/** Max luminance contrast between a line of pixels and the pixels `off` px beside it (vertical line at x, CSS px). */
export async function lineContrast(page, x, y0, y1, { off = 5 } = {}) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const p = readPng(await page.screenshot());
  const L = (X, Y) => { const i = (Math.round(Y * dpr) * p.width + Math.round(X * dpr)) * 4; return lum(p.data[i], p.data[i + 1], p.data[i + 2]); };
  let best = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let dx = -2; dx <= 2; dx += 0.5) {
      const c = L(x + dx, y), n = (L(x + dx - off, y) + L(x + dx + off, y)) / 2;
      best = Math.max(best, Math.abs(c - n));
    }
  }
  return best;
}

/** Luminance spread (p95 - p5) inside a rect: a control is "visible" when its marks differ from its background. */
export async function lumSpread(page, r) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const p = readPng(await page.screenshot({ clip: { x: r.x, y: r.y, width: r.w, height: r.h } }));
  const v = [];
  for (let i = 0; i < p.data.length; i += 4) v.push(lum(p.data[i], p.data[i + 1], p.data[i + 2]));
  v.sort((a, b) => a - b);
  return { p5: v[Math.floor(v.length * 0.05)], p95: v[Math.floor(v.length * 0.95)], spread: v[Math.floor(v.length * 0.95)] - v[Math.floor(v.length * 0.05)], dpr };
}

// ---------------------------------------------------------------------------------------------------------
// imglarger (Pintura) sliders

export const ilValue = (page) => page.evaluate((s) => document.querySelector(s)?.textContent || '', IL.value);
export const num = (s) => parseFloat(String(s).replace('−', '-').replace(/[^\d.+-]/g, '')) || 0;
export const ilMeterX = (page) => page.evaluate((s) => { const m = /translateX\((-?[\d.]+)px/.exec(document.querySelector(s)?.style.transform || ''); return m ? +m[1] : NaN; }, IL.meter);

/** Pintura moves the ruler under a fixed centre pin: dragging LEFT increases the value. 40 ticks x 10 px span the range. */
export async function ilDragBy(page, testInfo, dx, opts = {}) {
  const r = await box(page, IL.range);
  return drag(page, testInfo, r.cx, r.cy + 8, r.cx + dx, r.cy + 8, opts);
}
export async function ilRotateTo(page, testInfo, deg) {
  if (await visible(page, IL.tabRot) && !(await page.evaluate((s) => document.querySelector(s)?.getAttribute('aria-hidden') === 'false', '.PinturaTabPanel[id$="-rotation"]'))) await press(page, testInfo, IL.tabRot);
  const PX = 400 / 90; // px per degree
  for (let i = 0; i < 4; i++) {
    const cur = num(await ilValue(page));
    if (Math.abs(cur - deg) < 0.5) break;
    await ilDragBy(page, testInfo, -(deg - cur) * PX, { steps: 10 });
  }
  return num(await ilValue(page));
}
/** Crop rectangle on screen: centres of the tl and br corner manipulators. */
export async function ilCropRect(page) {
  const a = await box(page, IL.handle('tl')), b = await box(page, IL.handle('br'));
  return { x: a.cx, y: a.cy, w: b.cx - a.cx, h: b.cy - a.cy };
}

// ---------------------------------------------------------------------------------------------------------
// draft rulers

export async function rulerState(page, R = D.rot) {
  return page.evaluate((R) => {
    const q = (s) => document.querySelector(s);
    const rb = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }; };
    return { val: (q(R.val)?.textContent || '').trim(), thumb: rb(q(R.thumb)), track: rb(q(R.track)), box: rb(q(R.box)), cls: q(R.box)?.className || '' };
  }, R);
}
/** Drag a draft ruler thumb by dx px (real input) and record value/thumb at every step. */
export async function draftDragThumb(page, testInfo, R, dx, opts = {}) {
  const s = await rulerState(page, R);
  return drag(page, testInfo, s.thumb.cx, s.thumb.cy, s.thumb.cx + dx, s.thumb.cy, { ...opts, during: async () => rulerState(page, R) });
}
export async function draftRotateTo(page, testInfo, deg) {
  for (let i = 0; i < 5; i++) {
    const s = await rulerState(page, D.rot);
    const cur = num(s.val);
    if (Math.abs(cur - deg) < 0.5) break;
    // the thumb moves ~3 px per degree; the value follows the pointer at ~6 px per degree on switchbg — read and correct
    const pxPerDeg = (s.track.w - 40) / 90;
    await draftDragThumb(page, testInfo, D.rot, (deg - cur) * pxPerDeg * (i === 0 ? 1 : 1.6), { steps: 10 });
  }
  return num((await rulerState(page, D.rot)).val);
}
