// Helpers for tests/menu.spec.mjs and scripts/capture-menu.mjs.
// One adapter per site so the same assertions run on pimg (sanity) and on the draft.
// Set MENU_SUT=pimg to point the "system under test" side at pimg and check that every
// assertion passes against the original's behaviour.
import { PNG } from 'pngjs';
import { openSite } from '../../lib/sites.mjs';
import { tap, longPress } from '../../lib/input.mjs';

export const SUT = process.env.MENU_SUT || 'draft';

export const UI = {
  pimg: {
    menu: '.pc-menu',
    head: '.pc-m-head',
    // top-level rows (direct rows of the list, plus the parent row of each submenu wrapper)
    topRows: '.pc-m-list > button.pc-m-i, .pc-m-list > .pc-m-has > button.pc-m-i',
    sep: '.pc-m-list > .pc-m-sep',
    label: '.pc-m-t',
    key: '.pc-m-k',
    icon: '.pc-m-ic svg',
    // submenu rows that are currently shown (flyout or inline)
    subRows: '.pc-m-has.is-open > .pc-m-sub button',
    subBox: '.pc-m-has.is-open > .pc-m-sub',
    rail: '.pc-rail', dock: '.pc-dock', panel: '.pc-panel', top: '.pc-top',
  },
  draft: {
    menu: '.cv-menu:not(.cv-sub)',
    head: '.cv-menu-head',
    topRows: '.cv-menu-list > button.cv-menu-i',
    sep: '.cv-menu-list > .cv-menu-hr',
    label: '.cv-menu-t',
    key: '.cv-menu-k',
    icon: 'svg',
    subRows: '.cv-menu-inline button, .cv-menu.cv-sub:not([hidden]) button',
    subBox: '.cv-menu-inline, .cv-menu.cv-sub:not([hidden])',
    rail: '#cv-leftbar', dock: '#cv-dock', panel: '#cv-rightpanel', top: '.cv-zoom',
  },
};

/** pimg single-image menu (L1536-1563) for the 1200×800 fixture, Windows/Linux modifier. */
export const PIMG_IMAGE_MENU = [
  { t: 'Copy image', k: 'Ctrl+C' },
  { t: 'Download as PNG' },
  '-',
  { t: 'Nano Banana 3 AI', sub: true },
  { t: 'Select several' },
  { t: 'Crop', k: 'C' },
  { t: 'Crop to a size (Instagram, passport…)' },
  { t: 'Passport photo sheet (4 × 6, A4)…' },
  { t: 'Trim transparent edges' },
  { t: 'Straighten (fix perspective)…' },
  { t: 'Rotate left' },
  { t: 'Rotate right' },
  { t: 'Flip', sub: true },
  { t: 'Split into pieces', sub: true },
  '-',
  { t: 'Duplicate', k: 'Ctrl+D' },
  { t: 'Bring to front' },
  { t: 'Send to back' },
  '-',
  { t: 'Delete', k: 'Del', danger: true },
];
export const PIMG_NANO_SUB = ['Cut out', 'Split into layers', 'Edit with words…', 'Upscale to 4K']; // L3223-3233
export const PIMG_FLIP_SUB = ['Flip horizontally', 'Flip vertically']; // L1557
export const PIMG_SPLIT_SUB = ['2 side by side', '2 stacked', '3 side by side', '3 stacked', '2 × 2 grid', '3 × 3 grid']; // L1558-1561
export const PIMG_CANVAS_MENU = ['Paste image', 'Add images…', 'Add sample pictures', 'New board', 'New carousel board (3 slides)', 'Add text', 'Select all', 'Fit all images', 'Zoom to 100%', 'Remove all images']; // L1592-1605
// Items that start AI work or open paid/remote flows. Tests never click these.
export const NEVER_CLICK = /cut out|split into layers|edit with words|upscale|remove background|nano banana/i;

export const IMAGE_ONE = ['light-1200x800.png'];

/** Open a site with one light fixture image. Returns { page, errors, ui, site }. */
export async function openOne(page, site, images = IMAGE_ONE) {
  const { errors } = await openSite(page, site, { images });
  // when MENU_SUT=pimg the "draft" side is pimg, whose own third-party noise is not the draft's problem
  return { page, errors: site === 'draft' ? errors : [], ui: UI[site], site };
}

/** Second page for the reference side, same project options. */
export async function newSidePage(browser, testInfo) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  return { ctx, page: await ctx.newPage() };
}

/**
 * Where the light fixture is on screen: find its red 10 % corner marker (230,60,60) in a
 * viewport screenshot and derive the picture box from it. Works on both sites without
 * reading engine state.
 */
export async function findImage(page) {
  const vp = page.viewportSize();
  const buf = await page.screenshot({ scale: 'css' });
  const p = PNG.sync.read(buf);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const i = (y * p.width + x) * 4, r = p.data[i], g = p.data[i + 1], b = p.data[i + 2];
    if (Math.abs(r - 230) < 14 && Math.abs(g - 60) < 16 && Math.abs(b - 60) < 16) {
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) throw new Error('fixture marker not found on screen');
  const sx = vp.width / p.width, sy = vp.height / p.height;
  const m = { x: x0 * sx, y: y0 * sy, w: (x1 - x0 + 1) * sx, h: (y1 - y0 + 1) * sy };
  // the marker is 120×120 px of the 1200×800 fixture: 10 % of the width, 15 % of the height
  const img = { x: m.x, y: m.y, w: m.w * 10, h: m.h * (800 / 120) };
  // a point well inside the picture and inside the viewport
  const cx = Math.min(img.x + img.w / 2, vp.width - 40), cy = Math.min(img.y + img.h / 2, vp.height - 40);
  const inside = { x: Math.max(img.x + m.w * 1.5, Math.min(cx, img.x + img.w - 20)), y: Math.max(img.y + m.h * 1.5, Math.min(cy, img.y + img.h - 20)) };
  return { marker: m, img, inside };
}

export async function menuOpen(page, ui) {
  return page.evaluate((sel) => { const m = document.querySelector(sel); return !!(m && !m.hidden && m.getBoundingClientRect().height > 0); }, ui.menu);
}

/** Open the image menu the platform way: right-click on desktop, 550 ms long-press on touch. */
export async function openImageMenu(page, ui, touch, at) {
  const pt = at || (await findImage(page)).inside;
  if (touch) await longPress(page, pt.x, pt.y, 800);
  else { await page.mouse.move(pt.x, pt.y); await page.mouse.click(pt.x, pt.y, { button: 'right' }); }
  await page.waitForTimeout(450); // pimg menuGuard is cleared 350 ms after the finger lifts (L1230)
  return pt;
}

/** Read the visible top-level rows of the open menu (label, shortcut, icon, sub arrow, rect, colour). */
export async function readMenu(page, ui) {
  return page.evaluate((ui) => {
    const m = document.querySelector(ui.menu);
    if (!m || m.hidden) return null;
    const mr = m.getBoundingClientRect(), cs = getComputedStyle(m);
    const kids = [...m.querySelectorAll(ui.topRows + ', ' + ui.sep)];
    const rows = kids.map((el) => {
      if (el.matches(ui.sep)) return '-';
      const r = el.getBoundingClientRect(), ecs = getComputedStyle(el);
      const k = el.querySelector(ui.key);
      const keyText = k && !k.querySelector('svg') ? k.textContent.trim() : '';
      return {
        t: (el.querySelector(ui.label) || el).textContent.trim(),
        k: keyText || undefined,
        sub: el.getAttribute('aria-haspopup') === 'true' || el.classList.contains('has-sub') || undefined,
        icon: !!el.querySelector(ui.icon),
        danger: el.classList.contains('is-danger') || undefined,
        disabled: el.disabled,
        color: ecs.color, fontSize: ecs.fontSize, fontWeight: ecs.fontWeight,
        x: r.x, y: r.y, w: r.width, h: r.height,
      };
    });
    return {
      head: (m.querySelector(ui.head) || {}).innerText || '',
      rect: { x: mr.x, y: mr.y, w: mr.width, h: mr.height, bottom: mr.bottom, right: mr.right },
      maxHeight: cs.maxHeight, overflowY: cs.overflowY, scrollHeight: m.scrollHeight, clientHeight: m.clientHeight,
      radius: cs.borderTopLeftRadius, padding: cs.paddingTop, minWidth: cs.minWidth, maxWidth: cs.maxWidth,
      rows,
    };
  }, ui);
}

/** Visible submenu rows (flyout or inline) with their boxes. */
export async function readSub(page, ui) {
  return page.evaluate((ui) => {
    const box = [...document.querySelectorAll(ui.subBox)].find((b) => b.getBoundingClientRect().height > 0);
    if (!box) return null;
    const r = box.getBoundingClientRect(), cs = getComputedStyle(box);
    const rows = [...box.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0).map((b) => {
      const br = b.getBoundingClientRect();
      return { t: (b.querySelector(ui.label) || b).textContent.trim(), x: br.x, y: br.y, w: br.width, h: br.height };
    });
    return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, position: cs.position, rows };
  }, ui);
}

export const labels = (menu) => menu.rows.filter((r) => r !== '-').map((r) => r.t);

/** Bounding box of a visible top-level row by label. */
export async function rowBox(page, ui, label) {
  const menu = await readMenu(page, ui);
  const r = menu && menu.rows.find((x) => x !== '-' && x.t === label);
  return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
}

/** Press a row with the platform's real input. Refuses AI rows. */
export async function pressRow(page, box, touch, label = '') {
  if (NEVER_CLICK.test(label) && !/^Nano Banana 3 AI$/.test(label)) throw new Error('refusing to press an AI row: ' + label);
  const x = box.x + Math.min(60, box.w / 3), y = box.y + box.h / 2;
  if (touch) await tap(page, x, y);
  else await page.mouse.click(x, y);
  await page.waitForTimeout(250);
}

/** Hover a row (desktop). */
export async function hoverRow(page, box) {
  await page.mouse.move(box.x + Math.min(60, box.w / 3), box.y + box.h / 2, { steps: 4 });
  await page.waitForTimeout(250);
}

/** Visible state (display/size) of the four toolbars/panels. */
export async function toolbars(page, ui) {
  return page.evaluate((ui) => {
    const vis = (sel) => {
      const e = document.querySelector(sel); if (!e) return { exists: false, visible: false };
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      const visible = cs.display !== 'none' && cs.visibility !== 'hidden' && !e.hidden && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && +cs.opacity > 0.05;
      return { exists: true, visible, rect: { x: r.x, y: r.y, w: r.width, h: r.height } };
    };
    return { rail: vis(ui.rail), dock: vis(ui.dock), panel: vis(ui.panel), top: vis(ui.top) };
  }, ui);
}

/** A point on the canvas that is clear of the picture and of the toolbars (phone portrait). */
export async function blankPoint(page) {
  const vp = page.viewportSize();
  const { img } = await findImage(page);
  // above the picture if there is room under the top bar, else below it
  if (img.y - 60 > 150) return { x: Math.min(vp.width - 30, img.x + 40), y: img.y - 50 };
  return { x: Math.min(vp.width - 30, img.x + 40), y: Math.min(img.y + img.h + 40, vp.height - 200) };
}

/** Clip a screenshot to an element rect plus margin, in CSS px. */
export async function shotAround(page, rect, pad = 12) {
  const vp = page.viewportSize();
  const x = Math.max(0, Math.floor(rect.x - pad)), y = Math.max(0, Math.floor(rect.y - pad));
  const w = Math.min(vp.width - x, Math.ceil(rect.w + pad * 2)), h = Math.min(vp.height - y, Math.ceil(rect.h + pad * 2));
  return page.screenshot({ clip: { x, y, width: w, height: h }, scale: 'css' });
}

export const viewShot = (page) => page.screenshot({ scale: 'css' });
