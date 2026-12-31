// Panel + merge helpers: one adapter per site, real-input wrappers, panel geometry and pixel probes.
// Assertions read what the user sees (DOM rects, computed style, screenshot pixels), so the same
// test file runs against pimg with PANEL_SUT=pimg as a sanity check of the assertions.
import { PNG } from 'pngjs';
import { FIX, SITES, gotoRetry } from '../../lib/sites.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { tap, touchStart, touchMove, touchEnd, isTouch } from '../../lib/input.mjs';
import { press, pressEl, center } from './board.mjs';

export { press, pressEl, center };

/**
 * Same steps as lib/sites.mjs openSite (console sink, wipe autosave, reload, decline consent, add fixtures), but it waits
 * for 'load' + a bounded networkidle instead of an unbounded networkidle: on the shared, loaded runner pimg's long-lived
 * beacons kept networkidle from settling and every openSite retry ran into the 45 s navigation timeout.
 */
export async function open(page, site, { images = ['light-1200x800.png', 'dark-800x1200.png'] } = {}) {
  const s = SITES[site];
  const errors = watchConsole(page);
  const url = s.url();
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      await gotoRetry(page, url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.evaluate(async () => {
        try { localStorage.clear(); sessionStorage.clear(); } catch {}
        try { const dbs = (await indexedDB.databases?.()) || []; await Promise.all(dbs.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }))); } catch {}
      });
      await gotoRetry(page, url, { waitUntil: 'load', timeout: 60_000 });
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
      await page.locator(s.fileInput).first().waitFor({ state: 'attached', timeout: 20_000 });
      last = null; break;
    } catch (e) { last = e; await page.waitForTimeout(2000 + i * 3000); }
  }
  if (last) throw last;
  const decline = page.getByRole('button', { name: /^Decline$/ });
  if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
  if (images && images.length) {
    await page.locator(s.fileInput).first().setInputFiles(images.map(FIX));
    await page.waitForTimeout(1800);
  }
  await page.waitForTimeout(300);
  return { errors, site: s };
}

/** Site under test. Default 'draft'; PANEL_SUT=pimg runs the panel/merge files against pimg. */
export const SUT = process.env.PANEL_SUT || 'draft';
export const gate = (errors) => (SUT === 'pimg' ? [] : errors);
export const NARROW = (ti) => ti.project.use.viewport.width <= 720; // pimg phone layout (max-width:720px)

/** Per-site selectors. pimg: .pc-* (index.html L211-L398). Draft (switchbg v34 family): #cv-* / .cv-*. */
export const A = {
  pimg: {
    panel: '.pc-panel',
    head: '.pc-tabs',
    tabs: '.pc-tabs [role=tab]',
    secs: '.pc-panel .pc-sec',
    dock: '.pc-dock',
    run: '.pc-run',
    addStep: '[data-act=badd]',
    addMenu: '.pc-addmenu',
    addItems: '.pc-addmenu button',
    steps: '.pc-bstep',
    recipes: '.pc-rcp',
    dialog: '.pc-res-card, .pc-dlg-in, [role=dialog]',
    canvas: 'canvas.pc-cv',
  },
  draft: {
    panel: '#cv-rightpanel',
    head: '#cv-tabs',
    tabs: '#cv-tabs [role=tab], #cv-tabs button',
    secs: '#cv-rightpanel section',
    dock: '#cv-dock',
    run: '.cv-batchgo',
    addStep: '.cv-batchadd',
    addMenu: '.cv-batchmenu',
    addItems: '.cv-batchmenu button',
    steps: '.cv-batchstep',
    recipes: '.cv-batchrecipe',
    dialog: '[role=dialog], [aria-modal=true], .cv-modal, .cv-dialog',
    canvas: '#cv-canvas',
  },
};
export const S = (site) => A[site] || A.draft;

/** Visible-element filter used inside page.evaluate (never offsetParent: fixed elements have none). */
export const VIS = `(e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'`;

export async function isVisible(page, sel) {
  return page.evaluate(([sel, vis]) => { const f = eval(vis); return [...document.querySelectorAll(sel)].some(f); }, [sel, VIS]);
}
export async function rectOf(page, sel) {
  return page.evaluate(([sel, vis]) => {
    const f = eval(vis); const e = [...document.querySelectorAll(sel)].find(f); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right };
  }, [sel, VIS]);
}

// ---------- setup ----------
const TRIPLE = ['dark-800x1200.png', 'mid-900x900.png'];
export const NINE = Array.from({ length: 9 }, (_, i) => ['dark-800x1200.png', 'mid-900x900.png', 'light-1200x800.png'][i % 3]);

/** Leave pimg's hand mode on mouse devices (pimg starts in hand mode for mouse). */
async function selectMode(page, testInfo) {
  if (isTouch(testInfo)) return;
  await page.mouse.move(6, Math.round(testInfo.project.use.viewport.height / 2));
  await page.keyboard.press('v');
}
/** Tap / click an empty canvas spot (right edge, below the top bar) to clear the selection. */
export async function deselect(page, testInfo) {
  const { width: W } = testInfo.project.use.viewport;
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await press(page, testInfo, W - 6, 140);
  await page.waitForTimeout(250);
}
/** Visible button whose aria-label, title or innerText matches `re` (searched in page order). Returns its centre or null. */
export async function findBtn(page, container, re) {
  return page.evaluate(([container, src, flags, vis]) => {
    const f = eval(vis); const rx = new RegExp(src, flags);
    const els = [...document.querySelectorAll(`${container} button, ${container} label, ${container} [role=button], ${container} [role=tab]`)].filter(f);
    const e = els.find((b) => rx.test((b.getAttribute('aria-label') || '').trim()) || rx.test((b.innerText || '').trim().replace(/\s+/g, ' ')) || rx.test((b.getAttribute('title') || '').trim()));
    if (!e) return null;
    const r = e.getBoundingClientRect();
    // press where the element is really on top (pimg's phone command box overlays the sheet's last rows)
    let hx = r.x + r.width / 2, hy = r.y + r.height / 2;
    const hit = (x, y) => { const t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t)); };
    if (!hit(hx, hy)) {
      outer: for (const fy of [0.5, 0.3, 0.15, 0.7, 0.85]) for (const fx of [0.5, 0.25, 0.75, 0.1, 0.9]) { const x = r.x + r.width * fx, y = r.y + r.height * fy; if (hit(x, y)) { hx = x; hy = y; break outer; } }
    }
    return { x: hx, y: hy, w: r.width, h: r.height, text: (e.innerText || '').trim(), label: e.getAttribute('aria-label') || '', title: e.getAttribute('data-tip') || e.getAttribute('title') || '', on: e.classList.contains('is-on') || e.classList.contains('is-active') || e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' };
  }, [container, re.source, re.flags, VIS]);
}
/** Install window.__reveal(el): scroll only real scroll containers (overflow auto/scroll) and the window, never overflow:hidden boxes. */
export async function installReveal(page) {
  await page.evaluate(() => {
    if (window.__reveal) return;
    window.__reveal = (e) => {
      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
        const c = getComputedStyle(a);
        if (!/(auto|scroll)/.test(c.overflowY) || a.scrollHeight <= a.clientHeight + 1) continue;
        const r = e.getBoundingClientRect(), ar = a.getBoundingClientRect();
        // keep it in the upper part of the scroller: pimg's phone command box (z-index 6) overlays the sheet's bottom ~80 px
        if (r.bottom > ar.top + ar.height * 0.62 || r.top < ar.top + 6) a.scrollTop += (r.top + r.height / 2) - (ar.top + ar.height * 0.4);
      }
      const r = e.getBoundingClientRect();
      if (r.bottom > innerHeight) window.scrollBy({ top: r.bottom - innerHeight + 8, behavior: 'instant' });
      else if (r.top < 0) window.scrollBy({ top: r.top - 8, behavior: 'instant' });
    };
  });
}
export async function pressBtn(page, testInfo, container, re, { scroll = true } = {}) {
  await installReveal(page);
  scroll = true; // always bring it into view (the dock is below the fold at 844x390)
  let c = await findBtn(page, container, re);
  if (!c) throw new Error(`no visible button ${re} in ${container}`);
  if (scroll) {
    // bring it into the panel viewport first (real users scroll the panel)
    await page.evaluate(([container, src, flags]) => {
      const rx = new RegExp(src, flags);
      const e = [...document.querySelectorAll(`${container} button, ${container} label, ${container} [role=button]`)].find((b) => b.getClientRects().length && (rx.test((b.getAttribute('aria-label') || '').trim()) || rx.test((b.innerText || '').trim().replace(/\s+/g, ' ')) || rx.test((b.getAttribute('title') || '').trim())));
      if (!e) return;
      window.__reveal(e);
    }, [container, re.source, re.flags]);
    c = await findBtn(page, container, re);
  }
  await press(page, testInfo, c.x, c.y);
  await page.waitForTimeout(250);
  return c;
}

/**
 * Open `site` with `images`, then put them in merge state the way a user does:
 * clear the selection, Select all (Ctrl+A on desktop, the "Select all" rail/dock button on touch),
 * then pick `layout` in the dock ('Side by side' | 'Stack' | 'Grid' | 'As placed' | null to keep).
 */
export async function setupMerge(page, testInfo, site = SUT, { images = TRIPLE, layout = 'Side by side' } = {}) {
  const o = await open(page, site, { images });
  await selectMode(page, testInfo);
  await deselect(page, testInfo);
  await selectAll(page, testInfo, site);
  if (layout) await pickLayout(page, testInfo, site, layout);
  if (isTouch(testInfo) && NARROW(testInfo)) await closeSheet(page, testInfo, site); // start from a closed sheet on phones
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(400);
  return o;
}
export async function selectAll(page, testInfo, site = SUT) {
  if (!isTouch(testInfo)) {
    await page.mouse.move(Math.round(testInfo.project.use.viewport.width / 2), 300);
    await page.keyboard.press('Control+a');
  } else {
    const inDock = await findBtn(page, S(site).dock, /^Select all( images)?$/i);
    await pressBtn(page, testInfo, inDock ? S(site).dock : 'body', /^Select all( images)?$/i);
  }
  await page.waitForTimeout(700);
}
export async function pickLayout(page, testInfo, site, name) {
  const re = new RegExp('^' + name + '$', 'i');
  await pressBtn(page, testInfo, S(site).dock, re, { scroll: false });
  await page.waitForTimeout(900);
}

/** Single picture selected (Edit tab). */
export async function setupOne(page, testInfo, site = SUT, { images = ['dark-800x1200.png'] } = {}) {
  const o = await open(page, site, { images });
  await selectMode(page, testInfo);
  await deselect(page, testInfo);
  // the picture is centred after fit: press the middle of the canvas
  const { width: W, height: H } = testInfo.project.use.viewport;
  const p = await grab(page);
  const d = blob(p, isDark, { minPerLine: 4 });
  const x = d ? d.cx : W / 2, y = d ? d.cy : H / 2;
  await press(page, testInfo, x, y);
  await page.waitForTimeout(500);
  if (isTouch(testInfo) && NARROW(testInfo)) await closeSheet(page, testInfo, site);
  return o;
}

// ---------- panel / sheet ----------
export async function panelVisible(page, site = SUT) { return isVisible(page, S(site).panel); }
/** Phone: open the bottom sheet with the dock's settings button (Merge settings / Settings / …). */
export async function openSheet(page, testInfo, site = SUT) {
  if (await panelVisible(page, site)) return;
  await pressBtn(page, testInfo, S(site).dock, /^(Merge settings|Settings|Image settings|Size and export settings|Board settings|Text settings)$/i, { scroll: false });
  await page.waitForTimeout(500);
}
export async function closeSheet(page, testInfo, site = SUT) {
  if (!(await panelVisible(page, site))) return;
  const b = await findBtn(page, S(site).dock, /^(Merge settings|Settings|Image settings|Size and export settings)$/i);
  if (b) { await press(page, testInfo, b.x, b.y); await page.waitForTimeout(450); }
}
/** Make sure the panel is showing (desktop: always; phone: open the sheet). */
export async function ensurePanel(page, testInfo, site = SUT) {
  if (NARROW(testInfo)) await openSheet(page, testInfo, site);
  await page.waitForTimeout(200);
  return panelVisible(page, site);
}
export async function switchTab(page, testInfo, site, re) {
  await page.evaluate(([sel]) => { const p = document.querySelector(sel); if (p) { p.scrollTop = 0; p.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }); } }, [S(site).panel]);
  await pressBtn(page, testInfo, S(site).head, re, { scroll: false });
  await page.waitForTimeout(400);
}

/** The scroll container of the panel (the panel itself, or its first scrollable descendant). */
export async function scrollerInfo(page, site = SUT) {
  return page.evaluate(([sel]) => {
    const p = document.querySelector(sel); if (!p) return null;
    const cands = [p, ...p.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return /(auto|scroll)/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 2 && e.getClientRects().length; });
    const s = cands[0] || p; const r = s.getBoundingClientRect(), pr = p.getBoundingClientRect();
    s.setAttribute('data-test-scroller', '1');
    return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, sh: s.scrollHeight, ch: s.clientHeight, st: s.scrollTop, isPanel: s === p, panel: { x: pr.x, y: pr.y, w: pr.width, h: pr.height, b: pr.bottom } };
  }, [S(site).panel]);
}
/** Scroll the panel with the real wheel (desktop) or a one-finger drag inside it (touch). dy>0 = towards the end. */
export async function scrollPanel(page, testInfo, site, dy) {
  const s = await scrollerInfo(page, site);
  if (!s) throw new Error('no panel');
  const x = Math.round(s.x + s.w - 30), y = Math.round(s.y + s.h / 2);
  if (!isTouch(testInfo)) {
    await page.mouse.move(x, y);
    const n = Math.max(1, Math.ceil(Math.abs(dy) / 100));
    for (let i = 0; i < n; i++) { await page.mouse.wheel(0, Math.sign(dy) * Math.min(100, Math.abs(dy) - i * 100 || 100)); await page.waitForTimeout(40); }
  } else {
    // swipe up by dy (in chunks that fit in the scroller)
    let left = Math.abs(dy);
    while (left > 0) {
      const d = Math.min(left, Math.max(60, s.h * 0.6));
      const y0 = dy > 0 ? Math.round(s.y + s.h * 0.8) : Math.round(s.y + s.h * 0.2), y1 = dy > 0 ? y0 - d : y0 + d;
      await touchStart(page, [{ x, y: y0 }]);
      for (let i = 1; i <= 10; i++) { await touchMove(page, [{ x, y: y0 + ((y1 - y0) * i) / 10 }]); await page.waitForTimeout(16); }
      await page.waitForTimeout(80);
      await touchEnd(page);
      left -= d;
      await page.waitForTimeout(120);
    }
  }
  await page.waitForTimeout(450);
  return scrollerInfo(page, site);
}
export async function scrollPanelToEnd(page, testInfo, site) {
  for (let i = 0; i < 12; i++) {
    const s = await scrollPanel(page, testInfo, site, 400);
    if (s.st + s.ch >= s.sh - 2) return s;
  }
  return scrollerInfo(page, site);
}

/** Range slider in the panel whose label text starts with `name` (Gap / Border / Rounded corners / Opacity / Quality). */
export async function rangeInfo(page, site, name) {
  return page.evaluate(([sel, name, vis]) => {
    const f = eval(vis);
    const p = document.querySelector(sel); if (!p) return null;
    const rs = [...p.querySelectorAll('input[type=range]')].filter(f);
    for (const r of rs) {
      let c = r.closest('label, .pc-field, .cv-ctrl, .cv-field') || r.parentElement;
      let t = '';
      for (let k = 0; k < 3 && c; k++) { t = (c.innerText || '').trim(); if (t) break; c = c.parentElement; }
      if (!t.toLowerCase().startsWith(name.toLowerCase())) continue;
      const out = c.querySelector('output');
      const rr = r.getBoundingClientRect();
      const lab = (t.split('\n')[0] + ' ' + (t.split('\n')[1] || '')).trim();
      return { x: rr.x, y: rr.y, w: rr.width, h: rr.height, cx: rr.x + rr.width / 2, cy: rr.y + rr.height / 2, value: +r.value, min: +r.min, max: +r.max, out: out ? out.innerText.trim() : null, label: lab, text: t.replace(/\s+/g, ' ') };
    }
    return null;
  }, [S(site).panel, name, VIS]);
}
/** Bring a range into the panel viewport (scrolls the panel container, like a user would before dragging). */
export async function revealRange(page, site, name) {
  await installReveal(page);
  await page.evaluate(([sel, name]) => {
    const p = document.querySelector(sel); if (!p) return;
    for (const r of p.querySelectorAll('input[type=range]')) {
      const c = r.closest('label, .pc-field, .cv-ctrl, .cv-field') || r.parentElement;
      if ((c.innerText || '').trim().toLowerCase().startsWith(name.toLowerCase()) && r.getClientRects().length) { window.__reveal(r); return; }
    }
  }, [S(site).panel, name]);
  await page.waitForTimeout(200);
  return rangeInfo(page, site, name);
}
/** Thumb x for a value, per the native range geometry (thumb inset by half its width). */
export function thumbX(r, v, thumb = 22) {
  const f = (v - r.min) / (r.max - r.min);
  return r.x + thumb / 2 + f * (r.w - thumb);
}
/**
 * Drag a range thumb from its current value to `to` with real input, in many small moves.
 * `during(i)` (optional) is called at a few intermediate steps while the pointer is still down.
 */
export async function dragRange(page, testInfo, site, name, to, { steps = 16, during } = {}) {
  const r = await revealRange(page, site, name);
  if (!r) throw new Error('no range ' + name);
  const x0 = thumbX(r, r.value), x1 = thumbX(r, to), y = r.cy;
  const seen = [];
  if (isTouch(testInfo)) {
    await touchStart(page, [{ x: x0, y }]);
    for (let i = 1; i <= steps; i++) {
      await touchMove(page, [{ x: x0 + ((x1 - x0) * i) / steps, y }]); await page.waitForTimeout(24);
      if (during && (i === Math.round(steps / 3) || i === Math.round((2 * steps) / 3))) seen.push(await during(i));
    }
    await touchEnd(page);
  } else {
    await page.mouse.move(x0, y); await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x0 + ((x1 - x0) * i) / steps, y); await page.waitForTimeout(24);
      if (during && (i === Math.round(steps / 3) || i === Math.round((2 * steps) / 3))) seen.push(await during(i));
    }
    await page.mouse.up();
  }
  await page.waitForTimeout(500);
  return { before: r, after: await rangeInfo(page, site, name), seen };
}

/** "W × H px" numbers of the Export output line in the panel (pimg `[data-k=outsize]` "Output: W × H px"). */
export async function outputSize(page, site = SUT) {
  return page.evaluate(([sel]) => {
    const p = document.querySelector(sel); if (!p) return null;
    const els = [...p.querySelectorAll('p, span, div, output')].filter((e) => e.getClientRects().length && e.children.length <= 2);
    for (const e of els) { const m = (e.innerText || '').match(/Output:?\s*(\d+)\s*×\s*(\d+)\s*px/); if (m) return { w: +m[1], h: +m[2], text: e.innerText.trim() }; }
    return null;
  }, [S(site).panel]);
}

/** Visible text lines of the panel (innerText). */
export async function panelText(page, site = SUT) {
  return page.evaluate(([sel]) => { const p = document.querySelector(sel); return p ? p.innerText : ''; }, [S(site).panel]);
}

// ---------- pixels ----------
/** CSS-px screenshot with the panel / dock / top bars painted neutral grey, so canvas probes only see the canvas. */
export async function grab(page, { mask = true } = {}) {
  const p = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  if (!mask) return p;
  // every visible UI element over the canvas (bars, panel, badges, tooltips, toasts, text) — not the canvases themselves
  const rects = await page.evaluate(() => {
    const A = innerWidth * innerHeight;
    const out = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.tagName === 'CANVAS' || e.querySelector('canvas')) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight || r.width * r.height > A * 0.6) continue;
      const c = getComputedStyle(e);
      if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) continue;
      const m = c.backgroundColor.match(/[\d.]+/g) || [];
      const bg = (m.length === 4 ? +m[3] : m.length === 3 ? 1 : 0) > 0.05 || c.backgroundImage !== 'none';
      const txt = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (bg || txt || e.tagName === 'svg' || e.tagName === 'IMG' || e.tagName === 'BUTTON' || e.tagName === 'INPUT') out.push([r.x, r.y, r.width, r.height]);
    }
    return out;
  }).catch(() => []);
  for (const [x, y, w, h] of rects) for (let j = Math.max(0, Math.floor(y)); j < Math.min(p.height, Math.ceil(y + h)); j++) for (let i = Math.max(0, Math.floor(x)); i < Math.min(p.width, Math.ceil(x + w)); i++) { const k = (j * p.width + i) * 4; p.data[k] = 128; p.data[k + 1] = 128; p.data[k + 2] = 128; }
  return p;
}
export const shot = (page) => page.screenshot({ scale: 'css' });

const px = (p, x, y) => { const i = (y * p.width + x) * 4; return [p.data[i], p.data[i + 1], p.data[i + 2]]; };
export function pixel(p, x, y) { return px(p, Math.max(0, Math.min(p.width - 1, Math.round(x))), Math.max(0, Math.min(p.height - 1, Math.round(y)))); }
export function share(p, pred, r) {
  let hit = 0, n = 0;
  for (let y = Math.max(0, Math.round(r.y)); y < Math.min(p.height, Math.round(r.y + r.h)); y++)
    for (let x = Math.max(0, Math.round(r.x)); x < Math.min(p.width, Math.round(r.x + r.w)); x++) { n++; if (pred(...px(p, x, y))) hit++; }
  return n ? hit / n : 0;
}
export function blob(p, pred, { minPerLine = 12, region } = {}) {
  const x0 = region ? Math.max(0, Math.round(region.x)) : 0, y0 = region ? Math.max(0, Math.round(region.y)) : 0;
  const x1 = region ? Math.min(p.width, Math.round(region.x + region.w)) : p.width, y1 = region ? Math.min(p.height, Math.round(region.y + region.h)) : p.height;
  const col = new Array(p.width).fill(0), row = new Array(p.height).fill(0);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (pred(...px(p, x, y))) { col[x]++; row[y]++; }
  const xs = [], ys = [];
  col.forEach((n, x) => { if (n >= minPerLine) xs.push(x); });
  row.forEach((n, y) => { if (n >= minPerLine) ys.push(y); });
  if (!xs.length || !ys.length) return null;
  return { x: xs[0], y: ys[0], w: xs[xs.length - 1] - xs[0] + 1, h: ys[ys.length - 1] - ys[0] + 1, cx: (xs[0] + xs[xs.length - 1]) / 2, cy: (ys[0] + ys[ys.length - 1]) / 2, r: xs[xs.length - 1], b: ys[ys.length - 1] };
}
/** Column runs of a predicate: separate horizontal segments [{s,e}] where a column holds ≥ minPerCol hits. */
export function colRuns(p, pred, region, minPerCol = 10) {
  const out = []; let cur = null;
  for (let x = Math.max(0, Math.round(region.x)); x < Math.min(p.width, Math.round(region.x + region.w)); x++) {
    let n = 0; for (let y = Math.max(0, Math.round(region.y)); y < Math.min(p.height, Math.round(region.y + region.h)); y++) if (pred(...px(p, x, y))) n++;
    if (n >= minPerCol) { if (cur && x - cur.e <= 2) cur.e = x; else { cur = { s: x, e: x }; out.push(cur); } }
  }
  return out;
}

export const isPink = (r, g, b) => r > 200 && r - g > 70 && b > g + 15;
export const isBlue = (r, g, b) => b > 200 && b - r > 70 && b - g > 40 && r < 170;
export const isAccent = (r, g, b) => isPink(r, g, b) || isBlue(r, g, b);
export const isDark = (r, g, b) => r < 50 && g < 50 && b < 60;                         // dark fixture (24,26,34)
export const isMid = (r, g, b) => r >= 105 && r <= 225 && g >= 122 && g <= 160 && b >= 150 && b <= 232 && b - g >= 14 && Math.max(r, g, b) - Math.min(r, g, b) >= 28; // mid fixture tiles (blue / pink / purple / slate)
export const isWhite = (r, g, b) => r > 250 && g > 250 && b > 250;
export const isNearWhite = (r, g, b) => r > 244 && g > 244 && b > 244;
export const isCheckerTone = (r, g, b) => r >= 205 && r <= 244 && g >= 200 && g <= 240 && b >= 215 && b <= 250 && b >= r - 4; // #ECE6F2-like second checker tone (or a cool grey)
export const isGreyish = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 18;

/** Group geometry of a 2-picture merge of the dark + mid fixtures: the two picture rects in screen px, sorted by x. */
export function pictures(p) {
  const d = blob(p, isDark, { minPerLine: 14 }), m = blob(p, isMid, { minPerLine: 14 });
  return { dark: d, mid: m, list: [d, m].filter(Boolean).sort((a, b) => a.x - b.x) };
}

/** Pointer drag with the project's input; `during` runs while still pressed at the end point. */
export async function dragPointer(page, testInfo, x0, y0, x1, y1, { steps = 14, during, hold = 0 } = {}) {
  let r;
  if (isTouch(testInfo)) {
    await touchStart(page, [{ x: x0, y: y0 }]);
    if (hold) await page.waitForTimeout(hold);
    for (let i = 1; i <= steps; i++) { await touchMove(page, [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }]); await page.waitForTimeout(16); }
    await page.waitForTimeout(80);
    if (during) r = await during();
    await touchEnd(page);
  } else {
    await page.mouse.move(x0, y0); await page.mouse.down();
    if (hold) await page.waitForTimeout(hold);
    await page.mouse.move(x1, y1, { steps });
    await page.waitForTimeout(80);
    if (during) r = await during();
    await page.mouse.up();
  }
  await page.waitForTimeout(300);
  return r;
}

/** Second browser context with the project's device settings, for compare cases. Returns the screenshot from `steps` or null. */
export async function pimgShot(browser, testInfo, steps) {
  if (SUT === 'pimg') return null;
  const ctx = await browser.newContext({ ...testInfo.project.use });
  try { const page = await ctx.newPage(); return await steps(page); } catch (e) {
    testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
    return null;
  } finally { await ctx.close(); }
}
export { FIX, tap };
