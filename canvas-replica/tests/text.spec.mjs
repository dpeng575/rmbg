import { recordConsole } from '../lib/console.mjs';
// Text region: left-toolbar T button, text objects, the text dock group, the right-panel text editor.
// Spec: spec/text.md. Every draft-side test ends with the zero-console-error gate.
import { test, expect } from '@playwright/test';
import { attachCompare, pixelShare } from '../lib/compare.mjs';
import { cursorAt } from '../lib/input.mjs';
import * as H from './helpers/text.mjs';

const { isTouch } = H;
const small = (testInfo) => testInfo.project.use.viewport.width < 720;

async function draftOnly(page) { return { ...(await H.open(page, H.DRAFT_SITE)), page }; }

/** Open the text editor panel the way a user does on this width (phones: "Text settings" in the dock). */
async function openPanel(S, testInfo) {
  if (small(testInfo) && !(await H.visible(S.page, S.a.panel))) await H.press(S.page, S.a.settings, testInfo);
  await S.page.waitForTimeout(300);
}
async function scrollTo(S, sel) {
  // keeps the control inside the scrolling panel's viewport (layout only, not an input event)
  await S.page.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
  await S.page.waitForTimeout(150);
}
async function pressCtl(S, sel, testInfo) { await scrollTo(S, sel); await H.press(S.page, sel, testInfo); await S.page.waitForTimeout(200); }

/** Drag a range input's thumb to `frac` of its track with real input. */
async function dragRange(S, sel, frac, testInfo) {
  await scrollTo(S, sel);
  const r = await H.box(S.page, sel);
  const { min, max, value } = await S.page.evaluate((q) => { const e = document.querySelector(q); return { min: +e.min, max: +e.max, value: +e.value }; }, sel);
  const thumb = 8; // thumb half-width: the track runs from x+8 to x+w-8 in both apps
  const xAt = (f) => r.x + thumb + (r.w - thumb * 2) * f;
  const x0 = xAt((value - min) / (max - min)), x1 = xAt(frac);
  if (isTouch(testInfo)) await H.dragCorner(S, testInfo, { x: x0, y: r.cy }, { x: x1, y: r.cy });
  else { await S.page.mouse.move(x0, r.cy); await S.page.mouse.down(); await S.page.mouse.move(x1, r.cy, { steps: 10 }); await S.page.mouse.up(); await S.page.waitForTimeout(300); }
}

/** Accent pixels of the selection frame: pimg pink, draft blue (deviations.md D1). */
const ACCENT = (r, g, b) => (r > 200 && g < 140 && b > 90 && b < 200) || (b > 180 && r < 110 && g < 170);

// ---------------------------------------------------------------------------------------------------------
// Controls

test('[TEXT-01] left toolbar T button: placed after New board, tooltip "Add text (T)"', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  const railOrder = (S) => S.page.evaluate((rail) => [...document.querySelector(rail).children].map((e) => e.tagName === 'SPAN' || /sep/.test(e.className) ? '|' : (e.getAttribute('aria-label') || '').split(' (')[0]), S.a.rail);
  const po = await railOrder(P), dor = await railOrder(D);
  const idx = (o) => o.indexOf('Add text');
  expect(po[idx(po) - 1]).toBe('New board');
  expect(po[idx(po) + 1]).toBe('|');
  expect(dor[idx(dor) - 1], 'draft: T sits right after New board').toBe('New board');
  expect(dor[idx(dor) + 1], 'draft: separator follows T').toBe('|');
  expect(await D.page.getAttribute(D.a.railText, 'data-tip')).toBe('Add text (T)');
  if (!isTouch(testInfo)) {
    const b = await H.box(D.page, D.a.railText);
    await D.page.mouse.move(b.cx, b.cy); await D.page.waitForTimeout(700);
    const tip = await D.page.evaluate((t) => { const e = document.querySelector(t); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { text: e.textContent.trim(), kbd: (e.querySelector('kbd')?.textContent || '').trim(), x: r.x }; }, D.a.tip);
    expect(tip, 'draft: hover tooltip shows').not.toBeNull();
    expect(tip.text.startsWith('Add text')).toBe(true);
    expect(tip.x, 'tooltip sits to the right of the rail').toBeGreaterThan(b.x + b.w);
    expect(tip.kbd, 'pimg shows the shortcut as a key chip: "Add text" + [T]').toBe('T');
  }
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-02][REG-051] text dock group: same buttons in the same order as pimg, separator before Copy', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  await H.textSelected(P, testInfo); await H.textSelected(D, testInfo);
  const pl = await H.dockLabels(P.page, P.a), dl = await H.dockLabels(D.page, D.a);
  const norm = (l) => l.map((s) => s.replace(/Save$/, '').replace(/\s*Save$/, '').trim());
  expect(norm(pl)).toEqual(small(testInfo)
    ? ['Edit text', 'Duplicate', 'Delete', 'Copy image', 'Download', 'Text settings']
    : ['Edit text', 'Duplicate', 'Bring to front', 'Delete', 'Copy image', 'Download']);
  const sepAfterDelete = (S) => S.page.evaluate((d) => { const n = document.querySelector(d)?.nextElementSibling; if (!n) return false; const r = n.getBoundingClientRect(); return n.tagName !== 'BUTTON' && r.width <= 3 && r.height > 10; }, S.a.del);
  expect(await sepAfterDelete(P)).toBe(true);
  await attachCompare(testInfo, 'TEXT-02-text-selected', await H.shot(P.page), await H.shot(D.page));
  expect(norm(dl), 'draft dock buttons').toEqual(norm(pl));
  expect(await sepAfterDelete(D), 'draft: vertical separator between Delete and Copy').toBe(true);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-03][REG-051] text dock tooltips match pimg exactly', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  const tips = await page.evaluate((a) => ['dup', 'front', 'del', 'copy', 'settings'].map((k) => document.querySelector(a[k])?.getAttribute('data-tip')), H.plain(D.a));
  expect(tips).toEqual(['Duplicate (Ctrl+D)', 'Bring to front', 'Delete (Del)', 'Copy image to clipboard (Ctrl+C)', 'Text settings']);
  // the Download pill carries its label and a "Save" caption; Edit text is a labelled pill
  expect(await H.txt(page, D.a.edit)).toContain('Edit text');
  expect(await H.txt(page, D.a.download)).toMatch(/Download/);
  expect(await H.txt(page, D.a.download), 'pimg pill shows a small "Save" caption under the icon').toMatch(/Save/);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-04][REG-050] text editor: style controls on top, export settings below; no tabs, no batch', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  for (const S of [P, D]) { await H.textSelected(S, testInfo); await openPanel(S, testInfo); }
  const layout = (S) => S.page.evaluate((a) => {
    const vis = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' && !e.closest('[hidden]'); };
    const top = (s) => document.querySelector(s)?.getBoundingClientRect().top ?? null;
    return { tabs: vis(a.tabs), batch: vis(a.batch), text: vis(a.textSec), out: vis(a.exportSec), textTop: top(a.textSec), outTop: top(a.exportSec), heading: (document.querySelector(a.heading)?.textContent || '').trim() };
  }, H.plain(S.a));
  const p = await layout(P), d = await layout(D);
  expect(p).toMatchObject({ tabs: false, batch: false, text: true, out: true, heading: 'Text' });
  expect(p.textTop).toBeLessThan(p.outTop);
  await attachCompare(testInfo, 'TEXT-04-text-panel', await H.shot(P.page), await H.shot(D.page));
  expect(d, 'draft text editor sections').toMatchObject({ tabs: false, batch: false, text: true, out: true, heading: 'Text' });
  expect(d.textTop, 'draft: text styles above export').toBeLessThan(d.outTop);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-05] text editor controls: same set and order as pimg, nothing extra', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  for (const S of [P, D]) { await H.textSelected(S, testInfo); await openPanel(S, testInfo); }
  const controls = (S) => S.page.evaluate((sec) => [...document.querySelector(sec).querySelectorAll('textarea,select,input,button')]
    .filter((e) => getComputedStyle(e).display !== 'none' && !e.closest('[hidden]'))
    .map((e) => e.getAttribute('aria-label') || e.getAttribute('title') || e.getAttribute('data-tip') || (e.closest('label')?.textContent || e.textContent || '').trim()), S.a.textSec);
  const pc = await controls(P), dc = await controls(D);
  expect(pc).toEqual(['Text', 'Font', 'Font size', 'Regular', 'Bold', 'Heavy', 'Italic', 'Align left', 'Center', 'Align right',
    'Ink', 'White', 'Pink', 'Mint', 'Blue', 'Orange', 'Custom color', 'Line height', 'Letter spacing', 'Outline width', 'Outline color', 'Shadow', 'Label background', 'Label color']);
  expect(dc, 'draft text controls (in order)').toEqual(pc);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-06] font list: Rounded, Sans, Serif, Poster, Handwritten, Mono; default Rounded; changing it redraws', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const opts = await page.evaluate((s) => [...document.querySelector(s).options].map((o) => `${o.value}:${o.textContent.trim()}`), D.a.font);
  expect(opts).toEqual(['rounded:Rounded', 'sans:Sans', 'serif:Serif', 'poster:Poster', 'hand:Handwritten', 'mono:Mono']);
  expect(await H.val(page, D.a.font)).toBe('rounded');
  if (!isTouch(testInfo)) {
    await H.press(page, D.a.font, testInfo); // opens the native list
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    expect(await H.val(page, D.a.font), 'keyboard pick in the native list').toBe('serif');
  }
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-07] size box: px value, 4–2000, typing a size + Enter resizes the text', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const attrs = await page.evaluate((s) => { const e = document.querySelector(s); return { min: e.min, max: e.max, step: e.step, unit: (e.parentElement.textContent || '').trim() }; }, D.a.size);
  expect(attrs).toEqual({ min: '4', max: '2000', step: '1', unit: 'px' });
  const v0 = +(await H.val(page, D.a.size));
  expect(v0).toBeGreaterThanOrEqual(24);
  const w0 = (await H.textBox(D)).w;
  await scrollTo(D, D.a.size);
  await H.press(page, D.a.size, testInfo);
  await page.keyboard.press('Control+A'); await page.keyboard.type(String(v0 * 2)); await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  if (await H.activeIs(page, D.a.size)) { await page.keyboard.press('Tab'); await page.waitForTimeout(300); } // change fires on commit either way
  const w1 = (await H.textBox(D)).w;
  expect(w1 / w0, 'text roughly doubles in width').toBeGreaterThan(1.6);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-08] weight: Regular / Bold / Heavy segment, default (800) has none lit, click lights one', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const litNow = async () => { const r = []; for (const v of ['400', '700', '900']) if (await H.hasOn(page, D.a.weight(v), D.a.on)) r.push(v); return r; };
  expect(await litNow(), 'pimg default weight is 800, which is none of the three').toEqual([]);
  await pressCtl(D, D.a.weight('700'), testInfo);
  expect(await litNow()).toEqual(['700']);
  await pressCtl(D, D.a.weight('400'), testInfo);
  expect(await litNow()).toEqual(['400']);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-09] italic toggle: 38×38 "I" button, on = ink fill with white glyph', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const st = () => page.evaluate((s) => { const e = document.querySelector(s); const c = getComputedStyle(e), r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), bg: c.backgroundColor, color: c.color }; }, D.a.italic);
  const s0 = await st();
  expect([s0.w, s0.h]).toEqual([38, 38]);
  await pressCtl(D, D.a.italic, testInfo);
  expect(await H.hasOn(page, D.a.italic, D.a.on)).toBe(true);
  const s1 = await st();
  expect(s1.bg).toBe('rgb(45, 36, 69)');
  expect(s1.color).toBe('rgb(255, 255, 255)');
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-10] alignment: Align left / Center / Align right, default Center, switching keeps the box centre', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const titles = await page.evaluate((a) => ['left', 'center', 'right'].map((v) => document.querySelector(a.replace('V', v))?.getAttribute('aria-label')), D.a.align('V'));
  expect(titles).toEqual(['Align left', 'Center', 'Align right']);
  expect(await H.hasOn(page, D.a.align('center'), D.a.on)).toBe(true);
  // two lines so alignment is visible
  await pressCtl(D, D.a.ta, testInfo);
  await page.keyboard.press('Control+A'); await page.keyboard.type('Hello'); await page.keyboard.press('Enter'); await page.keyboard.type('a much longer line');
  await page.waitForTimeout(400);
  const before = await H.textBox(D);
  await pressCtl(D, D.a.align('left'), testInfo);
  expect(await H.hasOn(page, D.a.align('left'), D.a.on)).toBe(true);
  expect(await H.hasOn(page, D.a.align('center'), D.a.on)).toBe(false);
  const after = await H.textBox(D);
  expect(Math.abs(after.cx - before.cx), 'box stays centred on the same point (pimg set(align, v, "center"))').toBeLessThan(6);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-11] colour swatches: Ink, White, Pink, Mint, Blue, Orange + custom; Pink recolours the text', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const names = await page.evaluate((sec) => [...document.querySelectorAll(sec + ' [data-tc]')].map((b) => `${b.getAttribute('title')}:${b.getAttribute('data-tc').toLowerCase()}`), D.a.textSec);
  expect(names).toEqual(['Ink:#2d2445', 'White:#ffffff', 'Pink:#ff5c8a', 'Mint:#2bb894', 'Blue:#3b82f6', 'Orange:#f59e0b']);
  expect(await H.hasOn(page, D.a.swatch('#2D2445'), D.a.on)).toBe(true);
  const tb = await H.textBox(D);
  await pressCtl(D, D.a.swatch('#FF5C8A'), testInfo);
  expect(await H.hasOn(page, D.a.swatch('#FF5C8A'), D.a.on)).toBe(true);
  const buf = await page.screenshot();
  const dpr = await page.evaluate(() => devicePixelRatio);
  const pink = pixelShare(buf, (r, g, b) => Math.abs(r - 255) < 30 && Math.abs(g - 92) < 35 && Math.abs(b - 138) < 35, { x: tb.x * dpr, y: tb.y * dpr, width: tb.w * dpr, height: tb.h * 0.7 * dpr });
  expect(pink, 'text glyphs are pink (content colour, not brand: D1 does not apply)').toBeGreaterThan(0.08);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-12] line height / letter spacing / outline sliders: ranges, value labels, dragging letter spacing widens text', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  const r = await page.evaluate((a) => [a.lh, a.ls, a.stroke].map((s) => { const e = document.querySelector(s); return `${e.min}..${e.max}/${e.step}=${e.value}`; }), H.plain(D.a));
  expect(r).toEqual(['0.8..2.5/0.05=1.25', '-10..60/1=0', '0..30/1=0']);
  expect([await H.txt(page, D.a.lhOut), await H.txt(page, D.a.lsOut), await H.txt(page, D.a.strokeOut)]).toEqual(['1.25', '0 px', '0 px']);
  await H.tapEmpty(D, testInfo); // measure without the size pill
  const w0 = (await H.textBox(D)).w;
  await H.selectText(D, testInfo); await openPanel(D, testInfo);
  await dragRange(D, D.a.ls, 0.4, testInfo);
  const out = await H.txt(page, D.a.lsOut);
  expect(out).toMatch(/^\d+ px$/);
  expect(parseInt(out, 10)).toBeGreaterThan(10);
  await H.tapEmpty(D, testInfo);
  const w1 = (await H.textBox(D)).w;
  expect(w1, 'letter spacing widens the text').toBeGreaterThan(w0 + 40);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-13] outline, Shadow and Label background: ticking Label background paints the label colour behind the text', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo); await openPanel(D, testInfo);
  expect(await H.val(page, D.a.bgColor)).toBe('#ffe3ea');
  expect(await H.val(page, D.a.strokeColor)).toBe('#ffffff');
  await pressCtl(D, D.a.shadow, testInfo);
  expect(await page.isChecked(D.a.shadow)).toBe(true);
  await pressCtl(D, D.a.bg, testInfo);
  expect(await page.isChecked(D.a.bg)).toBe(true);
  await H.tapEmpty(D, testInfo);
  const tb = await H.textBox(D);
  const dpr = await page.evaluate(() => devicePixelRatio);
  const buf = await page.screenshot();
  const label = pixelShare(buf, (r, g, b) => Math.abs(r - 255) < 8 && Math.abs(g - 227) < 10 && Math.abs(b - 234) < 10, { x: (tb.x - 30) * dpr, y: (tb.y - 20) * dpr, width: (tb.w + 60) * dpr, height: (tb.h + 40) * dpr });
  expect(label, 'label background #FFE3EA drawn around the text').toBeGreaterThan(0.2);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------
// Interactions

test('[TEXT-14] T button adds "Your text" centred in the free canvas area, selected, editor open with the text selected', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  await H.addText(P, testInfo); await H.addText(D, testInfo);
  const p = await H.taSelection(P.page, P.a.ta);
  expect(p).toEqual({ focused: true, value: 'Your text', start: 0, end: 9 });
  expect(await H.isTextState(P)).toBe(true);
  expect(await H.visible(P.page, P.a.panel)).toBe(true);
  await attachCompare(testInfo, 'TEXT-14-text-new', await H.shot(P.page), await H.shot(D.page));
  expect(await H.isTextState(D), 'draft: new text is selected (text dock group)').toBe(true);
  expect(await H.visible(D.page, D.a.panel), 'draft: text editor open (phones: as a sheet)').toBe(true);
  expect(await H.val(D.page, D.a.ta)).toBe('Your text');
  if (!small(testInfo)) {
    await H.tapEmpty(P, testInfo); await H.tapEmpty(D, testInfo);
    const pb = await H.textBox(P), db = await H.textBox(D);
    expect(Math.abs(db.cx - pb.cx), 'draft text lands at the same x as pimg').toBeLessThan(40);
    expect(Math.abs(db.cy - pb.cy), 'draft text lands at the same y as pimg').toBeLessThan(40);
  }
  expect(await H.taSelection(D.page, D.a.ta).then((s) => s.focused), 'draft: text box focused right away (pimg editText focus+select, L3152-3156)').toBe(true);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-15] keyboard T adds a text object (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'keyboard shortcut: desktop only');
  const D = await draftOnly(page);
  await page.mouse.click(700, 450);
  await page.keyboard.press('t');
  await page.waitForTimeout(600);
  expect(await H.isTextState(D)).toBe(true);
  expect(await H.val(page, D.a.ta)).toBe('Your text');
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-16] typing in the text box redraws the canvas live; Enter adds a line', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  const sizes = {};
  for (const [k, S] of [['p', P], ['d', D]]) {
    await H.addText(S, testInfo);
    await pressCtl(S, S.a.ta, testInfo);
    await S.page.keyboard.press('Control+A');
    await S.page.keyboard.type('Hi');
    await S.page.waitForTimeout(400);
    const one = await H.textBox(S);
    await S.page.keyboard.press('Enter');
    await S.page.keyboard.type('there');
    await S.page.waitForTimeout(500);
    const two = await H.textBox(S);
    sizes[k] = { one, two, ta: await H.val(S.page, S.a.ta), focused: await H.activeIs(S.page, S.a.ta) };
  }
  expect(sizes.p.ta).toBe('Hi\nthere');
  expect(sizes.p.two.h).toBeGreaterThan(sizes.p.one.h * 1.5);
  await attachCompare(testInfo, 'TEXT-16-text-editing', await H.shot(P.page), await H.shot(D.page));
  expect(sizes.d.ta).toBe('Hi\nthere');
  expect(sizes.d.focused, 'focus stays in the text box while typing').toBe(true);
  expect(sizes.d.one.w, 'draft: "Hi" is narrower than "Your text" would be').toBeLessThan(200);
  expect(sizes.d.two.h, 'draft: second line grows the text').toBeGreaterThan(sizes.d.one.h * 1.5);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-17] double-click a text object opens editing: text box focused, all text selected (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'pimg: a touch double-tap on free text does not edit (L1075 "!touch"); touch uses the Edit text pill (TEXT-18)');
  const D = await draftOnly(page);
  await H.addText(D, testInfo);
  await H.tapEmpty(D, testInfo);
  const tb = await H.textBox(D);
  await H.dblClick(page, tb.cx, tb.cy);
  await page.waitForTimeout(200);
  expect(await H.isTextState(D)).toBe(true);
  expect(await H.taSelection(page, D.a.ta)).toEqual({ focused: true, value: 'Your text', start: 0, end: 9 });
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-18] "Edit text" pill opens editing (phones: opens the sheet) with the text selected', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  if (small(testInfo)) expect(await H.visible(page, D.a.panel), 'phone: sheet closed after a plain tap').toBe(false);
  await H.press(page, D.a.edit, testInfo);
  await page.waitForTimeout(300);
  expect(await H.visible(page, D.a.panel)).toBe(true);
  expect(await H.taSelection(page, D.a.ta)).toEqual({ focused: true, value: 'Your text', start: 0, end: 9 });
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-19] Enter on a selected text object starts editing (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hardware keyboard: desktop only');
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  expect(await H.activeIs(page, D.a.ta)).toBe(false);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  expect(await H.taSelection(page, D.a.ta)).toEqual({ focused: true, value: 'Your text', start: 0, end: 9 });
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-20] Esc inside the text box keeps the selection; Esc on the canvas deselects (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hardware keyboard: desktop only');
  const D = await draftOnly(page);
  await H.addText(D, testInfo);
  await pressCtl(D, D.a.ta, testInfo);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  expect(await H.isTextState(D), 'typing guard: Esc in a textarea is ignored by the canvas (L1724)').toBe(true);
  await H.tapEmpty(D, testInfo); await H.selectText(D, testInfo);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect(await H.isTextState(D)).toBe(false);
  expect(await H.visible(page, D.a.grp)).toBe(false);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-21] Delete / Backspace: removes the text from the canvas, but only edits characters while typing (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hardware keyboard: desktop only');
  const D = await draftOnly(page);
  await H.addText(D, testInfo);
  await pressCtl(D, D.a.ta, testInfo);
  await page.keyboard.press('End'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(300);
  expect(await H.val(page, D.a.ta)).toBe('Your tex');
  expect(await H.isTextState(D)).toBe(true);
  await H.tapEmpty(D, testInfo); await H.selectText(D, testInfo);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(400);
  expect(await H.isTextState(D)).toBe(false);
  expect(await H.textBox(D), 'text gone from the canvas').toBeNull();
  expect(await H.txt(page, D.a.toast)).toBe('Moved to the trash. Undo with Ctrl+Z');
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-22] dock Delete button moves the text to the trash', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  await H.press(page, D.a.del, testInfo);
  await page.waitForTimeout(400);
  expect(await H.textBox(D)).toBeNull();
  expect(await H.isTextState(D)).toBe(false);
  expect(await H.txt(page, D.a.toast)).toBe('Moved to the trash. Undo with Ctrl+Z');
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-23] corner drag scales the text proportionally and re-renders it at the new font size', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  const frame = await H.inkBox(page, D.a, { pred: ACCENT });
  expect(frame, 'selection frame visible').not.toBeNull();
  const corner = { x: frame.x + frame.w - 5, y: frame.y + frame.h - 5 };
  if (!isTouch(testInfo)) expect(await cursorAt(page, corner.x, corner.y)).toBe('nwse-resize');
  const size0 = +(await H.val(page, D.a.size));
  await H.tapEmpty(D, testInfo);
  const g0 = await H.textBox(D);
  await H.selectText(D, testInfo);
  await H.dragCorner(D, testInfo, corner, { x: corner.x + 80, y: corner.y + 40 });
  await H.tapEmpty(D, testInfo);
  const g1 = await H.textBox(D);
  await H.selectText(D, testInfo);
  if (small(testInfo)) await openPanel(D, testInfo);
  const size1 = +(await H.val(page, D.a.size));
  expect(size1 / size0, 'font size follows the corner (textResized, L3209)').toBeGreaterThan(1.15);
  expect(Math.abs(g1.w / g0.w - g1.h / g0.h), 'aspect ratio kept').toBeLessThan(0.12);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-24] selection on each width: desktop panel opens with the selection; phones show dock only until Text settings', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  const state = async (S) => ({ rail: await H.visible(S.page, S.a.rail), grp: await H.visible(S.page, S.a.grp), panel: await H.visible(S.page, S.a.panel), settings: await H.visible(S.page, S.a.settings) });
  await H.textSelected(P, testInfo); await H.textSelected(D, testInfo);
  const want = small(testInfo) ? { rail: false, grp: true, panel: false, settings: true } : { rail: true, grp: true, panel: true, settings: false };
  expect(await state(P)).toEqual(want);
  await attachCompare(testInfo, 'TEXT-24-text-selected', await H.shot(P.page), await H.shot(D.page));
  expect(await state(D), 'draft visibility in the text-selected state').toEqual(want);
  if (small(testInfo)) {
    await H.press(P.page, P.a.settings, testInfo); await H.press(D.page, D.a.settings, testInfo);
    expect(await H.visible(P.page, P.a.panel)).toBe(true);
    expect(await H.visible(D.page, D.a.panel), 'Text settings opens the sheet').toBe(true);
    await H.press(P.page, P.a.settings, testInfo); await H.press(D.page, D.a.settings, testInfo);
    expect(await H.visible(P.page, P.a.panel)).toBe(false);
    expect(await H.visible(D.page, D.a.panel), 'Text settings again closes the sheet (toggle, L1411)').toBe(false);
  }
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-25] text panel geometry: floating card (desktop right 16 / top 76 / 272 wide; phone sheet 10px from each side, above the dock)', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  for (const S of [P, D]) { await H.textSelected(S, testInfo); await openPanel(S, testInfo); }
  const vp = page.viewportSize();
  const geo = async (S) => { const b = await H.box(S.page, S.a.panel); return { left: Math.round(b.x), right: Math.round(vp.width - b.x - b.w), top: Math.round(b.y), width: Math.round(b.w), bottom: Math.round(vp.height - b.y - b.h) }; };
  const p = await geo(P), d = await geo(D);
  if (small(testInfo)) { expect(p.left).toBe(10); expect(p.right).toBe(10); }
  else { expect(p.right).toBe(16); expect(p.width).toBe(272); }
  await attachCompare(testInfo, 'TEXT-25-text-panel', await H.shot(P.page), await H.shot(D.page));
  for (const k of small(testInfo) ? ['left', 'right', 'bottom'] : ['right', 'top', 'width']) expect(Math.abs(d[k] - p[k]), `draft panel ${k}: ${d[k]} vs pimg ${p[k]}`).toBeLessThanOrEqual(2);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-26][REG-051] text context menu (right-click / long-press): same head and items as pimg', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  const menuOf = async (S, head, item, t, k) => {
    await H.textSelected(S, testInfo);
    const tb = await H.textBox(S);
    if (isTouch(testInfo)) await H.longPressAt(S.page, tb.cx, tb.cy);
    else { await S.page.mouse.click(tb.cx, tb.cy, { button: 'right' }); await S.page.waitForTimeout(300); }
    return S.page.evaluate(([head, item, t, k]) => ({
      head: (document.querySelector(head)?.innerText || '').trim(),
      items: [...document.querySelectorAll(item)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").map((e) => `${(e.querySelector(t)?.textContent || '').trim()}|${(e.querySelector(k)?.textContent || '').trim()}`),
    }), [head, item, t, k]);
  };
  const p = await menuOf(P, '.pc-menu .pc-m-head', '.pc-menu .pc-m-i', '.pc-m-t', '.pc-m-k');
  const d = await menuOf(D, '.cv-menu .cv-menu-head', '.cv-menu:not(.cv-sub) .cv-menu-i', '.cv-menu-t', '.cv-menu-k');
  expect(p.head).toMatch(/^Text · \d+ × \d+$/);
  expect(p.items.map((s) => s.split('|')[0])).toEqual(['Edit text', 'Copy image', 'Download as PNG', 'Duplicate', 'Bring to front', 'Send to back', 'Delete']);
  await attachCompare(testInfo, 'TEXT-26-text-selected-menu', await H.shot(P.page), await H.shot(D.page));
  expect(d.head, 'draft menu head').toMatch(/^Text · \d+ × \d+$/);
  expect(d.items, 'draft menu items + shortcut keys').toEqual(p.items);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-27] key CSS of the text editor (textarea, heading, segments); focus ring is the brand colour (D1: blue)', async ({ browser, page }, testInfo) => {
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  for (const S of [P, D]) { await H.textSelected(S, testInfo); await openPanel(S, testInfo); }
  const css2 = (S) => S.page.evaluate(([ta, heading, wb, sw]) => {
    const g = (s) => getComputedStyle(document.querySelector(s));
    const t = g(ta), h = g(heading), sb = g(wb); const sr = document.querySelector(sw).getBoundingClientRect();
    return { taFont: `${t.fontWeight} ${t.fontSize}`, taLH: t.lineHeight, taRadius: t.borderRadius, taBorder: t.borderTopWidth, taMinH: t.minHeight,
      hFont: `${h.fontWeight} ${h.fontSize}`, segH: sb.height, segFont: `${sb.fontWeight} ${sb.fontSize}`, swatch: `${Math.round(sr.width)}x${Math.round(sr.height)}` };
  }, [S.a.ta, S.a.heading, S.a.weight('700'), S.a.swatch('#ffffff')]);
  const p = await css2(P), d = await css2(D);
  expect(p).toEqual({ taFont: '700 15px', taLH: '21px', taRadius: '12px', taBorder: '1.5px', taMinH: '72px', hFont: '900 15px', segH: '32px', segFont: '800 13px', swatch: '30x30' });
  expect(d, 'draft key CSS').toEqual(p);
  // focus border: pimg pink (#FF5C8A), draft must use its blue brand colour instead (deviations.md D1)
  await pressCtl(D, D.a.ta, testInfo);
  const fb = await D.page.evaluate((s) => getComputedStyle(document.querySelector(s)).borderTopColor, D.a.ta);
  const [r, , b] = fb.match(/\d+/g).map(Number);
  if (H.DRAFT_SITE === 'pimg') expect(r).toBeGreaterThan(b); else expect(b, `draft focus border ${fb} is blue, never pink`).toBeGreaterThan(r);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-28] Duplicate in the dock adds a copy 30px down-right and selects it', async ({ page }, testInfo) => {
  const D = await draftOnly(page);
  await H.textSelected(D, testInfo);
  await H.tapEmpty(D, testInfo);
  const b0 = await H.textBox(D);
  await H.selectText(D, testInfo);
  await H.press(page, D.a.dup, testInfo);
  await page.waitForTimeout(400);
  expect(await H.isTextState(D), 'the copy is selected').toBe(true);
  await H.tapEmpty(D, testInfo);
  const b1 = await H.textBox(D);
  const z = await page.evaluate(() => (document.querySelector('.pc-zoom, #cv-zoom, .cv-zoom')?.textContent || '100').replace(/\D/g, '') / 100 || 1);
  expect(Math.abs(b1.w - b0.w - 30 * z), 'union grows by 30 (zoomed) in x').toBeLessThan(6);
  expect(Math.abs(b1.h - b0.h - 30 * z), 'union grows by 30 (zoomed) in y').toBeLessThan(6);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-29] one undo step per typing session: Ctrl+Z after typing restores the previous text (desktop)', async ({ page }, testInfo) => {
  test.skip(isTouch(testInfo), 'hardware keyboard: desktop only');
  const D = await draftOnly(page);
  await H.addText(D, testInfo);
  await pressCtl(D, D.a.ta, testInfo);
  await page.keyboard.press('Control+A'); await page.keyboard.type('Changed words');
  await page.waitForTimeout(300);
  await H.tapEmpty(D, testInfo);
  const w1 = (await H.textBox(D)).w;
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(500);
  const b = await H.textBox(D);
  expect(b, 'text still on canvas after one undo').not.toBeNull();
  expect(Math.abs(b.w - w1), 'undo went back to "Your text"').toBeGreaterThan(30);
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});

test('[TEXT-30] phone: the text editor sheet scrolls inside itself and the export section is reachable', async ({ browser, page }, testInfo) => {
  test.skip(!isTouch(testInfo), 'touch scroll of the sheet: phones / landscape');
  const { P, D, close } = await H.openBoth(browser, page, testInfo);
  const res = {};
  for (const [k, S] of [['p', P], ['d', D]]) {
    await H.textSelected(S, testInfo); await openPanel(S, testInfo);
    const pb = await H.box(S.page, S.a.panel);
    const st0 = await S.page.evaluate((s) => document.querySelector(s).scrollTop, S.a.panel);
    const x = pb.x + pb.w - 20; // right edge: outside sliders
    for (let i = 0; i < 4; i++) await H.dragCorner(S, testInfo, { x, y: pb.y + pb.h - 30 }, { x, y: pb.y + 40 });
    res[k] = { scrolled: (await S.page.evaluate((s) => document.querySelector(s).scrollTop, S.a.panel)) > st0, exportShown: await S.page.evaluate(([p, e]) => { const a = document.querySelector(p).getBoundingClientRect(), b = document.querySelector(e).getBoundingClientRect(); return b.top < a.bottom && b.bottom > a.top; }, [S.a.panel, S.a.exportSec]), pageScroll: await S.page.evaluate(() => scrollY) };
  }
  expect(res.p.scrolled).toBe(true);
  await attachCompare(testInfo, 'TEXT-30-text-panel-scrolled', await H.shot(P.page), await H.shot(D.page));
  expect(res.d.scrolled, 'draft sheet scrolls').toBe(true);
  expect(res.d.exportShown, 'export section reachable').toBe(true);
  expect(res.d.pageScroll, 'page itself does not scroll behind the sheet').toBe(res.p.pageScroll);
  await close();
  expect(recordConsole(H.gateErrors(D)), 'console errors').toEqual([]);
});
