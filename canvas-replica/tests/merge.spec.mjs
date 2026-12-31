import { recordConsole } from '../lib/console.mjs';
// Merge region: 2–9 selected pictures, layouts, merge settings, background, merged frame on the canvas.
// Spec: spec/merge.md. Regression rows: REG-017 018 026 027 029 038 041 042 045.
// Fixtures: dark-800x1200 + mid-900x900 (distinct colours, so each picture is found by its pixels).
// Real input only; PANEL_SUT=pimg runs every assertion against pimg as a sanity check.
import { test, expect } from '@playwright/test';
import { isTouch } from '../lib/input.mjs';
import { attachCompare } from '../lib/compare.mjs';
import * as H from './helpers/panel.mjs';
import * as M from './helpers/merge.mjs';

test.setTimeout(240_000);
const { SUT, gate, NARROW } = H;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const PAIR = ['dark-800x1200.png', 'mid-900x900.png'];
const NINE = Array.from({ length: 9 }, (_, i) => PAIR[i % 2]);

async function both(browser, page, testInfo, setup) {
  const ref = SUT === 'pimg' ? Promise.resolve(null) : (async () => {
    const ctx = await browser.newContext({ ...testInfo.project.use });
    const pp = await ctx.newPage();
    try { await setup(pp, 'pimg'); return { ctx, page: pp }; } catch (e) {
      testInfo.annotations.push({ type: 'compare', description: 'pimg side failed: ' + String(e.message || e).slice(0, 200) });
      await ctx.close(); return null;
    }
  })();
  const [o, r] = await Promise.all([setup(page, SUT), ref]);
  return { o, ref: r };
}
async function compare(testInfo, name, ref, draftBuf, refSteps) {
  if (!ref) return;
  try { if (refSteps) await refSteps(ref.page, 'pimg'); const b = await ref.page.screenshot({ scale: 'css' }); await attachCompare(testInfo, name, b, draftBuf); }
  catch (e) { testInfo.annotations.push({ type: 'compare', description: 'pimg compare failed: ' + String(e.message || e).slice(0, 160) }); }
  finally { await ref.ctx.close(); }
}
const merge = (page, testInfo, site = SUT, opts = {}) => H.setupMerge(page, testInfo, site, { images: PAIR, ...opts });
const out = (page, site = SUT) => H.outputSize(page, site);
/** Output size once it has settled (the draft updates its Output line after a debounce). */
async function outNow(page, testInfo, site = SUT) {
  await H.ensurePanel(page, testInfo, site);
  let a = await out(page, site);
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(400); const b = await out(page, site); if (JSON.stringify(a) === JSON.stringify(b)) return b; a = b; }
  return a;
}
async function pickBg(page, testInfo, site, label) {
  await H.ensurePanel(page, testInfo, site);
  await H.pressBtn(page, testInfo, H.S(site).panel, new RegExp('^' + label + '$', 'i'));
  await page.waitForTimeout(400);
}
async function segPress(page, testInfo, site, name, t) {
  await H.ensurePanel(page, testInfo, site);
  const s = await M.segInfo(page, site, name);
  const b = s && s.find((x) => x.t === t);
  if (!b) throw new Error(`no ${name} / ${t}`);
  await H.installReveal(page);
  await H.pressBtn(page, testInfo, H.S(site).panel, new RegExp('^' + t + '$'));
  await page.waitForTimeout(600);
}
const canvasLike = (r, g, b) => !H.isWhite(r, g, b) && !H.isDark(r, g, b) && !H.isCheckerTone(r, g, b);

// ---------------------------------------------------------------------------------------------------------------

test('[MERGE-01] selecting 2 pictures enters merge state: Merge tab, "Merge 2 images", layout buttons in pimg order', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site));
  const dock = await M.dockButtons(page, SUT);
  const names = dock.map((d) => d.t || d.label);
  const want = NARROW(testInfo) ? ['Side by side', 'Stack', 'Grid', 'Batch'] : ['Side by side', 'Stack', 'Grid', 'As placed', 'Unmerge', 'Batch'];
  const lay = names.filter((n) => want.includes(n));
  expect(lay, 'layout buttons in order').toEqual(want);
  if (NARROW(testInfo)) expect(names.filter((n) => /^(As placed|Unmerge)$/.test(n)), '≤ 720 px hides As placed / Unmerge').toEqual([]);
  const titles = Object.fromEntries(dock.filter((d) => want.includes(d.t)).map((d) => [d.t, d.title]));
  expect(titles['Side by side']).toBe('Side by side');
  expect(titles['Stack']).toBe('Stack vertically');
  expect(titles['Grid']).toBe('Grid');
  expect(titles['Batch']).toBe('Batch: resize, crop, compress or convert every selected picture');
  if (!NARROW(testInfo)) { expect(titles['As placed']).toBe('Keep as placed'); expect(titles['Unmerge']).toBe('Unmerge: spread the pictures apart'); }
  expect(dock.find((d) => d.t === 'Side by side').on, 'Side by side is the active layout').toBe(true);
  await H.ensurePanel(page, testInfo);
  expect(await M.mergeHeading(page, SUT)).toBe(2);
  await compare(testInfo, 'MERGE-01-merge-row', ref, await H.shot(page), (pp, s) => H.ensurePanel(pp, testInfo, s));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-02] 9 pictures: "Merge 9 images", one merged frame around all nine', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site, { images: NINE }));
  await H.ensurePanel(page, testInfo);
  expect(await M.mergeHeading(page, SUT)).toBe(9);
  const g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  expect(u, 'pictures on the canvas').toBeTruthy();
  const runs = H.colRuns(g.p, (r, gg, b) => H.isDark(r, gg, b) || H.isMid(r, gg, b) || H.isAccent(r, gg, b), { x: u.x, y: u.y + u.h * 0.3, w: u.w, h: u.h * 0.4 }, 4);
  expect(runs.length, 'one continuous strip (side by side, gap 0)').toBe(1);
  await compare(testInfo, 'MERGE-02-nine', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-03] Side by side: equal heights (shrink to smallest), tops aligned, touching (Gap 0), output 1500 × 900', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  expect(await outNow(page, testInfo), 'Output line').toMatchObject({ w: 1500, h: 900 });
  const g = await M.geometry(page, testInfo, SUT);
  const [a, b] = g.list;
  expect(near(a.h, b.h, 3), `equal heights ${a.h} / ${b.h}`).toBe(true);
  expect(near(a.y, b.y, 3), 'tops aligned').toBe(true);
  expect(b.x - (a.x + a.w), 'pictures touch (default Gap 0)').toBeLessThanOrEqual(5);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-04] Stack: equal widths, one above the other, output 800 × 2000', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site, { layout: 'Stack' }));
  expect(await outNow(page, testInfo), 'Output line').toMatchObject({ w: 800, h: 2000 });
  const g = await M.geometry(page, testInfo, SUT);
  const [t, b] = [g.dark, g.mid].sort((p, q) => p.y - q.y);
  expect(near(t.w, b.w, 3), `equal widths ${t.w} / ${b.w}`).toBe(true);
  expect(near(t.x, b.x, 3), 'left edges aligned').toBe(true);
  expect(b.y - (t.y + t.h), 'stacked, touching').toBeLessThanOrEqual(5);
  expect(b.y - (t.y + t.h)).toBeGreaterThanOrEqual(-3);
  await compare(testInfo, 'MERGE-04-stack', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-05] Grid: Columns stepper (2) and 2×2…5×5 presets only in Grid; output 1600 × 1200', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site, { layout: 'Grid' }));
  await H.ensurePanel(page, testInfo);
  const t = await H.panelText(page);
  expect(t).toMatch(/Columns\s*−\s*2\s*\+/);
  for (const c of ['2×2', '3×3', '4×4', '5×5']) expect(t).toContain(c);
  expect(await H.findBtn(page, H.S(SUT).panel, /^Fewer columns$/), '− labelled "Fewer columns"').not.toBeNull();
  expect(await H.findBtn(page, H.S(SUT).panel, /^More columns$/), '+ labelled "More columns"').not.toBeNull();
  expect(await out(page), 'Output line').toMatchObject({ w: 1600, h: 1200 });
  await compare(testInfo, 'MERGE-05-grid', ref, await H.shot(page), (pp, s) => H.ensurePanel(pp, testInfo, s));
  await H.pickLayout(page, testInfo, SUT, 'Side by side');
  await H.ensurePanel(page, testInfo);
  expect(await H.panelText(page), 'Columns hidden outside Grid').not.toMatch(/Columns/);
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-06] As placed hides Match sizes / Align / Gap, keeps Border / Rounded corners / Labels / Background', async ({ page, browser }, testInfo) => {
  test.skip(NARROW(testInfo), 'As placed is hidden ≤ 720 px (pimg .pc-hide-s); MERGE-01 asserts it is absent there');
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site, { layout: 'As placed' }));
  const t = await H.panelText(page);
  for (const s of ['Match sizes', 'Align', 'Gap']) expect(t, `"${s}" hidden in As placed`).not.toMatch(new RegExp('^' + s + '\\b', 'm'));
  for (const s of ['Border', 'Rounded corners', 'Labels', 'Background']) expect(t, `"${s}" still shown`).toMatch(new RegExp('^' + s + '\\b', 'm'));
  await compare(testInfo, 'MERGE-06-as-placed', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-07] Unmerge spreads the pictures apart, drops the selection and says so', async ({ page }, testInfo) => {
  test.skip(NARROW(testInfo), 'Unmerge is hidden ≤ 720 px (pimg .pc-hide-s)');
  const { errors } = await merge(page, testInfo);
  const g0 = await M.geometry(page, testInfo, SUT);
  await H.pressBtn(page, testInfo, H.S(SUT).dock, /^Unmerge$/);
  let toast = '';
  for (let i = 0; i < 20 && !/Unmerged/.test(toast); i++) { await page.waitForTimeout(100); toast = await page.evaluate(() => [...document.querySelectorAll('.pc-toast, #cv-toast, [role=status]')].map((e) => e.innerText.trim()).join(' | ')); }
  expect(toast).toContain('Unmerged. Each picture can now be moved, cropped and saved on its own.');
  await page.waitForTimeout(600);
  expect(await M.mergeHeading(page, SUT), 'no longer in merge state').toBeNull();
  const g1 = await M.geometry(page, testInfo, SUT);
  const gap0 = g0.list[1].x - (g0.list[0].x + g0.list[0].w) , gap1 = g1.list[1].x - (g1.list[0].x + g1.list[0].w);
  // the view refits after unmerge, so compare the gap relative to the picture width
  expect(gap1 / g1.list[0].w, 'pictures pushed apart').toBeGreaterThan(gap0 / g0.list[0].w + 0.05);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-08] Match sizes: the four pimg options; grow → 2000 × 1200, keep → unchanged, shrink → 1500 × 900', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const s = await M.selectInfo(page, SUT, 'Match sizes');
  expect(s.options).toEqual(['Same size (shrink to smallest)', 'Same size (grow to largest)', 'Keep original sizes', 'Fill the cells (crop to one shape)']);
  expect(s.value).toBe('Same size (shrink to smallest)');
  await M.chooseOption(page, testInfo, SUT, 'Match sizes', 'Same size (grow to largest)');
  expect(await outNow(page, testInfo), 'grow to largest: heights 1200').toMatchObject({ w: 2000, h: 1200 });
  // "Keep original sizes" stops matching: the pictures keep the size they have now (L392 `if (M.match !== 'off')`)
  await M.chooseOption(page, testInfo, SUT, 'Match sizes', 'Keep original sizes');
  expect(await outNow(page, testInfo), 'keep: sizes unchanged').toMatchObject({ w: 2000, h: 1200 });
  await M.chooseOption(page, testInfo, SUT, 'Match sizes', 'Same size (shrink to smallest)');
  expect(await outNow(page, testInfo), 'shrink to smallest again').toMatchObject({ w: 1500, h: 900 });
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-09] Align Start / Center / End (Center on) moves pictures inside their grid row', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const seg = await M.segInfo(page, SUT, 'Align');
  expect(seg.map((b) => b.t)).toEqual(['Start', 'Center', 'End']);
  expect(seg.find((b) => b.on)?.t, 'Center is on by default').toBe('Center');
  // Grid, 2 columns: cells share one width (800), so the 1200-tall dark and the 800-tall mid sit in one row of different heights
  await H.pickLayout(page, testInfo, SUT, 'Grid');
  let g = await M.geometry(page, testInfo, SUT);
  expect(near(g.mid.cy, g.dark.cy, 3), 'Center: centres aligned').toBe(true);
  await segPress(page, testInfo, SUT, 'Align', 'Start');
  g = await M.geometry(page, testInfo, SUT);
  expect(near(g.mid.y, g.dark.y, 3), `Start: tops aligned (${g.mid.y} / ${g.dark.y})`).toBe(true);
  await segPress(page, testInfo, SUT, 'Align', 'End');
  g = await M.geometry(page, testInfo, SUT);
  expect(near(g.mid.y + g.mid.h, g.dark.y + g.dark.h, 3), 'End: bottoms aligned').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-10][REG-027] Gap slider drags smoothly (value label follows the thumb) and widens the merge', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const r0 = await H.rangeInfo(page, SUT, 'Gap');
  expect([r0.min, r0.max, r0.value], 'Gap range 0–120, starts at 0').toEqual([0, 120, 0]);
  const o0 = await out(page);
  const d = await H.dragRange(page, testInfo, SUT, 'Gap', 90, { steps: 18, during: async () => H.rangeInfo(page, SUT, 'Gap') });
  const mids = d.seen.map((x) => x.value);
  expect(new Set(mids).size, `value changes during the drag (${mids})`).toBe(2);
  expect(mids[0], 'thumb follows the pointer while held').toBeGreaterThan(0);
  expect(d.seen.every((x) => x.out && x.out.includes(String(x.value))), 'value label shows the live value').toBe(true);
  const v = d.after.value;
  expect(v, 'value after the drag').toBeGreaterThanOrEqual(75);
  const o1 = await out(page);
  expect(o1.w - o0.w, 'output wider by the gap (one gap between two pictures)').toBe(v);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-11][REG-017] Border on 9 pictures: ONE outer border; 200 → output +400 and a clearly thick band', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site, { images: NINE }));
  await pickBg(page, testInfo, SUT, 'White background');
  if ((await H.rangeInfo(page, SUT, 'Gap'))?.value) await M.setRange(page, testInfo, SUT, 'Gap', 0);
  const o0 = await outNow(page, testInfo);
  const r = await H.rangeInfo(page, SUT, 'Border');
  expect([r.min, r.max], 'Border range 0–200').toEqual([0, 200]);
  const v = await M.setRange(page, testInfo, SUT, 'Border', 200);
  const o1 = await outNow(page, testInfo);
  expect(o1.w - o0.w, `output width grows by 2 × border (${v})`).toBe(2 * v);
  expect(o1.h - o0.h, 'output height grows by 2 × border').toBe(2 * v);
  await M.fit(page, testInfo, SUT);
  const g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  const t = (u.w / (o1.w - 2 * v)) * v; // expected band thickness on screen
  expect(t, 'band is visible on screen').toBeGreaterThan(3);
  const band = (rect) => H.share(g.p, H.isNearWhite, rect);
  const k = Math.max(1, t * 0.75);
  expect(band({ x: u.x - k - 2, y: u.y, w: k, h: u.h }), 'left band').toBeGreaterThan(0.85);
  expect(band({ x: u.r + 2, y: u.y, w: k, h: u.h }), 'right band').toBeGreaterThan(0.85);
  expect(band({ x: u.x, y: u.y - k - 2, w: u.w, h: k }), 'top band').toBeGreaterThan(0.85);
  expect(band({ x: u.x, y: u.b + 2, w: u.w, h: Math.min(k, 30) }), 'bottom band').toBeGreaterThan(0.6);
  // no per-picture borders: no white column inside the strip
  const inner = H.colRuns(g.p, H.isNearWhite, { x: u.x + 3, y: u.y + 3, w: u.w - 6, h: u.h - 6 }, Math.round((u.h - 6) * 0.9));
  expect(inner, 'no white seams between the pictures').toEqual([]);
  await compare(testInfo, 'MERGE-11-border-white', ref, await H.shot(page), async (pp, s) => {
    await pickBg(pp, testInfo, s, 'White background'); await M.setRange(pp, testInfo, s, 'Border', 200); await M.fit(pp, testInfo, s);
  });
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-12][REG-038] Border without Rounded corners has square corners', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await pickBg(page, testInfo, SUT, 'White background');
  const v = await M.setRange(page, testInfo, SUT, 'Border', 60);
  expect((await H.rangeInfo(page, SUT, 'Rounded corners')).value, 'Rounded corners stays 0').toBe(0);
  const o1 = await outNow(page, testInfo);
  const g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  const t = (u.w / (o1.w - 2 * v)) * v;
  // the outer corner of the white band: a few px inside the corner must be white (a rounded band leaves canvas there).
  // Corners that land under a toolbar (masked grey) are skipped; at least two must be checked.
  let checked = 0;
  for (const [nm, x, y] of [['top-left', u.x - t + 3, u.y - t + 3], ['top-right', u.r + t - 3, u.y - t + 3], ['bottom-left', u.x - t + 3, u.b + t - 3], ['bottom-right', u.r + t - 3, u.b + t - 3]]) {
    const c = H.pixel(g.p, x, y);
    if (c.every((k) => k === 128)) continue;
    checked++;
    expect(H.isNearWhite(...c) || H.isAccent(...c), `${nm} corner of the border is square (pixel ${c})`).toBe(true);
  }
  expect(checked, 'corners visible on screen').toBeGreaterThanOrEqual(2);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-13][REG-018] Rounded corners round only the selected (merged) pictures, not every picture on the canvas', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'leaving one picture out of the selection needs Shift+click (desktop)');
  const { errors } = await H.setupMerge(page, testInfo, SUT, { images: ['mid-900x900.png', 'dark-800x1200.png', 'mid-900x900.png'] });
  let g = await M.geometry(page, testInfo, SUT);
  // Shift+click the dark picture: it leaves the selection, the two mid pictures stay merged
  await page.keyboard.down('Shift'); await page.mouse.click(g.dark.cx, g.dark.cy); await page.keyboard.up('Shift');
  await page.waitForTimeout(600);
  expect(await M.mergeHeading(page, SUT), 'two pictures still selected').toBe(2);
  const v = await M.setRange(page, testInfo, SUT, 'Rounded corners', 120);
  expect(v).toBeGreaterThanOrEqual(100);
  await page.mouse.move(5, 5);
  g = await M.geometry(page, testInfo, SUT);
  const mids = H.colRuns(g.p, H.isMid, { x: 0, y: g.mid.y + g.mid.h * 0.4, w: g.p.width, h: g.mid.h * 0.2 }, 3).filter((r) => r.e - r.s > 20);
  expect(mids.length, 'two mid pictures found').toBe(2);
  for (const m of mids) {
    const b = H.blob(g.p, H.isMid, { minPerLine: 3, region: { x: m.s, y: 0, w: m.e - m.s + 1, h: g.p.height } });
    const c = H.pixel(g.p, b.x + 2, b.y + 2);
    expect(H.isMid(...c), `selected picture corner is rounded (pixel ${c})`).toBe(false);
  }
  const dc = H.pixel(g.p, g.dark.x + 2, g.dark.y + 2);
  expect(H.isDark(...dc), `unselected picture keeps square corners (pixel ${dc})`).toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-14] Labels: the five pimg options; "1, 2, 3…" draws a label on every picture', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const s = await M.selectInfo(page, SUT, 'Labels');
  expect(s.options).toEqual(['No labels', '1, 2, 3…', 'A, B, C…', 'Before / After', 'File names']);
  expect(s.value).toBe('No labels');
  const g0 = await M.geometry(page, testInfo, SUT);
  await H.ensurePanel(page, testInfo);
  await M.chooseOption(page, testInfo, SUT, 'Labels', '1, 2, 3…');
  const g1 = await M.geometry(page, testInfo, SUT);
  // pimg draws each label as a dark pill with white text in the picture's bottom-left corner (L2674-L2681)
  const corner = (r) => ({ x: r.x + 2, y: r.y + r.h * 0.7, w: r.w * 0.45, h: r.h * 0.3 - 2 });
  for (const k of ['dark', 'mid']) {
    const before = H.share(g0.p, H.isNearWhite, corner(g0[k])), after = H.share(g1.p, H.isNearWhite, corner(g0[k]));
    expect(after - before, `white label text drawn on the ${k} picture (${before.toFixed(4)} → ${after.toFixed(4)})`).toBeGreaterThan(H.NARROW(testInfo) ? 0.0003 : 0.002); // phone: the label is ~10 px tall
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-15] Overlay: tooltip as pimg; stacks the pictures centred on the biggest one', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const b = await H.findBtn(page, H.S(SUT).panel, /^Overlay \(one on top of another\)$/);
  expect(b, 'Overlay button').not.toBeNull();
  expect(b.title).toBe('Puts the selected pictures on top of each other, centered. Then select one to change its opacity or size');
  await H.pressBtn(page, testInfo, H.S(SUT).panel, /^Overlay \(one on top of another\)$/);
  let toast = '';
  for (let i = 0; i < 20 && !/Stacked/.test(toast); i++) { await page.waitForTimeout(100); toast = await page.evaluate(() => [...document.querySelectorAll('.pc-toast, #cv-toast, [role=status]')].map((e) => e.innerText.trim()).join(' | ')); }
  expect(toast).toContain('Stacked on top of each other. Click one picture to change its opacity or size.');
  await page.waitForTimeout(500);
  const g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  // the dark (1200 tall) picture is the biggest; the mid one sits centred on it
  expect(near(g.mid.cx, g.dark.cx, 6) && near(g.mid.cy, g.dark.cy, 6), 'centres coincide').toBe(true);
  expect(near(u.w, Math.max(g.dark.w, g.mid.w), 6), 'one on top of another (no side-by-side spread)').toBe(true);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-16][REG-026] Background swatches change the merged picture background, not the canvas', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site));
  await H.ensurePanel(page, testInfo);
  const sw = await M.swatches(page, SUT);
  expect(sw.map((s) => s.title)).toEqual(['Transparent', 'White', 'Black', 'Pink', 'Mint', 'Butter', 'Custom color']);
  expect(sw.slice(0, 6).map((s) => s.label)).toEqual(['Transparent background', 'White background', 'Black background', 'Pink background', 'Mint background', 'Butter background']);
  expect(sw[0].on, 'Transparent is on by default').toBe(true);
  expect(sw.every((s) => near(s.w, 30, 4) && near(s.h, 30, 4)), 'round 30 px swatches').toBe(true);
  await M.setRange(page, testInfo, SUT, 'Gap', 80);
  const g0 = await M.geometry(page, testInfo, SUT);
  const gapRect = { x: g0.list[0].r + 3, y: g0.list[0].y + g0.list[0].h * 0.2, w: g0.list[1].x - g0.list[0].r - 6, h: g0.list[0].h * 0.6 };
  const { width: W, height: Hh } = testInfo.project.use.viewport;
  const far = { x: Math.max(4, g0.list[0].x - 60), y: Math.min(Hh * 0.5, g0.list[0].y + 10), w: 30, h: 30 };
  const farC0 = H.pixel(g0.p, far.x + 15, far.y + 15);
  await pickBg(page, testInfo, SUT, 'Black background');
  const g1 = await M.geometry(page, testInfo, SUT);
  expect(gapRect.w, 'gap between the pictures is visible').toBeGreaterThan(3);
  expect(H.share(g1.p, (r, g, b) => r < 30 && g < 30 && b < 30, gapRect), 'gap shows the black background').toBeGreaterThan(0.85);
  const farC1 = H.pixel(g1.p, far.x + 15, far.y + 15);
  expect(Math.abs(farC1[0] - farC0[0]) + Math.abs(farC1[1] - farC0[1]) + Math.abs(farC1[2] - farC0[2]), `canvas outside the merge unchanged (${farC0} → ${farC1})`).toBeLessThan(24);
  await H.ensurePanel(page, testInfo);
  const on = (await M.swatches(page, SUT)).filter((s) => s.on).map((s) => s.title);
  expect(on, 'Black is now the active swatch').toEqual(['Black']);
  await compare(testInfo, 'MERGE-16-bg-black', ref, await H.shot(page), async (pp, s) => { await M.setRange(pp, testInfo, s, 'Gap', 80); await pickBg(pp, testInfo, s, 'Black background'); });
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-17] custom background colour: rainbow swatch "Custom color" with a colour input (#C9D7FF)', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await H.ensurePanel(page, testInfo);
  const r = await page.evaluate(([ps]) => {
    const p = document.querySelector(ps);
    const c = [...p.querySelectorAll('button, label')].find((e) => e.getClientRects().length && /^Custom colou?r$/.test(e.getAttribute('data-tip') || e.getAttribute('title') || ''));
    if (!c) return null;
    const inp = c.querySelector('input[type=color]') || p.querySelector('input[type=color][data-k=bgpick], #cv-bgcolor');
    const bg = getComputedStyle(c).backgroundImage + ' ' + getComputedStyle(c.querySelector('span') || c).backgroundImage;
    return { input: !!inp, value: inp && inp.value.toLowerCase(), conic: /gradient/.test(bg) };
  }, [H.S(SUT).panel]);
  expect(r, 'Custom color swatch').not.toBeNull();
  expect(r.conic, 'rainbow (gradient) swatch').toBe(true);
  expect(r.input, 'colour input behind it').toBe(true);
  expect(r.value).toBe('#c9d7ff');
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-18] "Merged: W × H px" pill under the merged frame matches the Output size', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  const o1 = await outNow(page, testInfo);
  const g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  // a DOM pill (draft) must read exactly like pimg's canvas pill
  const dom = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getClientRects().length && e.children.length === 0 && /\d+\s*×\s*\d+\s*px/.test(e.innerText || '') && !e.closest('.pc-panel, #cv-rightpanel')).map((e) => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim(), y: r.y, cx: r.x + r.width / 2 }; }));
  const pill = dom.find((d) => d.y > u.b - 4 && d.y < u.b + 80 && Math.abs(d.cx - u.cx) < 60);
  if (pill || SUT !== 'pimg') {
    expect(pill, `size pill under the merged frame (DOM candidates: ${JSON.stringify(dom.map((d) => d.t))})`).toBeTruthy();
    expect(pill.t).toBe(`Merged: ${o1.w} × ${o1.h} px`);
  } else {
    // pimg draws it on the canvas: an ink (#2D2445) pill centred under the frame
    const ink = H.blob(g.p, (r, gg, b) => Math.abs(r - 45) < 20 && Math.abs(gg - 36) < 20 && Math.abs(b - 69) < 22, { minPerLine: 3, region: { x: u.cx - 120, y: u.b + 2, w: 240, h: 50 } });
    expect(ink && near(ink.cx, u.cx, 12), 'ink pill centred under the frame').toBe(true);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-19][REG-045] transparent merge shows a visible checker at default zoom; border band is not black', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site));
  await M.setRange(page, testInfo, SUT, 'Gap', 80);
  const v = await M.setRange(page, testInfo, SUT, 'Border', 60);
  const g = await M.geometry(page, testInfo, SUT);
  const gapRect = { x: g.list[0].r + 3, y: g.list[0].y + g.list[0].h * 0.2, w: g.list[1].x - g.list[0].r - 6, h: g.list[0].h * 0.6 };
  expect(gapRect.w, 'gap visible').toBeGreaterThan(3);
  const w = H.share(g.p, H.isNearWhite, gapRect), c = H.share(g.p, H.isCheckerTone, gapRect);
  expect(w, `checker light squares (${w.toFixed(2)})`).toBeGreaterThan(0.2);
  expect(c, `checker tinted squares (${c.toFixed(2)})`).toBeGreaterThan(0.2);
  const u = M.union(g.dark, g.mid);
  const t = (u.w / ((await outNow(page, testInfo)).w - 2 * v)) * v;
  const g2 = await M.geometry(page, testInfo, SUT);
  const bandRect = { x: u.x, y: u.y - t * 0.8, w: u.w, h: t * 0.6 };
  expect(H.share(g2.p, H.isDark, bandRect), 'border band is not black').toBeLessThan(0.05);
  expect(H.share(g2.p, H.isCheckerTone, bandRect), 'border band shows the checker too').toBeGreaterThan(0.15);
  await compare(testInfo, 'MERGE-19-checker', ref, await H.shot(page), async (pp, s) => { await M.setRange(pp, testInfo, s, 'Gap', 80); await M.setRange(pp, testInfo, s, 'Border', 60); await M.geometry(pp, testInfo, s); });
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-20][REG-042] dragging the merged group by its empty area: no white / black box left behind, checker moves with it', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => merge(p, testInfo, site));
  await M.setRange(page, testInfo, SUT, 'Gap', 100);
  const g0 = await M.geometry(page, testInfo, SUT);
  const [a, b] = g0.list;
  const u0 = M.union(a, b);
  const sx = (a.r + b.x) / 2, sy = a.y + a.h / 2;
  const { width: W } = testInfo.project.use.viewport;
  const dx = -Math.round(Math.min(u0.w * 0.45, Math.max(40, u0.x - 20))), dy = 30;
  const probe = async () => {
    const p = await H.grab(page);
    const vac = { x: u0.r + dx + 6, y: u0.y + dy + 6, w: -dx - 12, h: u0.h - 12 }; // strip the group left (right part of its old place)
    return { p, white: H.share(p, H.isWhite, vac), dark: H.share(p, H.isDark, vac), checker: H.share(p, H.isCheckerTone, vac), vac };
  };
  const during = await H.dragPointer(page, testInfo, sx, sy, sx + dx, sy + dy, { steps: 16, during: probe });
  const after = await probe();
  for (const [k, s] of [['during the drag', during], ['after the drop', after]]) {
    expect(s.white, `${k}: no white box at the old place (${s.white.toFixed(2)})`).toBeLessThan(0.15);
    expect(s.dark, `${k}: no black box at the old place`).toBeLessThan(0.05);
    expect(s.checker, `${k}: the checker did not stay behind`).toBeLessThan(0.15);
  }
  const g1 = H.pictures(after.p);
  const u1 = M.union(g1.dark, g1.mid);
  const tol = isTouch(testInfo) ? 16 : 8; // touch: the browser's touch slop eats the first ~10 px
  expect(near(u1.x - u0.x, dx, tol) && near(u1.y - u0.y, dy, tol), `group moved by (${dx}, ${dy}) → (${u1.x - u0.x}, ${u1.y - u0.y})`).toBe(true);
  const gap1 = { x: g1.list[0].r + 3, y: g1.list[0].y + g1.list[0].h * 0.2, w: g1.list[1].x - g1.list[0].r - 6, h: g1.list[0].h * 0.6 };
  expect(H.share(after.p, H.isCheckerTone, gap1), 'checker moved with the group').toBeGreaterThan(0.2);
  await compare(testInfo, 'MERGE-20-dragged', ref, await H.shot(page), async (pp, s) => {
    await M.setRange(pp, testInfo, s, 'Gap', 100); const q = await M.geometry(pp, testInfo, s); const [qa, qb] = q.list;
    const x = (qa.r + qb.x) / 2, y = qa.y + qa.h / 2; await H.dragPointer(pp, testInfo, x, y, x + dx, y + dy, { steps: 16 });
  });
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[MERGE-21][REG-029] multi-selection style: solid accent frame on every picture, dashed accent frame around the merge', async ({ page }, testInfo) => {
  const { errors } = await merge(page, testInfo);
  await M.setRange(page, testInfo, SUT, 'Gap', 80);
  const v = await M.setRange(page, testInfo, SUT, 'Border', 80);
  const o1 = await outNow(page, testInfo);
  const g = await M.geometry(page, testInfo, SUT);
  const rowShare = (y, x0, x1) => H.share(g.p, H.isAccent, { x: x0, y, w: x1 - x0, h: 1 });
  const best = (y0, y1, x0, x1) => { let m = 0; for (let y = Math.round(y0); y <= y1; y++) m = Math.max(m, rowShare(y, x0, x1)); return m; };
  for (const k of ['dark', 'mid']) {
    const r = g[k];
    expect(best(r.y - 4, r.y + 2, r.x + 4, r.r - 4), `solid accent frame on the ${k} picture`).toBeGreaterThan(0.85);
  }
  const u = M.union(g.dark, g.mid);
  const t = (u.w / (o1.w - 2 * v)) * v;
  // dashed: a row near the outer edge of the border band that is partly (not fully) accent
  let dashed = 0;
  for (let y = Math.round(u.y - t - 4); y <= u.y - t + 4; y++) { const s = rowShare(y, u.x, u.r); if (s > 0.25 && s < 0.85) dashed = Math.max(dashed, s); }
  expect(dashed, 'dashed accent frame along the outer edge of the merge').toBeGreaterThan(0.25);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[MERGE-22][REG-041] marquee over several pictures enters merge state automatically', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'on touch an empty-canvas drag pans (pimg L1115); marquee is a mouse gesture');
  const { errors } = await H.open(page, SUT, { images: PAIR });
  await page.mouse.move(6, 450); await page.keyboard.press('v');
  await H.deselect(page, testInfo);
  let g = await M.geometry(page, testInfo, SUT);
  const u = M.union(g.dark, g.mid);
  expect(u, 'pictures visible').toBeTruthy();
  const x0 = Math.max(90, u.x - 30), y0 = Math.max(90, u.y - 30);
  await H.dragPointer(page, testInfo, x0, y0, u.r + 15, u.b + 15, { steps: 20 });
  await page.waitForTimeout(600);
  expect(await M.mergeHeading(page, SUT), 'panel shows "Merge 2 images"').toBe(2);
  const dock = (await M.dockButtons(page, SUT)).map((d) => d.t);
  expect(dock, 'merge layouts in the dock').toEqual(expect.arrayContaining(['Side by side', 'Stack', 'Grid']));
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});
