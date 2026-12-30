// Text-region helpers: one adapter per site so every test runs the same user steps on pimg and on the draft.
// Real input only: page.mouse / page.keyboard on desktop, CDP touch (lib/input.mjs) on touch projects.
import { PNG } from 'pngjs';
import { openSite } from '../../lib/sites.mjs';
import { tap, touchStart, touchEnd, isTouch, mouseDrag, touchDrag } from '../../lib/input.mjs';

// TEXT_DRAFT_SITE=pimg runs the "draft" side against pimg too (sanity check of the assertions).
export const DRAFT_SITE = process.env.TEXT_DRAFT_SITE || 'draft';

export const A = {
  pimg: {
    railText: '.pc-rail [data-act=text]',
    rail: '.pc-rail',
    dock: '.pc-dock',
    grp: '.pc-dock .pc-grp[data-for=text]',
    panel: '.pc-panel',
    textSec: '.pc-panel .pc-sec[data-for=text]',
    exportSec: '.pc-panel .pc-sec[data-for=out]',
    tabs: '.pc-tabs',
    batch: '.pc-panel .pc-sec[data-for=batch]',
    heading: '.pc-panel .pc-sec[data-for=text] .pc-h',
    ta: '[data-tk=s]',
    font: '[data-tk=font]',
    size: '[data-tk=size]',
    weight: (v) => `.pc-seg[data-tk=weight] button[data-v="${v}"]`,
    align: (v) => `.pc-seg[data-tk=align] button[data-v="${v}"]`,
    italic: '[data-tk=italic]',
    swatch: (c) => `.pc-sec[data-for=text] [data-tc="${c}"]`,
    lh: '.pc-range[data-tk=lh]', ls: '.pc-range[data-tk=ls]', stroke: '.pc-range[data-tk=stroke]',
    lhOut: '[data-to=lh]', lsOut: '[data-to=ls]', strokeOut: '[data-to=stroke]',
    shadow: '[data-tk=shadow]', bg: '[data-tk=bg]', bgColor: '[data-tk=bgColor]', strokeColor: '[data-tk=strokeColor]', color: '[data-tk=color]',
    on: 'is-on',
    edit: '.pc-grp[data-for=text] [data-act=text-edit]',
    dup: '.pc-grp[data-for=text] [data-act=dup]',
    front: '.pc-grp[data-for=text] [data-act=front]',
    del: '.pc-grp[data-for=text] [data-act=del]',
    copy: '.pc-grp[data-for=text] [data-act=copy]',
    download: '.pc-grp[data-for=text] [data-act=download]',
    settings: '.pc-grp[data-for=text] [data-act=panel]',
    menu: '.pc-menu',
    menuItems: '.pc-menu .pc-m-i',
    toast: '.pc-toast',
    tip: '.pc-tip',
    isText: () => document.querySelector('.pc')?.getAttribute('data-sel') === 'text',
  },
  draft: {
    railText: '#cv-addtext',
    rail: '#cv-leftbar',
    dock: '#cv-dock',
    grp: '#cv-dock .cv-grp[data-for=text]',
    panel: '#cv-rightpanel',
    textSec: '#cv-sec-text',
    exportSec: '#cv-sec-export',
    tabs: '#cv-tabs',
    batch: '#cv-pane-batch',
    heading: '#cv-sec-text .cv-panel-t',
    ta: '#cv-tk-s',
    font: '#cv-tk-font',
    size: '#cv-tk-size',
    weight: (v) => `#cv-tk-weight button[data-v="${v}"]`,
    align: (v) => `#cv-tk-align button[data-v="${v}"]`,
    italic: '#cv-tk-italic',
    swatch: (c) => `#cv-sec-text [data-tc="${c}"]`,
    lh: '#cv-tk-lh', ls: '#cv-tk-ls', stroke: '#cv-tk-stroke',
    lhOut: '#cv-tk-lh-o', lsOut: '#cv-tk-ls-o', strokeOut: '#cv-tk-stroke-o',
    shadow: '#cv-tk-shadow', bg: '#cv-tk-bg', bgColor: '#cv-tk-bgcolor', strokeColor: '#cv-tk-strokecolor', color: '#cv-tk-color',
    on: 'is-active',
    edit: '#cv-dock .cv-grp[data-for=text] [data-act=text-edit]',
    dup: '#cv-dock .cv-grp[data-for=text] [data-sel=dup]',
    front: '#cv-dock .cv-grp[data-for=text] [data-sel=front]',
    del: '#cv-dock .cv-grp[data-for=text] [data-sel=delete]',
    copy: '#cv-dock .cv-grp[data-for=text] [data-sel=copy]',
    download: '#cv-dock .cv-grp[data-for=text] [data-sel=download]',
    settings: '#cv-dock .cv-grp[data-for=text] [data-sel=panel]',
    menu: '.cv-menu, .cv-ctxmenu, [role=menu]',
    menuItems: '.cv-menu [role=menuitem], .cv-ctxmenu button, [role=menu] button',
    toast: '#cv-toast',
    tip: '.cv-tip',
    isText: () => document.querySelector('#cv-dock')?.getAttribute('data-sel') === 'text',
  },
};

/** Open a side with an empty canvas. Navigation-abort noise from openSite's double goto is dropped. */
export async function open(page, site) {
  let errors;
  for (let i = 0; ; i++) { // pimg.app sometimes drops a connection under parallel load: retry the open, not the test
    try { ({ errors } = await openSite(page, site, { images: [] })); break; }
    catch (e) { if (i >= 2 || !/net::ERR_|Timeout/.test(String(e))) throw e; await page.waitForTimeout(1500); }
  }
  await page.waitForTimeout(400);
  for (let i = errors.length - 1; i >= 0; i--) if (/requestfailed: net::ERR_ABORTED/.test(errors[i])) errors.splice(i, 1);
  return { errors, a: A[site], site };
}

/** Open pimg in `page` and the draft in a second context of the same browser. */
export async function openBoth(browser, page, testInfo) {
  const ctx2 = await browser.newContext({ ...testInfo.project.use });
  const dpage = await ctx2.newPage();
  const P = await open(page, 'pimg');
  const D = await open(dpage, DRAFT_SITE);
  return { P: { ...P, page }, D: { ...D, page: dpage }, close: () => ctx2.close() };
}

export async function box(page, sel) {
  return page.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2, display: cs.display, visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' };
  }, sel);
}
export const visible = async (page, sel) => !!(await box(page, sel))?.visible;

/** Press a DOM control the way the user would: mouse click on desktop, finger tap on touch projects. */
export async function press(page, sel, testInfo) {
  const b = await box(page, sel);
  if (!b || !b.visible) throw new Error(`control not visible: ${sel}`);
  if (isTouch(testInfo)) await tap(page, b.cx, b.cy);
  else { await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(120); }
}
export async function pressAt(page, x, y, testInfo) {
  if (isTouch(testInfo)) await tap(page, x, y);
  else { await page.mouse.click(x, y); await page.waitForTimeout(120); }
}

/** Add a text object with the left-toolbar T button (rail is visible in the empty state at every width). */
export async function addText(S, testInfo) {
  await press(S.page, S.a.railText, testInfo);
  await S.page.waitForTimeout(700);
}

export const isTextState = (S) => S.page.evaluate(S.a.isText);

/**
 * Bounding box (CSS px) of the ink-coloured (#2D2445) text pixels inside the free canvas area
 * (below the top bars, right of the rail, left of a desktop panel, above the dock / phone sheet).
 * User-visible: it reads the screen, not the engine. The dark size pill under a selected object is
 * ink-coloured too, so measure sizes on a deselected object when it matters.
 */
export async function inkBox(page, a, { pred } = {}) {
  const dpr = await page.evaluate(() => devicePixelRatio);
  const vp = page.viewportSize();
  const small = vp.width < 720;
  let x0r = small ? 0 : 80, x1r = vp.width, y0r = vp.height < 500 ? 84 : small ? 125 : 90, y1r = vp.height;
  const dock = await box(page, a.dock), panel = await box(page, a.panel);
  if (dock && dock.visible) y1r = Math.min(y1r, dock.y - 4);
  if (panel && panel.visible) { if (small) y1r = Math.min(y1r, panel.y - 4); else x1r = Math.min(x1r, panel.x - 4); }
  const ask = await box(page, '.pc-cmd').catch(() => null);
  if (ask && ask.visible) y1r = Math.min(y1r, ask.y - 4);
  // DOM chrome floating over the canvas (hints, status line, size pills, rail icons) is not canvas ink: mask it out.
  const masks = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight, out = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.tagName === 'CANVAS' || e.querySelector('canvas')) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.width * r.height > vw * vh * 0.4) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      if (!e.textContent.trim() && !e.querySelector('svg,img') && e.tagName !== 'svg' && cs.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
      out.push([r.left - 2, r.top - 2, r.right + 2, r.bottom + 2]);
    }
    return out;
  });
  const grid = new Uint8Array(vp.width * vp.height);
  for (const m of masks) for (let y = Math.max(0, Math.floor(m[1])); y < Math.min(vp.height, Math.ceil(m[3])); y++) grid.fill(1, y * vp.width + Math.max(0, Math.floor(m[0])), y * vp.width + Math.min(vp.width, Math.ceil(m[2])));
  const masked = (x, y) => grid[Math.floor(y) * vp.width + Math.floor(x)] === 1;
  const buf = await page.screenshot();
  const p = PNG.sync.read(buf);
  const ink0 = pred || ((r, g, b) => Math.abs(r - 45) < 30 && Math.abs(g - 36) < 30 && Math.abs(b - 69) < 34);
  const ink = (r, g, b, cx, cy) => ink0(r, g, b) && !masked(cx, cy);
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
  const step = Math.max(1, Math.round(dpr));
  for (let y = Math.round(y0r * dpr); y < Math.min(p.height, y1r * dpr); y += step) {
    for (let x = Math.round(x0r * dpr); x < Math.min(p.width, x1r * dpr); x += step) {
      const i = (y * p.width + x) * 4;
      const cx = x / dpr, cy = y / dpr;
      if (ink(p.data[i], p.data[i + 1], p.data[i + 2], cx, cy)) { n++; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
    }
  }
  if (n < 20) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, n };
}

export async function textBox(S, opts) { return inkBox(S.page, S.a, opts); }

/** Click/tap an empty part of the canvas (deselect). */
export async function tapEmpty(S, testInfo) {
  const vp = S.page.viewportSize();
  const tb = await textBox(S);
  // left column under the header, away from the text and the rail
  let x = vp.width < 720 ? 30 : 140, y = vp.width < 720 ? 200 : 180;
  if (vp.height < 500) { x = 120; y = vp.height - 40; }
  if (tb && Math.abs(tb.cy - y) < tb.h && x > tb.x - 10 && x < tb.x + tb.w + 10) y = tb.y + tb.h + 60;
  await pressAt(S.page, x, y, testInfo);
  await S.page.waitForTimeout(300);
}

/** Select the text object by clicking/tapping its centre once. */
export async function selectText(S, testInfo) {
  const tb = await textBox(S);
  if (!tb) throw new Error('text not visible on canvas');
  await pressAt(S.page, tb.cx, tb.cy, testInfo);
  await S.page.waitForTimeout(300);
  return tb;
}

/** Fresh text, then deselected, then selected again with one click: the plain "text-selected" state. */
export async function textSelected(S, testInfo) {
  await addText(S, testInfo);
  await S.page.keyboard.press('Escape').catch(() => {});
  await tapEmpty(S, testInfo);
  return selectText(S, testInfo);
}

export async function activeIs(page, sel) { return page.evaluate((s) => document.activeElement === document.querySelector(s), sel); }
export async function taSelection(page, sel) {
  return page.evaluate((s) => { const t = document.querySelector(s); return { focused: document.activeElement === t, value: t.value, start: t.selectionStart, end: t.selectionEnd }; }, sel);
}
export async function hasOn(page, sel, cls) { return page.evaluate(([s, c]) => !!document.querySelector(s)?.classList.contains(c), [sel, cls]); }
export async function val(page, sel) { return page.evaluate((s) => document.querySelector(s)?.value, sel); }
export async function txt(page, sel) { return page.evaluate((s) => (document.querySelector(s)?.textContent || '').trim(), sel); }

/** Labels of the visible buttons in the text dock group, in order. */
export async function dockLabels(page, a) {
  return page.evaluate((g) => [...document.querySelectorAll(g + ' > button, ' + g + ' > label')]
    .filter((e) => getComputedStyle(e).display !== 'none')
    .map((e) => e.getAttribute('aria-label') || (e.textContent || '').trim().replace(/\s+/g, ' ')), a.grp);
}

/** Viewport screenshot (DPR as the project). */
export const shot = (page) => page.screenshot();

/** Double-click with real mouse presses (two downs < 380 ms apart). */
export async function dblClick(page, x, y) {
  await page.mouse.click(x, y); await page.waitForTimeout(90); await page.mouse.click(x, y); await page.waitForTimeout(300);
}

export async function dragCorner(S, testInfo, from, to) {
  if (isTouch(testInfo)) await touchDrag(S.page, from.x, from.y, to.x, to.y, { steps: 14 });
  else await mouseDrag(S.page, from.x, from.y, to.x, to.y, { steps: 14 });
  await S.page.waitForTimeout(400);
}

export async function longPressAt(page, x, y) { await touchStart(page, [{ x, y }]); await page.waitForTimeout(700); await touchEnd(page); await page.waitForTimeout(250); }

/** The adapter without its selector functions, for page.evaluate. */
export const plain = (a) => Object.fromEntries(Object.entries(a).filter(([, v]) => typeof v === 'string'));

/** Console gate input. In the pimg sanity mode, third-party network drops on pimg are not what is under test. */
export const gateErrors = (S) => (DRAFT_SITE === 'pimg' ? S.errors.filter((e) => !/requestfailed|http 4|Failed to load resource/.test(e)) : S.errors);

export { isTouch };
