// Dock-region helpers (tests/dock.spec.mjs, scripts/capture-dock.mjs).
// One adapter per site so the same user steps and the same readers run on pimg and on the draft.
// DOCK_SUT=pimg points the "system under test" side at pimg: every assertion must then pass (sanity check).
import { PNG } from 'pngjs';
import { SITES, FIX, gotoRetry } from '../../lib/sites.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { tap, isTouch } from '../../lib/input.mjs';

export const SUT = process.env.DOCK_SUT || 'draft';
export { isTouch };

export const UI = {
  pimg: {
    root: '.pc',
    dock: '.pc-dock',
    grp: (s) => `.pc-dock .pc-grp[data-for="${s}"]`,
    rail: '.pc-rail',
    top: '.pc-top',
    tip: '.pc-tip',
    help: '.pc-help',
    helpBtn: '.pc-top [data-act="help"]',
    railAI: '.pc-rail [data-act="ai-any"]',
    dockAI: '.pc-grp[data-for="one"] [data-act="ai"]',
    railSelectAll: '.pc-rail [data-act="select-all"]',
    railText: '.pc-rail [data-act="text"]',
    railBoard: '.pc-rail [data-act="board-new"]',
    railAdd: '.pc-rail label.pc-b',
    cropBtn: '.pc-grp[data-for="one"] [data-act="crop"]',
    oneSettings: '.pc-grp[data-for="one"] [data-act="panel"]',
    panel: '.pc-panel',
    panelSheetOpen: () => document.querySelector('.pc')?.classList.contains('is-sheet') && !!document.querySelector('.pc-panel')?.getClientRects().length,
    fmt: (v) => `.pc-panel .pc-seg[data-k="fmt"] button[data-v="${{ png: 'png', jpg: 'jpeg', webp: 'webp', pdf: 'pdf' }[v]}"]`,
    download: (s) => `.pc-grp[data-for="${s}"] [data-act="download"]`,
    copy: (s) => `.pc-grp[data-for="${s}"] [data-act="copy"]`,
    zoomVal: '.pc-top .pc-zoom',
    fileInput: 'input[type=file]',
    state: () => {
      const r = document.querySelector('.pc'); if (!r) return null;
      const s = r.getAttribute('data-sel');
      return r.getAttribute('data-empty') === '1' && s === 'none' ? 'empty' : s;
    },
  },
  draft: {
    root: '#cv-root, .cv-root, body',
    dock: '#cv-dock',
    grp: (s) => (s === 'crop' ? '.cv-cropbar' : `#cv-dock .cv-grp[data-for="${s}"]`),
    rail: '#cv-leftbar',
    top: '.cv-zoom, #cv-zoom',
    tip: '.cv-tip',
    help: '#cv-keysmodal, .cv-keysmodal',
    helpBtn: '#cv-shortcutbtn',
    railAI: '#cv-airail',
    dockAI: '#cv-sel-ai',
    railSelectAll: '#cv-selallbtn',
    railText: '#cv-addtext',
    railBoard: '#cv-board-new',
    railAdd: '#cv-add',
    cropBtn: '#cv-dock .cv-grp[data-for="one"] [data-sel="cropbtn"]',
    oneSettings: '#cv-dock .cv-grp[data-for="one"] [data-sel="panel"]',
    panel: '#cv-rightpanel',
    panelSheetOpen: () => { const p = document.querySelector('#cv-rightpanel'); if (!p) return false; const cs = getComputedStyle(p); return !!p.getClientRects().length && cs.visibility !== 'hidden' && cs.display !== 'none' && p.getBoundingClientRect().height > 40; },
    fmt: (v) => `#cv-format-chips button[data-fmt="${{ png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf' }[v]}"]`,
    download: (s) => ({ one: '#cv-dock .cv-grp[data-for="one"] [data-sel="download"]', multi: '#cv-dock-download', text: '#cv-dock .cv-grp[data-for="text"] [data-sel="download"]', board: '#cv-dock [data-act="board-download"]' }[s]),
    copy: (s) => ({ one: '#cv-dock .cv-grp[data-for="one"] [data-sel="copy"]', multi: '#cv-dock .cv-grp[data-for="multi"] [data-sel="copy"]', text: '#cv-dock .cv-grp[data-for="text"] [data-sel="copy"]', board: '#cv-dock [data-act="board-copy"]' }[s]),
    zoomVal: '#cv-zoomval',
    fileInput: '#cv-file',
    state: () => {
      const d = document.querySelector('#cv-dock'); if (!d) return null;
      if (document.querySelector('.cv-cropping')) return 'crop';
      if (document.querySelector('#cv-stage.is-empty')) return d.getAttribute('data-sel') === 'board' ? 'board' : 'empty';
      return d.hidden ? 'empty' : d.getAttribute('data-sel');
    },
  },
};

// ---------------------------------------------------------------------------------------------------------
// what pimg shows (from https://pimg.app/ index.html + t-combine-images.d337251b24f9.css). `k` = the user-visible key of
// the control: its tooltip (data-tip, which pimg copies from title at init, L1682) or, for pills without a tooltip, its
// visible text. hideS = class pc-hide-s (hidden ≤720 px), showS = pc-show-s (only ≤720 px), h440 = hidden ≤440 px.
export const PIMG_DOCK = {
  none: [
    { k: 'Tip: Shift-click or drag a box to pick several images, then merge them.', hint: true, hideS: true },
    { k: 'Select all', pill: true },
  ],
  one: [
    { k: 'Nano Banana 3 AI: cut out, split into layers, edit with words, upscale', text: 'AI', ai: true },
    { k: 'Add images', showS: true },
    { k: 'Crop (C or double-click)', text: 'Crop', textHideS: true },
    { k: 'Trim transparent edges', h440: true },
    { k: 'Rotate left', hideS: true },
    { k: 'Rotate right', h440: true },
    { k: 'Flip horizontally', hideS: true },
    { k: 'Flip vertically', hideS: true },
    { k: 'Duplicate (Ctrl+D)', hideS: true },
    { k: 'Delete (Del)' },
    '-',
    { k: 'Copy image to clipboard (Ctrl+C)' },
    { k: 'Download', pill: true, go: true },
    { k: 'Size and export settings', showS: true },
  ],
  multi: [
    { k: 'Add images', text: 'Add', showS: true },
    { k: 'Side by side', text: 'Side by side' },
    { k: 'Stack vertically', text: 'Stack' },
    { k: 'Grid', text: 'Grid' },
    { k: 'Keep as placed', text: 'As placed', hideS: true },
    { k: 'Unmerge: spread the pictures apart', text: 'Unmerge', hideS: true },
    { k: 'Batch: resize, crop, compress or convert every selected picture', text: 'Batch' },
    '-',
    { k: 'Copy merged image (Ctrl+C)', hideS: true },
    { k: 'Merge & download', pill: true, go: true },
    { k: 'Merge settings', showS: true },
  ],
  board: [
    { k: 'Add pictures to the board' },
    { k: 'Duplicate board (Ctrl+D)' },
    { k: 'Delete board (Del)' },
    '-',
    { k: 'Copy board (Ctrl+C)' },
    { k: 'Download board', pill: true, go: true },
    { k: 'Board settings', showS: true },
  ],
  text: [
    { k: 'Edit text', pill: true },
    { k: 'Duplicate (Ctrl+D)' },
    { k: 'Bring to front', hideS: true },
    { k: 'Delete (Del)' },
    '-',
    { k: 'Copy image to clipboard (Ctrl+C)' },
    { k: 'Download', pill: true, go: true },
    { k: 'Text settings', showS: true },
  ],
};
export const PIMG_TOP = [
  { k: 'Undo (Ctrl+Z)' }, { k: 'Redo (Ctrl+Shift+Z)' }, '-',
  { k: 'Zoom out', hideS: true }, { k: 'Zoom to 100%', text: '100%' }, { k: 'Zoom in', hideS: true },
  { k: 'Fit all images (Shift+1)' }, { k: 'Select several: tap pictures one by one' }, { k: 'Shortcuts', hideS: true },
];
export const PIMG_RAIL = [
  { k: 'Select and move (V)', hideS: true }, { k: 'Pan the canvas (H, or hold Space)', hideS: true }, '-',
  { k: 'Add images' }, { k: 'Paste image from clipboard (Ctrl+V)' }, { k: 'Add sample pictures' },
  { k: 'Nano Banana 3 AI: cut out, split into layers, edit with words, upscale', text: 'AI', ai: true },
  { k: 'New board: a blank page of any size' }, { k: 'Add text (T)' }, '-',
  { k: 'Select all images (Ctrl+A)' }, { k: 'Trash: restore deleted images' },
];

/** The list pimg shows at viewport width W (hideS/showS/h440 applied; ≤720 hides the first rail separator, L330). */
export function expected(list, W, { rail = false } = {}) {
  const small = W <= 720;
  let seenSep = false;
  return list.filter((c) => {
    if (c === '-') { if (rail && small && !seenSep) { seenSep = true; return false; } seenSep = true; return true; }
    if (c.hideS && small) return false;
    if (c.showS && !small) return false;
    if (c.h440 && W <= 440) return false;
    return true;
  }).map((c) => (c === '-' ? '-' : c.go && small ? 'Save' : c.k)); // ≤720 the green pill shows only "Save" (CSS rules 500-501)
}

// ---------------------------------------------------------------------------------------------------------
// opening + real input

/**
 * lib/sites.mjs openSite, minus its first navigation: openSite loads the page once only to wipe autosave and then loads
 * it again with networkidle. Every Playwright test already runs in a brand-new browser context (empty localStorage and
 * IndexedDB), so here one load is enough; on the shared link each navigation costs 10-20 s. Same console sink, same
 * consent-banner handling, same fixture upload through the page's own file input.
 */
export async function openFresh(page, site, { images = [] } = {}) {
  const s = SITES[site];
  const errors = watchConsole(page);
  await gotoRetry(page, s.url(), { waitUntil: 'load' });
  await page.waitForSelector(s.canvas, { state: 'attached', timeout: 30_000 });
  // the editor is wired once its script has run: pimg sets .pc[data-empty] in sync(), the draft creates the fabric
  // canvas (.canvas-container) and marks the empty stage. Uploading before that silently drops the files.
  await page.waitForFunction((site) => (site === 'pimg'
    ? !!document.querySelector('.pc[data-empty]') && !!document.querySelector('.pc-tip')
    : !!window.fabric && !!document.querySelector('.canvas-container') && !!document.querySelector('#cv-stage')), site, { timeout: 60_000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  const leftovers = await page.evaluate(() => { try { return localStorage.length; } catch { return 0; } });
  if (leftovers) await page.evaluate(() => { try { localStorage.clear(); } catch {} });
  const decline = page.getByRole('button', { name: /^Decline$/ });
  if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
  if (images && images.length) {
    await page.locator(s.fileInput).first().setInputFiles(images.map(FIX));
    await page.waitForTimeout(1800);
  }
  await page.waitForTimeout(300);
  return { errors, site: s };
}

/** openSite with retries (pimg / switchbg drop connections under parallel load). Returns { errors, ui, site }. */
export async function open(page, site, images = []) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const { errors } = await openFresh(page, site, { images });
      for (let j = errors.length - 1; j >= 0; j--) if (/requestfailed: net::ERR_ABORTED/.test(errors[j])) errors.splice(j, 1);
      return { errors: site === 'draft' ? errors : [], ui: UI[site], site };
    } catch (e) { last = e; await page.waitForTimeout(3000 + i * 4000); }
  }
  throw last;
}

/** Second page for the reference side, same project options. */
export async function sidePage(browser, testInfo, extra = {}) {
  const ctx = await browser.newContext({ ...testInfo.project.use, ...extra });
  return { ctx, page: await ctx.newPage() };
}

export async function press(page, testInfo, x, y) {
  if (isTouch(testInfo)) await tap(page, x, y);
  else { await page.mouse.click(x, y); await page.waitForTimeout(150); }
}

/** Visible box of the first visible match, or null. */
export async function vbox(page, sel) {
  return page.evaluate((sel) => {
    const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  }, sel);
}
export async function pressSel(page, testInfo, sel) {
  const b = await vbox(page, sel);
  if (!b) throw new Error('control not visible: ' + sel);
  await press(page, testInfo, b.cx, b.cy);
  return b;
}

export const stateOf = (page, ui) => page.evaluate(ui.state);

/** Where the light fixture is on screen (its red 10 % corner marker), or null. */
export async function findLight(page) {
  const vp = page.viewportSize();
  const p = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const i = (y * p.width + x) * 4;
    if (Math.abs(p.data[i] - 230) < 14 && Math.abs(p.data[i + 1] - 60) < 16 && Math.abs(p.data[i + 2] - 60) < 16) {
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const sx = vp.width / p.width;
  const m = { x: x0 * sx, y: y0 * sx, w: (x1 - x0 + 1) * sx, h: (y1 - y0 + 1) * sx };
  return { marker: m, inside: { x: Math.min(m.x + m.w * 2.5, vp.width - 30), y: Math.min(m.y + m.h * 1.5, vp.height - 30) } };
}

/** A point on the empty canvas (no picture, no toolbar) by probing the top element and the screenshot. */
async function emptyPoints(page) {
  const { width: W, height: H } = page.viewportSize();
  return [[W - 10, Math.round(H * 0.45)], [Math.round(W * 0.5), Math.round(H * 0.62)], [W - 10, 140], [10, Math.round(H * 0.3)], [Math.round(W * 0.85), Math.round(H * 0.7)]];
}

/** Press the empty canvas until nothing is selected (pimg selects freshly added pictures; the draft does not). */
export async function deselect(page, testInfo, site) {
  const ui = UI[site];
  for (const [x, y] of await emptyPoints(page)) { if ((await stateOf(page, ui)) === 'none') return true; await press(page, testInfo, x, y); await page.waitForTimeout(250); }
  return (await stateOf(page, ui)) === 'none';
}

/**
 * Bring a freshly opened page into a dock state with real input:
 *   empty: nothing on the canvas · none: pictures, nothing selected · one / multi / board / text / crop.
 * pimg starts in hand mode for mouse users on an empty canvas (its first picture switches back to select); press V
 * so a click selects, as a desktop user would.
 */
export async function goState(page, testInfo, site, state) {
  const ui = UI[site];
  const images = state === 'none' ? ['light-1200x800.png', 'dark-800x1200.png'] : state === 'multi' ? ['light-1200x800.png', 'dark-800x1200.png'] : state === 'one' || state === 'crop' ? ['light-1200x800.png'] : [];
  const o = await open(page, site, images);
  if (!isTouch(testInfo)) { await page.mouse.move(5, 300); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  const st = () => stateOf(page, ui);
  if (state === 'none') await deselect(page, testInfo, site); else if (state === 'one' || state === 'crop') {
    for (let i = 0; i < 4 && (await st()) !== 'one'; i++) { const f = await findLight(page); if (f) await press(page, testInfo, f.inside.x, f.inside.y); await page.waitForTimeout(f ? 400 : 1200); }
    if (state === 'crop') { await revealDock(page, ui); await page.waitForTimeout(200); await pressSel(page, testInfo, ui.cropBtn); await page.waitForTimeout(900); }
  } else {
    // multi / board / text: press the rail button; under a heavy shared load the first press can land before the app
    // has wired its handlers, so press again (up to 3 times) until the state shows
    const btn = { multi: ui.railSelectAll, board: ui.railBoard, text: ui.railText }[state];
    for (let i = 0; i < 3 && (await st()) !== state; i++) {
      if (state === 'multi' && !(await vbox(page, btn))) await deselect(page, testInfo, site);
      await pressSel(page, testInfo, btn);
      for (let j = 0; j < 10 && (await st()) !== state; j++) await page.waitForTimeout(300);
    }
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2600); // toasts fade, tooltips settle
  return { ...o, state: await st() };
}

// ---------------------------------------------------------------------------------------------------------
// readers

/**
 * Visible controls of a toolbar container, in DOM order: separators as '-', every other control as
 * { k (tooltip or visible text), tip, text, label, svg, w, h, x, y, fontSize, fontWeight, color, bg, cls }.
 * `strip` drops a badge text such as "New" (Q3 badge is specced elsewhere).
 */
export async function readBar(page, sel) {
  return page.evaluate((sel) => {
    const root = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && getComputedStyle(x).display !== 'none');
    if (!root) return null;
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
    const isSep = (e) => /(^|\s)(pc-sep|cv-docksep|cv-tool-sep|cv-zsep|cv-sep|cv-cropsep)(\s|$)/.test(e.className || '') || (e.tagName === 'SPAN' && !e.children.length && !e.textContent.trim() && e.getBoundingClientRect().width <= 3);
    const ctl = (e) => /^(BUTTON|LABEL)$/.test(e.tagName) || /(^|\s)(pc-hint|cv-hint)(\s|$)/.test(e.className || '');
    const out = [];
    const walk = (e) => {
      for (const c of e.children) {
        if (!vis(c)) continue;
        if (isSep(c)) { out.push('-'); continue; }
        if (ctl(c)) {
          const cs = getComputedStyle(c), r = c.getBoundingClientRect(), svg = c.querySelector('svg');
          const tip = c.getAttribute('data-tip') || c.getAttribute('title') || '';
          const text = (c.innerText || '').split('\n').map((s) => s.trim()).filter((s) => s && !/^(New|NEW|new)$/.test(s)).join(' ');
          const lbl = [...c.querySelectorAll('span, b, em')].find((s) => vis(s) && s.textContent.trim() && !/badge|new/i.test(s.className));
          const lcs = lbl ? getComputedStyle(lbl) : cs;
          out.push({
            // key: the tooltip, except for a labelled pill whose tooltip only repeats its label (or shows "Save" on phones)
            k: text && (!tip || tip === text || text === 'Save') ? text : tip || text, tip, text, label: c.getAttribute('aria-label') || '',
            svg: svg && vis(svg) ? Math.round(svg.getBoundingClientRect().width) : 0,
            x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
            fontSize: lcs.fontSize, fontWeight: lcs.fontWeight, color: cs.color,
            bg: cs.backgroundImage !== 'none' ? cs.backgroundImage : cs.backgroundColor,
            shadow: cs.boxShadow, borderTop: cs.borderTopWidth + ' ' + cs.borderTopColor, cursor: cs.cursor,
            cls: c.className || '',
          });
          continue;
        }
        walk(c); // wrappers such as .pc-ratios
      }
    };
    walk(root);
    const rr = root.getBoundingClientRect(), rcs = getComputedStyle(root);
    return { rect: { x: rr.x, y: rr.y, w: rr.width, h: rr.height, bottom: rr.bottom, right: rr.right }, padding: rcs.padding, gap: rcs.gap, radius: rcs.borderTopLeftRadius, bg: rcs.backgroundColor, items: out };
  }, sel);
}
export const keys = (bar) => (bar ? bar.items.map((c) => (c === '-' ? '-' : c.k)) : []);

/** Drop the draft's D2 one-click cutout button (deviations.md D2) before comparing with pimg. */
export const dropD2 = (list) => list.filter((k) => !/^Remove background/.test(typeof k === 'string' ? k : k.k));

/** Hover (mouse) a control and read the styled tooltip that appears: { text, keys, rect, bg, fontSize, fontWeight, side }. */
export async function hoverTip(page, ui, sel, waitMs = 600) {
  const b = await vbox(page, sel);
  if (!b) throw new Error('control not visible: ' + sel);
  await page.mouse.move(b.cx - 30, b.cy - 120);
  await page.mouse.move(b.cx, b.cy, { steps: 4 });
  await page.waitForTimeout(waitMs);
  const t = await page.evaluate((tsel) => {
    const t = [...document.querySelectorAll(tsel)].find((x) => !x.hidden && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && getComputedStyle(x).opacity !== '0');
    if (!t) return null;
    const r = t.getBoundingClientRect(), cs = getComputedStyle(t), kbd = t.querySelector('kbd');
    return { text: (t.innerText || '').replace(/\s+/g, ' ').trim(), main: (t.firstElementChild && t.firstElementChild.tagName !== 'KBD' ? t.firstElementChild.innerText : t.innerText).trim(), keys: kbd ? kbd.innerText.trim() : '', rect: { x: r.x, y: r.y, w: r.width, h: r.height }, bg: cs.backgroundColor, color: cs.color, fontSize: cs.fontSize, fontWeight: cs.fontWeight, radius: cs.borderTopLeftRadius };
  }, ui.tip);
  return { tip: t, btn: b };
}

/** Clip rectangle around the dock strip (or any bar) with a margin, clamped to the viewport. */
export function clipOf(rect, vp, m = 10) {
  const x = Math.max(0, Math.floor(rect.x - m)), y = Math.max(0, Math.floor(rect.y - m));
  return { x, y, width: Math.min(vp.width - x, Math.ceil(rect.w + 2 * m)), height: Math.min(vp.height - y, Math.ceil(rect.h + 2 * m)) };
}

/** Screenshot of the bottom strip of the viewport (dock + phone rail), CSS px. */
export async function dockShot(page, h = 130) {
  const vp = page.viewportSize();
  return page.screenshot({ clip: { x: 0, y: vp.height - h, width: vp.width, height: h }, scale: 'css' });
}

/** File magic → format name. */
export function magic(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  if (buf.slice(0, 5).toString() === '%PDF-') return 'pdf';
  return 'unknown';
}

/** PNG/JPEG pixel size from the header (no decode). */
export function imageSize(buf) {
  const m = magic(buf);
  if (m === 'png') return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (m === 'jpeg') {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const mk = buf[i + 1];
      if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

export { FIX };

/**
 * Scroll the page so the dock is on screen. pimg's editor is at least 520 px tall, so at 844×390 its dock sits below the
 * fold (y ≈ 444) and a landscape-phone user scrolls the page to reach it. Returns the scroll offset used.
 */
export async function revealDock(page, ui) {
  return page.evaluate((sel) => {
    const d = document.querySelector(sel); if (!d) return 0;
    const r = d.getBoundingClientRect();
    if (r.height && r.bottom > innerHeight) window.scrollBy(0, r.bottom - innerHeight + 12);
    return scrollY;
  }, ui.dock);
}
