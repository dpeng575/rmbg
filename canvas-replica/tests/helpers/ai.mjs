// AI-region helpers: one adapter per site so the same assertions run on pimg (sanity: AI_SUT=pimg) and the draft.
// HARD RULE: nothing in here presses Generate / Cut out / Go / Upscale / Split into layers / Remove background
// (except runLocalCutout, which the brief allows once on the draft at desktop: local model, free).
import { PNG } from 'pngjs';
import { SITES, FIX, gotoRetry } from '../../lib/sites.mjs';
import { watchConsole } from '../../lib/console.mjs';
import { tap, touchStart, touchMove, touchEnd, longPress, isTouch } from '../../lib/input.mjs';
import { findImage } from './menu.mjs';

export const SUT = process.env.AI_SUT || 'draft';
export const gate = (errors) => (SUT === 'pimg' ? [] : errors);

export const UI = {
  pimg: {
    rail: '.pc-rail .pc-ai-rail',
    dockAi: '.pc-dock .pc-grp[data-for="one"] [data-act="ai"]',
    panel: '.pc-gen',                       // genOpen panel (rail AI)
    panelModes: '.pc-gen-modes button',
    panelRun: '.pc-gen-run',
    panelFree: '.pc-gen-free',
    panelThumbs: '.pc-gen-th',
    panelClose: '.pc-gen-x',
    panelBadge: '.pc-gen-name i',
    dialog: '.pc-dlg .pc-dlg-in--ai',        // aiOpen dialog (dock AI / image menu)
    dialogWrap: '.pc-dlg',
    dialogModes: '.pc-ai-modes button',
    dialogRun: '.pc-ai-go',
    dialogStage: '.pc-ai-stage canvas',
    dialogClose: '.pc-dlg-x',
    top: '.pc-top',
    cmd: '.pc-cmd', cmdInput: '.pc-cmd input', cmdPlan: '.pc-cmd-plan', cmdGo: '.pc-cmd-go',
    jobs: '.pc-ai-jobs', job: '.pc-ai-job',
    canvasBox: '.pc',
    undo: '[data-act="undo"]',
    cutout: null,
  },
  draft: {
    rail: '#cv-airail',
    dockAi: '#cv-sel-ai',
    panel: '#sba-panel',
    panelModes: '#sba-panel .sba-mode',
    panelRun: '#sba-generate',
    panelFree: '#sba-free',
    panelThumbs: '#sba-photos .sba-thumb, #sba-photos img, #sba-photos canvas',
    panelClose: '#sba-close',
    panelBadge: '#sba-panel .sba-new',
    dialog: '.cv-aidlg .cv-aidlg-in',
    dialogWrap: '.cv-aidlg',
    dialogModes: '.cv-aidlg-modes button',
    dialogRun: '.cv-aidlg-go',
    dialogStage: '.cv-aidlg-stage canvas',
    dialogClose: '.cv-aidlg-x',
    top: '.cv-zoom',
    cmd: '.cv-cmd, [role="search"]', cmdInput: '.cv-cmd input, input[aria-label="Tell Pimg.app what to do"], input[placeholder*="what to do" i]', cmdPlan: '.cv-cmd-plan', cmdGo: '.cv-cmd-go',
    jobs: '#sba-cards', job: '#sba-cards > *',
    canvasBox: '#cv-app, .cv-main',
    undo: '#cv-undo',
    cutout: '#cv-sel-rmbg',
  },
};
export const ui = (site = SUT) => UI[site];

/**
 * Like lib/sites.mjs openSite, but waits for the editor's canvas instead of `networkidle` (pimg keeps analytics/quota
 * requests going, so networkidle can hang for minutes on a busy shared link). Same steps otherwise: clear autosave,
 * reload, dismiss the consent bar, add fixture images through the real file input.
 */
export async function open(page, site = SUT, { images = ['light-1200x800.png'] } = {}) {
  const s = SITES[site];
  const errors = watchConsole(page);
  const url = s.url();
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      await gotoRetry(page, url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.evaluate(async () => {
        try { localStorage.clear(); sessionStorage.clear(); } catch {}
        try { const dbs = (await indexedDB.databases?.()) || []; await Promise.all(dbs.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }))); } catch {}
      });
      await gotoRetry(page, url, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForSelector(s.canvas, { state: 'attached', timeout: 30000 });
      await page.waitForSelector(site === 'pimg' ? '.pc.is-ready' : '#cv-leftbar', { state: 'attached', timeout: 30000 });
      if (site === 'draft') await page.waitForFunction(() => typeof window.fabric !== 'undefined', null, { timeout: 30000 }); // fabric comes from a CDN that drops connections here
      await page.waitForTimeout(1200);
      const decline = page.getByRole('button', { name: /^Decline$/ });
      if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
      if (images && images.length) {
        await page.locator(s.fileInput).first().setInputFiles(images.map(FIX));
        await page.waitForTimeout(1800);
        const added = await page.evaluate((site) => site === 'pimg' ? document.querySelector('.pc')?.getAttribute('data-empty') !== '1' : /\b\d+ images?\b/.test(document.body.innerText), site);
        if (!added) throw new Error('pictures were not added (editor not ready)');
      }
      await page.waitForTimeout(300);
      return { errors, site: s };
    } catch (e) { last = e; await page.waitForTimeout(3000 + i * 4000); }
  }
  throw last;
}

export async function press(page, testInfo, x, y) {
  if (isTouch(testInfo)) await tap(page, x, y);
  else { await page.mouse.click(x, y); await page.waitForTimeout(120); }
}
export async function box(page, sel) {
  return page.evaluate((sel) => {
    const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden' && getComputedStyle(x).display !== 'none');
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  }, sel);
}
export async function visible(page, sel) { return !!(await box(page, sel)); }
export async function pressSel(page, testInfo, sel) {
  const b = await box(page, sel);
  if (!b) throw new Error('not visible: ' + sel);
  await press(page, testInfo, b.x + b.w / 2, b.y + b.h / 2);
  await page.waitForTimeout(500);
  return b;
}

/** Open a site with the light picture and make sure exactly that picture is selected (real press on it). */
export async function setupSelected(page, testInfo, site = SUT, images = ['light-1200x800.png']) {
  const o = await open(page, site, { images });
  if (!isTouch(testInfo)) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  await page.evaluate(() => window.scrollTo(0, 0));
  const { inside, img } = await findImage(page);
  await press(page, testInfo, inside.x, inside.y);
  await page.waitForTimeout(400);
  return { ...o, inside, img };
}

/** Tap/click an empty canvas spot next to the picture to deselect (left of it, else below, else above). */
export async function deselect(page, testInfo) {
  const { width: W, height: H } = page.viewportSize();
  const f = await findImage(page).catch(() => null);
  let pt = [Math.round(W / 2), 140];
  if (f) {
    const { img } = f, cx = Math.round(Math.min(Math.max(img.x + img.w / 2, 120), W - 120)), cy = Math.round(Math.min(Math.max(img.y + img.h / 2, 150), H - 200));
    if (img.x - 40 > 100) pt = [Math.round(img.x - 40), cy];
    else if (img.y + img.h + 40 < H - 180) pt = [cx, Math.round(img.y + img.h + 40)];
    else if (img.y - 40 > 140) pt = [cx, Math.round(img.y - 40)];
  }
  await press(page, testInfo, pt[0], pt[1]);
  await page.waitForTimeout(400);
}

/** Open the image menu (right-click / long-press) on the selected picture and press "Nano Banana 3 AI" › "<item>". Opening a
 *  dialog is fine; the caller must never press its run button. */
export async function menuNano(page, testInfo, site, pt, item = 'Cut out') {
  const touch = isTouch(testInfo);
  if (touch) await longPress(page, pt.x, pt.y, 800); else await page.mouse.click(pt.x, pt.y, { button: 'right' });
  await page.waitForTimeout(500);
  const rowSel = site === 'pimg' ? '.pc-menu button.pc-m-i' : '.cv-menu button.cv-menu-i';
  const find = (label) => page.evaluate(([sel, label]) => {
    const b = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && e.innerText.trim().replace(/\s+›?$/, '').split('\n')[0].trim() === label);
    if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, [rowSel, label]);
  for (let i = 0; i < 3; i++) {
    const nb = await find('Nano Banana 3 AI');
    if (!nb) break;
    if (touch) await tap(page, nb.x + 40, nb.y + nb.h / 2); else await page.mouse.move(nb.x + 40, nb.y + nb.h / 2, { steps: 4 });
    await page.waitForTimeout(350);
    const sub = await find(item);
    if (sub) {
      if (touch) await tap(page, sub.x + 30, sub.y + sub.h / 2);
      else { await page.mouse.move(sub.x + 10, nb.y + nb.h / 2, { steps: 3 }); await page.mouse.move(sub.x + 30, sub.y + sub.h / 2, { steps: 3 }); await page.mouse.click(sub.x + 30, sub.y + sub.h / 2); }
      await page.waitForTimeout(700);
      return true;
    }
  }
  return false;
}

/** Real touch scroll (finger drag) inside an element; returns page scrollY + element scrollTop before/after. */
export async function touchScrollIn(page, sel, dy) {
  const b = await box(page, sel);
  const x = b.x + b.w / 2, y0 = b.y + Math.min(b.h - 30, Math.max(60, b.h * 0.6));
  const before = await page.evaluate((sel) => ({ win: window.scrollY, el: document.querySelector(sel)?.scrollTop || 0 }), sel);
  await touchStart(page, [{ x, y: y0 }]);
  const steps = 10;
  for (let i = 1; i <= steps; i++) { await touchMove(page, [{ x, y: y0 - (dy * i) / steps }]); await page.waitForTimeout(16); }
  await touchEnd(page);
  await page.waitForTimeout(500);
  const after = await page.evaluate((sel) => ({ win: window.scrollY, el: document.querySelector(sel)?.scrollTop || 0 }), sel);
  return { before, after };
}

/** Rect of the canvas area the panel must stay inside (the editor root). */
export async function canvasRect(page, site = SUT) {
  return box(page, UI[site].canvasBox);
}

export const isGreen = (r, g, b) => g > 140 && g - r > 30 && g - b > 15;
export function parseRgb(s) { const m = String(s).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; }

/** Count canvas pixels that belong to the light fixture (its red marker) — one marker per copy of the picture. */
export async function redMarkerBoxes(page) {
  const p = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  const cols = new Array(p.width).fill(0);
  let minY = 1e9, maxY = -1;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const i = (y * p.width + x) * 4, r = p.data[i], g = p.data[i + 1], b = p.data[i + 2];
    if (Math.abs(r - 230) < 16 && Math.abs(g - 60) < 18 && Math.abs(b - 60) < 18) { cols[x]++; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  const out = []; let s = -1;
  cols.forEach((c, x) => { const on = c >= 3; if (on && s < 0) s = x; if (!on && s >= 0) { out.push({ x0: s, x1: x - 1 }); s = -1; } });
  if (s >= 0) out.push({ x0: s, x1: p.width - 1 });
  return out.filter((r) => r.x1 - r.x0 >= 3);
}

/** Type into the command box with the real keyboard (desktop) or tap + keyboard (touch). Never presses Enter. */
export async function typeCommand(page, testInfo, site, text) {
  const u = UI[site];
  const b = await box(page, u.cmdInput);
  if (!b) return false;
  await press(page, testInfo, b.x + b.w / 2, b.y + b.h / 2);
  await page.keyboard.type(text, { delay: 10 });
  await page.waitForTimeout(400);
  return true;
}
export async function planText(page, site) {
  return page.evaluate((sel) => { const p = document.querySelector(sel); return p && !p.hidden ? p.innerText.trim() : ''; }, UI[site].cmdPlan);
}
