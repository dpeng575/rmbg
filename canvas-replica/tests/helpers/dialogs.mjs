// Dialogs region helpers (image-menu rows: Crop to a size, Passport photo sheet, Straighten, Split into pieces).
// Assertions read user-visible text/DOM/pixels so the same file runs on pimg (DLG_SUT=pimg sanity check)
// and on the draft. Draft selectors are only the batch-1 menu adapters; everything inside the dialogs is
// located by the texts pimg shows (the draft must copy them 1:1, deviations.md Q1).
import { expect, test } from '@playwright/test';
import { tap } from '../../lib/input.mjs';
import { attachCompare } from '../../lib/compare.mjs';
import * as M from './menu.mjs';
import { SITES, FIX, gotoRetry } from '../../lib/sites.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { PNG } from 'pngjs';
import { isAccent, share } from './board.mjs';

export const SUT = process.env.DLG_SUT || 'draft';
export const ROW = {
  presets: 'Crop to a size (Instagram, passport…)',
  passport: 'Passport photo sheet (4 × 6, A4)…',
  straighten: 'Straighten (fix perspective)…',
  split: 'Split into pieces',
};
export const ROW_SRC = { presets: 'L1545', passport: 'L1546', straighten: 'L1548', split: 'L1558' };
export const SPLITS = [
  { t: '2 side by side', cols: 2, rows: 1 }, { t: '2 stacked', cols: 1, rows: 2 },
  { t: '3 side by side', cols: 3, rows: 1 }, { t: '3 stacked', cols: 1, rows: 3 },
  { t: '2 × 2 grid', cols: 2, rows: 2 }, { t: '3 × 3 grid', cols: 3, rows: 3 },
];
// pimg PRESETS (L1788-1826), English build: the zh/ja/ko rows are filtered out by LANG (L1826).
export const PRESET_GROUPS = ['Social media', 'Photos & print', 'Web & devices'];
export const PRESETS_EN = [
  ['Social media', 'Instagram post, square', 1080, 1080], ['Social media', 'Instagram post, portrait', 1080, 1350],
  ['Social media', 'Instagram / TikTok story', 1080, 1920], ['Social media', 'YouTube thumbnail', 1280, 720],
  ['Social media', 'X (Twitter) post', 1600, 900], ['Social media', 'X (Twitter) header', 1500, 500],
  ['Social media', 'Facebook / link preview', 1200, 630], ['Social media', 'Facebook cover', 851, 315],
  ['Social media', 'LinkedIn banner', 1584, 396], ['Social media', 'Pinterest pin', 1000, 1500],
  ['Photos & print', 'Passport photo 2 × 2 in (US)', 600, 600], ['Photos & print', 'ID photo 35 × 45 mm', 413, 531],
  ['Photos & print', 'Print 4 × 6 in', 1800, 1200], ['Photos & print', 'Print 5 × 7 in', 2100, 1500],
  ['Photos & print', 'ID card 85.6 × 54 mm (300 dpi)', 1011, 638], ['Photos & print', 'A4 at 300 dpi', 2480, 3508],
  ['Web & devices', 'Profile picture', 400, 400], ['Web & devices', 'App icon', 512, 512],
  ['Web & devices', 'Full HD wallpaper', 1920, 1080], ['Web & devices', '4K wallpaper', 3840, 2160],
  ['Web & devices', 'Phone wallpaper', 1170, 2532], ['Web & devices', 'Blog / website hero', 1920, 1080],
];

/**
 * Open a site like lib/sites.mjs openSite (add fixtures), but with one navigation and without waiting for `networkidle`:
 * on the shared runner pimg's analytics keep the network busy and openSite's networkidle wait times out.
 * Waits for the editor canvas + file input instead (networkidle is still awaited for at most 6 s).
 */
async function openFast(page, site, images) {
  const s = SITES[site];
  const errors = watchConsole(page);
  // every test / capture runs in a fresh browser context, so there is no autosave to clear: one navigation is enough
  await gotoRetry(page, s.url(), { waitUntil: 'domcontentloaded' }); // 'load' can hang for minutes here (a third-party request never finishes)
  await page.waitForLoadState('load', { timeout: 6000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
  await page.locator(s.canvas).first().waitFor({ state: 'attached', timeout: 20000 });
  const decline = page.getByRole('button', { name: /^Decline$/ });
  if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
  if (images && images.length) {
    await page.locator(s.fileInput).first().setInputFiles(images.map(FIX));
    await page.waitForTimeout(1800);
  }
  await page.waitForTimeout(300);
  return { page, errors: site === 'draft' ? errors : [], ui: M.UI[site], site };
}
/** openFast with retries (shared runner sees transient connection resets). */
export async function open(page, site, images = M.IMAGE_ONE) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { return await openFast(page, site, images); } catch (e) { last = e; await page.waitForTimeout(3000 + i * 4000); }
  }
  throw last;
}
export async function newSide(browser, testInfo) { return M.newSidePage(browser, testInfo); }

export async function press(page, touch, x, y) {
  if (touch) await tap(page, x, y); else { await page.mouse.click(x, y); await page.waitForTimeout(150); }
}
/** Press the centre of a visible locator with real input. */
export async function pressLoc(page, touch, loc) {
  const l = loc.first();
  await l.scrollIntoViewIfNeeded().catch(() => {});
  const r = await l.boundingBox();
  if (!r) throw new Error('no box for ' + loc);
  await press(page, touch, r.x + r.width / 2, r.y + r.height / 2);
}

/**
 * Open the image menu on the light picture and press `row` (key of ROW). Fails fast with a clear message
 * when the menu has no such row (draft v34 has none of the Q1 rows) instead of timing out.
 * `onMissing(shot)` runs before the failure so compare tests can still attach the side-by-side.
 */
export async function menuRow(S, key, touch, { at, onMissing } = {}) {
  const label = ROW[key];
  await M.openImageMenu(S.page, S.ui, touch, at || (await imgPoint(S.page)));
  let b = null;
  for (let i = 0; i < 6 && !b; i++) { b = await M.rowBox(S.page, S.ui, label); if (!b) await S.page.waitForTimeout(250); }
  if (!b && onMissing) await onMissing(await shot(S.page));
  expect(b, `image menu has a row "${label}" (pimg ${ROW_SRC[key]}; deviations.md Q1: build it 1:1)`).not.toBeNull();
  const vp = S.page.viewportSize();
  if (b.y < 0 || b.y + b.h > vp.height) b = (await rowInView(S.page, S.ui, label)) || b;
  if (b.y + b.h / 2 > vp.height - 4) {
    // pimg ≥721 px uses the flyout menu without a max-height: at 844x390 its lower rows are cut off by the viewport
    // (spec/menu.md MENU-15), so the reference itself cannot reach this row there.
    const why = `"${label}" is below the viewport (menu does not scroll at ${vp.width}x${vp.height}; pimg limitation, spec/menu.md MENU-15)`;
    let inTest = true; try { test.info(); } catch { inTest = false; }
    if (inTest) test.skip(true, why); // same limit on both sides: not a draft gap
    throw new Error(why);
  }
  return b;
}
export async function pressMenuRow(S, key, touch, opts) {
  const b = await menuRow(S, key, touch, opts);
  await M.pressRow(S.page, b, touch, ROW[key]);
  await S.page.waitForTimeout(500);
}
/**
 * Phones: the menu is capped at the screen height and scrolls (pimg `max-height:calc(100% - 16px); overflow-y:auto`), so a lower
 * row or an inline submenu row can sit outside the visible part. Bring it into view the way a user would see it
 * (scroll the menu box, not the page), then return its fresh box.
 */
async function rowInView(page, ui, label, sub = false) {
  await page.evaluate(([sel, label]) => {
    const el = [...document.querySelectorAll(sel)].find((b) => b.getClientRects().length && (b.querySelector('.pc-m-t, .cv-menu-t') || b).textContent.trim() === label);
    // only scroll a scrollable menu box: scrolling the page would close the menu (pimg L1662-1667)
    let box = el && el.parentElement;
    while (box && box !== document.body && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (el && box && box !== document.body) { const r = el.getBoundingClientRect(), br = box.getBoundingClientRect(); box.scrollTop += r.top + r.height / 2 - (br.top + br.height / 2); }
  }, [sub ? ui.subRows : ui.topRows, label]);
  await page.waitForTimeout(150);
  if (!sub) return M.rowBox(page, ui, label);
  const sb = await M.readSub(page, ui);
  return sb && sb.rows.find((x) => x.t === label);
}
/** Split › <layout> through the real submenu (flyout on hover, inline on tap; pimg needs up to 2 taps, MENU-14). */
export async function splitVia(S, layout, touch, opts) {
  const b = await menuRow(S, 'split', touch, opts);
  let sub = null;
  const ok = (x) => x && x.rows.some((r) => r.t === layout);
  for (let i = 0; i < 3 && !ok(sub); i++) {
    let bb = (await M.rowBox(S.page, S.ui, ROW.split)) || b;
    if (bb.y < 0 || bb.y + bb.h > S.page.viewportSize().height) bb = (await rowInView(S.page, S.ui, ROW.split)) || bb;
    if (touch) await tap(S.page, bb.x + 40, bb.y + bb.h / 2);
    else { await S.page.mouse.move(bb.x + 20, bb.y + bb.h / 2, { steps: 2 }); await M.hoverRow(S.page, bb); } // enter from the row itself, not across Flip
    await S.page.waitForTimeout(350);
    sub = await M.readSub(S.page, S.ui);
  }
  if (touch && !ok(sub)) {
    // pimg in Chromium touch emulation: each tap fires the compat mouseenter (opens, L1622) and then click (L1621 toggles it
    // shut), and the emulated mouse then leaves to the canvas, so taps never leave it open. Fall back to hovering the row.
    const bb = (await M.rowBox(S.page, S.ui, ROW.split)) || b;
    await S.page.mouse.move(bb.x + 40, bb.y + bb.h / 2, { steps: 2 });
    await S.page.waitForTimeout(350);
    sub = await M.readSub(S.page, S.ui);
    if (ok(sub)) try { test.info().annotations.push({ type: 'note', description: 'Split submenu opened by hover: tap toggled it shut (touch-emulation compat mouse events)' }); } catch { /* capture script */ }
  }
  expect(sub, '"Split into pieces" opens its submenu').not.toBeNull();
  let r = sub.rows.find((x) => x.t === layout);
  expect(r, `submenu row "${layout}" (pimg L1558-1561)`).toBeTruthy();
  if (r.y < 0 || r.y + r.h > S.page.viewportSize().height) r = (await rowInView(S.page, S.ui, layout, true)) || r;
  if (touch) await tap(S.page, r.x + 30, r.y + r.h / 2); else await S.page.mouse.click(r.x + 30, r.y + r.h / 2);
  await S.page.waitForTimeout(1200);
}

// ---------- screenshots ----------
/** Viewport screenshot in CSS px. Long timeout: Playwright waits for web fonts, which can stall on this network. */
export async function shot(page) {
  try { return await page.screenshot({ scale: 'css', timeout: 15_000 }); } catch (e) {
    if (!/Timeout/.test(String(e.message))) throw e;
    // Playwright waits for web fonts first; when the font request stalls, take the frame through CDP (no font wait)
    const vp = page.viewportSize();
    const c = await page.context().newCDPSession(page);
    const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: vp.width, height: vp.height, scale: 1 } });
    await c.detach().catch(() => {});
    return Buffer.from(r.data, 'base64');
  }
}
/** Screenshot with the floating side panel painted grey (same idea as helpers/board.mjs grab) so only the canvas is probed. */
const PANEL = '.pc-panel, [id^="cv-"][id*="panel"], [class*="cv-panel"], [id^="cv-"][id*="inspector"]';
export async function grab(page) {
  const p = PNG.sync.read(await shot(page));
  const rects = await page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => { const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && e.getClientRects().length; })
    .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 150 && r.height > 150 && r.width < innerWidth * 0.6).map((r) => [r.x, r.y, r.width, r.height]), PANEL).catch(() => []);
  for (const [x, y, w, h] of rects) for (let j = Math.max(0, Math.floor(y)); j < Math.min(p.height, Math.ceil(y + h)); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(p.width, Math.ceil(x + w)); i++) { const k = (j * p.width + i) * 4; p.data[k] = p.data[k + 1] = p.data[k + 2] = 128; }
  return p;
}
/** A point well inside the light fixture on screen (centre of its pixels, kept inside the viewport). */
export async function imgPoint(page) {
  const p = await grab(page), vp = page.viewportSize();
  let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < p.height; y += 2) for (let x = 0; x < p.width; x += 2) { const i = (y * p.width + x) * 4; if (isImg(p.data[i], p.data[i + 1], p.data[i + 2])) { n++; sx += x; sy += y; } }
  if (!n) throw new Error('light fixture not found on screen');
  return { x: Math.min(vp.width - 30, Math.max(30, Math.round(sx / n))), y: Math.min(vp.height - 30, Math.max(30, Math.round(sy / n))) };
}

// ---------- text reads ----------
export async function toastText(page) {
  return page.evaluate(() => [...document.querySelectorAll('.pc-toast, #cv-toast, [role=status]')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.innerText.trim()).filter(Boolean).join(' | '));
}
export async function waitToast(page, re, timeout = 4000) {
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < timeout) { last = await toastText(page); if (re.test(last)) return last; await page.waitForTimeout(100); }
  return last;
}
/** Visible element whose own text equals `text` (buttons, labels). */
export function byText(page, text, sel = 'button') {
  return page.locator(sel + ':visible').filter({ hasText: text });
}
/** Menu header text (`<name> · w × h` for one picture, `<n> images · merged …` for several). Closes the menu again. */
export async function menuHead(S, touch, at) {
  await M.openImageMenu(S.page, S.ui, touch, at || (await imgPoint(S.page)));
  const m = await M.readMenu(S.page, S.ui);
  await S.page.keyboard.press('Escape').catch(() => {});
  if (touch) { await S.page.waitForTimeout(200); }
  return m ? m.head.trim() : '';
}

// ---------- presets popup (opened by Crop to a size) ----------
export const SEARCH = 'input[placeholder="Search: instagram, passport, 4k…"]';
/** The presets popup: the nearest ancestor of the search box that also holds the size list. */
export async function readPresets(page) {
  return page.evaluate((SEARCH) => {
    const inp = [...document.querySelectorAll(SEARCH)].find((e) => e.getClientRects().length);
    if (!inp) return null;
    // grow until it holds the list (buttons with "w × h") or the empty message
    let b = inp.parentElement;
    for (let i = 0; i < 4 && b; i++) { if (/\d+ × \d+|No size matches/.test(b.innerText) && b.contains(inp)) break; b = b.parentElement; }
    const box = b || inp.parentElement;
    const r = box.getBoundingClientRect();
    const head = [...box.querySelectorAll('b, h2, h3, strong, header *')].map((e) => e.innerText.trim()).find((t) => /^Crop to a size$/.test(t)) || '';
    const items = [...box.querySelectorAll('button')].filter((e) => e.getClientRects().length && /\d+ × \d+/.test(e.innerText))
      .map((e) => { const t = e.innerText.trim().split('\n').map((s) => s.trim()).filter(Boolean); const er = e.getBoundingClientRect(); return { name: t[0], size: t[t.length - 1], x: er.x, y: er.y, w: er.width, h: er.height, on: e.classList.contains('is-on') }; });
    const groups = [...box.querySelectorAll('*')].filter((e) => !e.children.length && e.getClientRects().length && /^(social media|photos & print|web & devices)$/i.test(e.innerText.trim())).map((e) => e.innerText.trim());
    return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, head, items, groups, text: box.innerText, focused: document.activeElement === inp, placeholder: inp.placeholder };
  }, SEARCH);
}
/** Type into the presets search box with the keyboard (focus by real press first). */
export async function searchPresets(page, touch, q) {
  const inp = page.locator(SEARCH + ':visible').first();
  await pressLoc(page, touch, inp);
  await page.keyboard.press('Control+A').catch(() => {});
  await page.keyboard.press('Backspace');
  if (q) await page.keyboard.type(q, { delay: 20 });
  await page.waitForTimeout(250);
}

// ---------- straighten dialog ----------
/** The visible dialog whose title is `title`: { card, backdrop, canvas, footer } rects + styles. */
export async function readDialog(page, title) {
  return page.evaluate((title) => {
    const cards = [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const card = cards.find((e) => { const h = e.querySelector('header b, header, h1, h2, h3, b'); return h && h.innerText.trim().split('\n')[0].trim().replace(/×$/, '').trim() === title; });
    if (!card) return null;
    const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const cs = getComputedStyle(card), back = card.parentElement, bcs = getComputedStyle(back);
    const tEl = card.querySelector('header b, h1, h2, h3, b');
    const close = card.querySelector('[aria-label="Close"]');
    const cv = card.querySelector('canvas');
    const foot = [...card.querySelectorAll('footer span, footer > *')].map((e) => e.innerText.trim()).find((t) => /^Result:/.test(t)) || '';
    return {
      text: card.innerText, rect: R(card), radius: cs.borderTopLeftRadius, overflowY: cs.overflowY,
      title: tEl.innerText.trim(), titleSize: getComputedStyle(tEl).fontSize, titleWeight: getComputedStyle(tEl).fontWeight,
      close: close ? { ...R(close), text: close.innerText.trim() } : null,
      backdrop: { bg: bcs.backgroundColor, position: bcs.position, ...R(back) },
      canvas: cv ? { ...R(cv), cursor: getComputedStyle(cv).cursor } : null,
      footer: foot,
      buttons: [...card.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.innerText.trim() || b.getAttribute('aria-label')),
    };
  }, title);
}
export const parseWH = (s) => { const m = /(\d+) × (\d+)/.exec(s || ''); return m ? [Number(m[1]), Number(m[2])] : null; };

// ---------- pieces on the canvas (light fixture pixels) ----------
// light fixture gradient (233,238,250) → (214,228,250); not pimg's checker #ECE6F2, not white UI, not the pink background.
export const isImg = (r, g, b) => b >= 238 && b - r >= 12 && b - g >= 8 && g >= 215;
const px = (p, x, y) => { const i = (y * p.width + x) * 4; return [p.data[i], p.data[i + 1], p.data[i + 2]]; };
function runsOf(n, test, join = 3, min = 12) {
  const out = []; let cur = null;
  for (let i = 0; i < n; i++) {
    if (!test(i)) continue;
    if (cur && i - cur.e <= join) cur.e = i; else { cur = { s: i, e: i }; out.push(cur); }
  }
  return out.filter((r) => r.e - r.s >= min);
}
/**
 * Where the pieces are: bbox of the light fixture pixels, then scan the bottom row (horizontal line) and the last
 * column (vertical line) — they do not hold the red corner marker. Returns runs + gaps in CSS px, plus for each gap
 * whether its middle has a column/row free of accent (selection frame) and image pixels.
 */
export async function piecesLayout(page) {
  const p = await grab(page);
  // bbox: columns / rows with >= 25 image pixels
  const col = new Array(p.width).fill(0), row = new Array(p.height).fill(0);
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) if (isImg(...px(p, x, y))) { col[x]++; row[y]++; }
  const xs = [], ys = [];
  col.forEach((n, x) => { if (n >= 25) xs.push(x); }); row.forEach((n, y) => { if (n >= 25) ys.push(y); });
  if (!xs.length) return null;
  const bb = { x: xs[0], y: ys[0], w: xs[xs.length - 1] - xs[0], h: ys[ys.length - 1] - ys[0] };
  const scanY = (y) => runsOf(bb.w + 1, (i) => isImg(...px(p, bb.x + i, y))).map((r) => ({ s: bb.x + r.s, e: bb.x + r.e }));
  const scanX = (x) => runsOf(bb.h + 1, (i) => isImg(...px(p, x, bb.y + i))).map((r) => ({ s: bb.y + r.s, e: bb.y + r.e }));
  // several lines near the bottom/right, keep the one with most runs (toasts / docks can cover one line)
  const hy = [0.9, 0.8, 0.95, 0.7].map((f) => Math.round(bb.y + bb.h * f));
  const vx = [0.9, 0.8, 0.95, 0.7].map((f) => Math.round(bb.x + bb.w * f));
  const H = hy.map(scanY).sort((a, b) => b.length - a.length)[0];
  const V = vx.map(scanX).sort((a, b) => b.length - a.length)[0];
  const gapsOf = (runs, horizontal) => runs.slice(1).map((r, i) => {
    const a = runs[i].e + 1, b = r.s - 1, w = b - a + 1;
    // clean middle: a 2-px band in the middle of the gap with < 10 % accent / image pixels along a long stretch
    const m = Math.round((a + b) / 2);
    const band = horizontal ? { x: m - 1, y: bb.y + bb.h * 0.55, w: 2, h: bb.h * 0.4 } : { x: bb.x + bb.w * 0.55, y: m - 1, w: bb.w * 0.4, h: 2 };
    const acc = share(p, isAccent, band), img = share(p, isImg, band);
    return { w, clean: w >= 4 && acc < 0.1 && img < 0.1, acc, img };
  });
  return { bb, cols: H.length, rows: V.length, colRuns: H, rowRuns: V, xGaps: gapsOf(H, true), yGaps: gapsOf(V, false) };
}

// ---------- compare ----------
/** Run the same steps on pimg in a second context and return its screenshot (null in sanity mode or on failure). */
export async function pimgShot(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const { ctx, page } = await newSide(browser, testInfo);
  try { return await steps(page); } catch (e) {
    testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
export async function compare(testInfo, name, ref, draft) { if (ref && draft) await attachCompare(testInfo, name, ref, draft); }

export { M };
