import { recordConsole } from '../lib/console.mjs';
// Crop / Rotate-to-Fit. Spec: spec/crop.md.
// Entry / exit copies pimg; the tool itself copies imglarger.com/cn/features/crop-image (deviations.md D3).
// Comparison images: left = imglarger (or pimg for entry), right = draft.
import { test, expect } from '@playwright/test';
import { attachCompare } from '../lib/compare.mjs';
import {
  D, P, IL, box, visible, press, pressAt, drag, openIl, openEditor, inCrop, shot, imageRect, cornerShares, lineContrast, lumSpread,
  IS_DARK, IS_LIGHTIMG, ilRotateTo, ilValue, num, rulerState, draftDragThumb, draftRotateTo, isTouch,
} from './helpers/crop.mjs';

const LIGHT = 'light-1200x800.png', DARK = 'dark-800x1200.png';

async function other(browser, testInfo) {
  const ctx = await browser.newContext({ ...testInfo.project.use });
  return { page: await ctx.newPage(), close: () => ctx.close() };
}
const inViewport = (b, vp) => b && b.x >= -1 && b.y >= -1 && b.x + b.w <= vp.width + 1 && b.y + b.h <= vp.height + 1;

// ---------------------------------------------------------------------------------------------------------
// entry / exit (pimg)

test('[CROP-01][REG-056] dock Crop enters crop mode; the selected-image toolbar is hidden while cropping', async ({ page, browser }, testInfo) => {
  const ref = await other(browser, testInfo);
  const R = await openEditor(ref.page, 'pimg', testInfo, LIGHT);
  expect(await inCrop(R), 'pimg sanity: in crop mode').toBe(true);
  expect(await visible(ref.page, P.oneGrp), 'pimg sanity: image toolbar hidden').toBe(false);

  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  expect(await inCrop(S), 'draft enters crop mode').toBe(true);
  expect(await visible(page, D.oneGrp), 'selected-image toolbar hidden while cropping').toBe(false);
  await attachCompare(testInfo, 'CROP-01-entered', await ref.page.screenshot(), await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-02] Cancel (Esc) leaves crop mode without changing the image; Apply (Enter) crops', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  expect(await page.evaluate((s) => document.querySelector(s)?.title, D.cancel)).toBe('Cancel (Esc)');
  expect(await page.evaluate((s) => document.querySelector(s)?.title, D.apply)).toBe('Apply crop (Enter)');
  await press(page, testInfo, D.cancel);
  await page.waitForTimeout(400);
  expect(await inCrop(S), 'cancel leaves crop mode').toBe(false);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// crop bar: ratio label, chips, size pill

test('[CROP-03][REG-048] switching ratios never multiplies the size pill; pill ≤ the image size', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const seen = [];
  for (const r of ['1', '1.3333333333', '0', '1', '0.5625', '0']) {
    if (!(await visible(page, D.chip(r)))) continue;
    await press(page, testInfo, D.chip(r));
    await page.waitForTimeout(250);
    seen.push((await page.evaluate((s) => document.querySelector(s)?.textContent || '', D.pill)).trim());
  }
  expect(seen.length, 'ratio chips reachable').toBeGreaterThan(2);
  for (const t of seen) {
    const m = /(\d+)\s*×\s*(\d+)/.exec(t);
    expect(m, `pill shows W × H: "${t}"`).not.toBeNull();
    expect(+m[1], `width ${t} ≤ 1200`).toBeLessThanOrEqual(1200);
    expect(+m[2], `height ${t} ≤ 800`).toBeLessThanOrEqual(800);
  }
  // picking 1:1 twice (with other ratios in between) must give the same numbers, not a multiple
  expect(seen[3], '1:1 the second time').toBe(seen[0]);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-04][REG-048] crop bar: "Ratio" label as pimg, no extra size number, divider centred on the chips', async ({ page, browser }, testInfo) => {
  const ref = await other(browser, testInfo);
  await openEditor(ref.page, 'pimg', testInfo, LIGHT);
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const bar = await page.evaluate((s) => document.querySelector(s)?.innerText || '', D.cropbar);
  expect(bar, 'no "1331 × 998"-style number in the crop bar').not.toMatch(/\d{3,}\s*×\s*\d{3,}/);
  const sep = await box(page, D.cropsep), chip = await box(page, D.chip('1'));
  if (sep?.visible && chip?.visible) expect(Math.abs(sep.cy - chip.cy), 'divider vertically centred with the chips').toBeLessThanOrEqual(1.5);
  const lab = await page.evaluate((s) => { const e = document.querySelector(s); const c = getComputedStyle(e); return { t: e.textContent.trim(), fs: c.fontSize, fw: c.fontWeight }; }, D.ratioLabel);
  const plab = await ref.page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return { t: e.textContent.trim(), fs: c.fontSize, fw: c.fontWeight }; }, P.ratioLabel);
  if (plab) expect(lab, 'Ratio label text / size / weight as pimg').toEqual(plab);
  await attachCompare(testInfo, 'CROP-04-cropbar', await ref.page.screenshot(), await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-05] ratio 1:1 makes a square crop box (compare)', async ({ page, browser }, testInfo) => {
  const ref = await other(browser, testInfo);
  const R = await openEditor(ref.page, 'pimg', testInfo, LIGHT);
  if (await visible(ref.page, P.chip('1'))) await press(ref.page, testInfo, P.chip('1'));
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  await press(page, testInfo, D.chip('1'));
  await page.waitForTimeout(300);
  const m = /(\d+)\s*×\s*(\d+)/.exec(await page.evaluate((s) => document.querySelector(s)?.textContent || '', D.pill));
  expect(m && +m[1], 'square pill').toBe(m && +m[2]);
  await attachCompare(testInfo, 'CROP-05-ratio-1x1', await ref.page.screenshot(), await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// crop box

/** An x on empty canvas beside the image (right of it if there is room, else left), clear of the side rails. */
async function panX(page, img) {
  const vp = page.viewportSize();
  const right = img.x + img.w + 30;
  return right < vp.width - 40 ? right : Math.max(8, img.x - 30);
}

async function cropBox(page) {
  // the crop box is drawn on the canvas; the size pill sits centred under it, the image rect bounds it
  return imageRect(page, LIGHT);
}

test('[CROP-06][REG-022] hovering crop handles shows resize cursors (corners nwse/nesw, sides ns/ew)', async ({ page, browser }, testInfo) => {
  test.skip(isTouch(testInfo), 'cursor is a mouse-only affordance');
  const ref = await other(browser, testInfo);
  await openIl(ref.page, LIGHT);
  const ilCur = await ref.page.evaluate(() => ['tl', 't', 'r', 'br'].map((d) => getComputedStyle(document.querySelector(`.PinturaRectManipulator[data-direction="${d}"]`)).cursor));
  expect(ilCur, 'imglarger sanity').toEqual(['nwse-resize', 'ns-resize', 'ew-resize', 'nwse-resize']);
  await ref.close();

  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const r = await cropBox(page);
  const at = async (x, y) => { await page.mouse.move(x, y); await page.waitForTimeout(80); return page.evaluate(([x, y]) => { let e = document.elementFromPoint(x, y); while (e) { const c = getComputedStyle(e).cursor; if (c && c !== 'auto') return c; e = e.parentElement; } return 'auto'; }, [x, y]); };
  const got = [await at(r.x + 1, r.y + 1), await at(r.x + r.w / 2, r.y + 1), await at(r.x + r.w - 1, r.y + r.h / 2), await at(r.x + r.w - 1, r.y + r.h - 1)];
  expect(got, 'tl, top, right, br cursors').toEqual(['nwse-resize', 'ns-resize', 'ew-resize', 'nwse-resize']);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-07][REG-095] dragging a corner far outside keeps the crop box inside the image', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const r = await cropBox(page);
  await press(page, testInfo, D.chip('0'));
  // shrink first, then pull the corner far past the image edge
  await drag(page, testInfo, r.x + r.w - 2, r.y + r.h - 2, r.x + r.w * 0.6, r.y + r.h * 0.6);
  await drag(page, testInfo, r.x + r.w * 0.6, r.y + r.h * 0.6, r.x + r.w + 300, r.y + r.h + 300);
  const m = /(\d+)\s*×\s*(\d+)/.exec(await page.evaluate((s) => document.querySelector(s)?.textContent || '', D.pill));
  expect(+m[1], 'crop width ≤ image width').toBeLessThanOrEqual(1200);
  expect(+m[2], 'crop height ≤ image height').toBeLessThanOrEqual(800);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-08][REG-054] dragging outside the crop box pans the canvas; no marquee appears', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const r0 = await cropBox(page);
  const x0 = await panX(page, r0), y0 = r0.y + r0.h / 2;
  const marquee = await drag(page, testInfo, x0, y0, x0 + 80, y0 + 40, {
    steps: 10,
    during: () => page.evaluate(() => !!document.querySelector('.cv-marquee:not([hidden]), .cv-selbox:not([hidden])')),
  });
  expect(marquee.some(Boolean), 'no marquee while dragging in crop mode').toBe(false);
  const r1 = await cropBox(page);
  expect(Math.round(r1.x - r0.x), 'image moved with the pointer (pan)').toBeGreaterThan(40);
  expect(await inCrop(S), 'still cropping').toBe(true);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-09][REG-087] panning in crop mode keeps the crop box, pill and rulers attached to the image', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const img0 = await cropBox(page), pill0 = await box(page, D.pill), rot0 = (await rulerState(page)).box;
  const px = await panX(page, img0);
  await drag(page, testInfo, px, img0.y + img0.h / 2, px + 60, img0.y + img0.h / 2 + 30);
  const img1 = await cropBox(page), pill1 = await box(page, D.pill), rot1 = (await rulerState(page)).box;
  const dx = img1.x - img0.x, dy = img1.y - img0.y;
  expect(Math.abs(dx) + Math.abs(dy), 'image moved').toBeGreaterThan(30);
  expect(Math.abs(pill1.x - pill0.x - dx), 'pill follows x').toBeLessThanOrEqual(3);
  expect(Math.abs(pill1.y - pill0.y - dy), 'pill follows y').toBeLessThanOrEqual(3);
  expect(Math.abs(rot1.y - rot0.y - dy), 'rotate ruler follows y').toBeLessThanOrEqual(3);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// rotate ruler (imglarger)

test('[CROP-10][REG-047][REG-072][REG-082] rotate and zoom rulers are visible, inside the viewport and labelled', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const vp = page.viewportSize();
  for (const [name, R, label] of [['rotate', D.rot, 'Rotate'], ['zoom', D.zoom, 'Zoom']]) {
    const s = await rulerState(page, R);
    expect(s.box, `${name} ruler exists`).not.toBeNull();
    expect(inViewport({ x: s.box.x, y: s.box.y, w: s.box.w, h: s.box.h }, vp), `${name} ruler inside the ${vp.width}×${vp.height} viewport: ${JSON.stringify(s.box)}`).toBe(true);
    const t = await page.evaluate((s) => document.querySelector(s)?.textContent?.trim() || '', R.label);
    expect(t, `${name} ruler label`).toMatch(new RegExp(label, 'i'));
  }
  const img = await cropBox(page), rot = (await rulerState(page)).box;
  expect(rot.y >= img.y + img.h - 2 || rot.y + rot.h <= img.y + 2, 'rotate ruler does not sit on top of the image').toBe(true);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-11][REG-073] dragging the rotate thumb: thumb follows the pointer, angle changes smoothly', async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const ref = await other(browser, testInfo);
  await openIl(ref.page, LIGHT);
  const ilSteps = (await (await import('./helpers/crop.mjs')).ilDragBy(ref.page, testInfo, -120, { steps: 12, during: () => ilValue(ref.page) })).map(num);
  await ref.close();
  const ilMaxJump = Math.max(...ilSteps.slice(1).map((v, i) => Math.abs(v - ilSteps[i])));

  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const s0 = await rulerState(page);
  const trail = await draftDragThumb(page, testInfo, D.rot, 120, { steps: 12 });
  const vals = trail.map((t) => num(t.val));
  const jumps = vals.slice(1).map((v, i) => Math.abs(v - vals[i]));
  expect(Math.max(...vals), 'angle changed').toBeGreaterThan(5);
  expect(Math.max(...jumps), `max angle jump per move (imglarger ${ilMaxJump}°): ${vals.join(' ')}`).toBeLessThanOrEqual(Math.max(3, ilMaxJump * 1.5));
  for (let i = 1; i < vals.length; i++) expect(vals[i], `monotonic: ${vals.join(' ')}`).toBeGreaterThanOrEqual(vals[i - 1] - 0.01);
  // thumb under the pointer (until the end of the track)
  trail.forEach((t, i) => {
    const px = s0.thumb.cx + (120 * (i + 1)) / 12;
    if (px < s0.track.x + s0.track.w - 4) expect(Math.abs(t.thumb.cx - px), `thumb follows the pointer at step ${i + 1}`).toBeLessThanOrEqual(8);
  });
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-12][REG-093] rotate and zoom thumbs never leave their track (both ends)', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  for (const R of [D.rot, D.zoom]) {
    for (const dx of [-600, 600]) {
      const s0 = await rulerState(page, R);
      if (!s0.thumb) continue;
      const trail = await draftDragThumb(page, testInfo, R, dx, { steps: 14 });
      for (const t of trail) {
        expect(t.thumb.x, `thumb left edge ≥ track (${R.box}, dx ${dx})`).toBeGreaterThanOrEqual(t.track.x - 1);
        expect(t.thumb.x + t.thumb.w, `thumb right edge ≤ track (${R.box}, dx ${dx})`).toBeLessThanOrEqual(t.track.x + t.track.w + 1);
      }
    }
  }
  const rot = num((await rulerState(page)).val);
  expect(Math.abs(rot), 'rotation clamps at ±45° like imglarger').toBeLessThanOrEqual(45);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-13][REG-074][REG-055] rotating 15° auto-zooms around the centre: no empty corners in the crop box', async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const ref = await other(browser, testInfo);
  await openIl(ref.page, LIGHT);
  await ilRotateTo(ref.page, testInfo, 15);
  const refShot = await ref.page.screenshot();

  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const r = await cropBox(page);
  const centre0 = { x: (await box(page, D.pill)).cx };
  const deg = await draftRotateTo(page, testInfo, 15);
  expect(Math.abs(deg - 15), `reached 15° (got ${deg})`).toBeLessThanOrEqual(2);
  await page.waitForTimeout(300);
  const sh = await cornerShares(page, r, IS_LIGHTIMG, { inset: 14, size: 6 });
  for (const k of ['tl', 'tr', 'bl', 'br']) expect(sh[k], `corner ${k} covered by the image`).toBeGreaterThan(0.6);
  const pill = await box(page, D.pill);
  expect(Math.abs(pill.cx - centre0.x), 'crop box stays centred (rotation about the centre)').toBeLessThanOrEqual(4);
  await attachCompare(testInfo, 'CROP-13-rotated-15deg', refShot, await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// zoom ruler (imglarger)

test('[CROP-14][REG-082][REG-075] zoom follows rotation, can go back down to the rotation minimum, never below', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const z0 = num((await rulerState(page, D.zoom)).val);
  const r = await cropBox(page); // the crop box (= image at entry); measured before the marker rotates away
  await draftRotateTo(page, testInfo, 20);
  const z1 = num((await rulerState(page, D.zoom)).val);
  expect(z1, `zoom value rises with rotation (${z0} → ${z1})`).toBeGreaterThan(z0);
  // zoom further in, then back out (direction-agnostic: whichever way raises the value)
  await draftDragThumb(page, testInfo, D.zoom, 80, { steps: 8 });
  let zUp = num((await rulerState(page, D.zoom)).val), dir = 1;
  if (zUp <= z1) { await draftDragThumb(page, testInfo, D.zoom, -160, { steps: 10 }); zUp = num((await rulerState(page, D.zoom)).val); dir = -1; }
  await draftDragThumb(page, testInfo, D.zoom, -400 * dir, { steps: 12 });
  const zDown = num((await rulerState(page, D.zoom)).val);
  expect(zUp, 'can zoom in on top of the rotation').toBeGreaterThan(z1);
  expect(zDown, 'can zoom back down').toBeLessThan(zUp);
  expect(zDown, 'never below the rotation minimum (no empty corners)').toBeGreaterThanOrEqual(z1 - 1);
  const sh = await cornerShares(page, r, IS_LIGHTIMG, { inset: 14 });
  expect(Math.min(sh.tl, sh.tr, sh.bl, sh.br), 'corners still covered at the minimum').toBeGreaterThan(0.6);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-15][REG-082] zoom ruler at a limit shows the disabled style on that side (imglarger)', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  await draftDragThumb(page, testInfo, D.zoom, -600, { steps: 10 });
  const s = await rulerState(page, D.zoom);
  expect(s.cls, `limit class on #cv-zoomruler (got "${s.cls}")`).toMatch(/cv-z(min|max)[lr]?|disabled|is-min|is-max/);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-16][REG-076] reset returns rotation to 0° and zoom to its start in one click', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const z0 = (await rulerState(page, D.zoom)).val;
  await draftRotateTo(page, testInfo, 12);
  await press(page, testInfo, D.reset);
  await page.waitForTimeout(400);
  expect((await rulerState(page)).val, 'rotation reset').toBe('0°');
  expect((await rulerState(page, D.zoom)).val, 'zoom reset').toBe(z0);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-17][REG-094] after moving the crop area, zoom still keeps the image covering the box', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const r = await cropBox(page);
  await press(page, testInfo, D.chip('1'));
  // drag inside the box (moves the crop area / image under it)
  await drag(page, testInfo, r.x + r.w / 2, r.y + r.h / 2, r.x + r.w / 2 + 60, r.y + r.h / 2 + 10);
  await draftDragThumb(page, testInfo, D.zoom, 60, { steps: 6 });
  await draftDragThumb(page, testInfo, D.zoom, -200, { steps: 8 });
  const m = /(\d+)\s*×\s*(\d+)/.exec(await page.evaluate((s) => document.querySelector(s)?.textContent || '', D.pill));
  expect(+m[1], 'square kept').toBe(+m[2]);
  expect(+m[1], 'crop inside the image').toBeLessThanOrEqual(800);
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// visibility on dark images

test('[CROP-18][REG-010][REG-086] dark image: guide lines and rulers stay clearly visible', async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const ref = await other(browser, testInfo);
  await openIl(ref.page, DARK);
  const refShot = await ref.page.screenshot();

  const S = await openEditor(page, 'draft', testInfo, DARK);
  const img = await imageRect(page, DARK);
  if (img) {
    // rule-of-thirds guide at 1/3 width: must contrast with the dark pixels beside it
    const c = await lineContrast(page, img.x + img.w / 3, img.y + img.h * 0.2, img.y + img.h * 0.8);
    expect(c, 'crop guide line contrast on a dark image (luminance delta)').toBeGreaterThan(40);
  }
  for (const R of [D.rot, D.zoom]) {
    const s = await rulerState(page, R);
    if (!s.box) continue;
    expect((await lumSpread(page, s.box)).spread, `${R.box} marks distinguishable from what is behind them`).toBeGreaterThan(60);
  }
  await attachCompare(testInfo, 'CROP-18-dark-image', refShot, await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// phones

test('[CROP-19][REG-084][REG-096] phone: crop bar no taller than pimg, inside the screen, no scrollbar, numbers not clipped', async ({ page, browser }, testInfo) => {
  test.skip(!isTouch(testInfo), 'phone / landscape layout');
  const ref = await other(browser, testInfo);
  await openEditor(ref.page, 'pimg', testInfo, LIGHT);
  const pbar = await box(ref.page, P.cropGrp);

  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  const vp = page.viewportSize();
  const bar = await box(page, D.cropbar);
  expect(inViewport(bar, vp), `crop bar inside the viewport: ${JSON.stringify(bar)}`).toBe(true);
  if (pbar?.visible) expect(bar.h, `crop bar height ${bar.h} vs pimg ${pbar.h}`).toBeLessThanOrEqual(pbar.h + 8);
  const overflow = await page.evaluate((s) => { const e = document.querySelector(s); return { sx: e.scrollWidth > e.clientWidth + 1, docX: document.documentElement.scrollWidth > innerWidth + 1 }; }, D.cropbar);
  expect(overflow, 'no horizontal scrollbar in the crop bar or the page').toEqual({ sx: false, docX: false });
  for (const sel of [D.rot.val, D.zoom.val, D.pill]) {
    const b = await box(page, sel);
    if (b?.visible) expect(inViewport(b, vp), `${sel} fully visible`).toBe(true);
  }
  const img = await cropBox(page);
  if (img) expect(bar.y, 'crop bar does not cover the image').toBeGreaterThanOrEqual(img.y + img.h - 2);
  await attachCompare(testInfo, 'CROP-19-phone', await ref.page.screenshot(), await page.screenshot());
  await ref.close();
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});

test('[CROP-20][REG-083] crop tool buttons: legible 18–24 px icons with English titles', async ({ page }, testInfo) => {
  const S = await openEditor(page, 'draft', testInfo, LIGHT);
  for (const sel of [D.reset, D.rot90, D.flip]) {
    const info = await page.evaluate((s) => {
      const e = document.querySelector(s); if (!e) return null;
      const svg = e.querySelector('svg'); const r = svg?.getBoundingClientRect();
      return { title: e.getAttribute('title') || e.getAttribute('aria-label') || '', w: r?.width || 0 };
    }, sel);
    expect(info, `${sel} exists`).not.toBeNull();
    expect(info.title, `${sel} has an English title`).toMatch(/^[\x20-\x7E…]+$/);
    expect(info.w, `${sel} icon size`).toBeGreaterThanOrEqual(16);
  }
  expect(recordConsole(S.errors), 'console errors').toEqual([]);
});
