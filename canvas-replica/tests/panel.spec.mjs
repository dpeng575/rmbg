import { recordConsole } from '../lib/console.mjs';
// Panel region: right settings panel (pimg `.pc-panel`) / phone bottom sheet. Spec: spec/panel.md.
// Regression rows: REG-001 002 005 006 014 019 025 043 044 057 091 092.
// Real input only (mouse + wheel on desktop, CDP touch on touch projects). PANEL_SUT=pimg runs every assertion against
// pimg to sanity-check it (REG-001 is a dong peng override of pimg and fails there by design, see spec/panel.md).
// Batch "Process" only runs pimg's / the draft's local, free resize+crop; nothing paid is ever pressed.
import { test, expect } from '@playwright/test';
import { isTouch } from '../lib/input.mjs';
import { attachCompare } from '../lib/compare.mjs';
import * as H from './helpers/panel.mjs';

test.setTimeout(240_000);
const { SUT, gate, NARROW } = H;
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** Both sides at once: the SUT on `page`, pimg in a second context (null when unreachable or in sanity mode). */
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
  try { if (refSteps) await refSteps(ref.page); const b = await ref.page.screenshot({ scale: 'css' }); await attachCompare(testInfo, name, b, draftBuf); }
  catch (e) { testInfo.annotations.push({ type: 'compare', description: 'pimg compare failed: ' + String(e.message || e).slice(0, 160) }); }
  finally { await ref.ctx.close(); }
}
const mergeWithPanel = async (page, testInfo, site, opts) => { const o = await H.setupMerge(page, testInfo, site, opts); await H.ensurePanel(page, testInfo, site); return o; };
const visibleTabs = (page, site) => page.evaluate(([s]) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.innerText.trim()), [H.S(site).tabs]);
async function openBatch(page, testInfo, site = SUT) {
  await H.ensurePanel(page, testInfo, site);
  await H.switchTab(page, testInfo, site, /^Batch$/);
}
async function addStep(page, testInfo, name) {
  await H.pressBtn(page, testInfo, H.S(SUT).panel, /^\+ ?Add step$/);
  await page.waitForTimeout(300);
  await H.pressBtn(page, testInfo, H.S(SUT).panel, new RegExp('^' + name + '$'));
  await page.waitForTimeout(300);
}
const stepTitles = (page) => page.evaluate(([s]) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => {
  const h = e.querySelector('.pc-bstep-h span, .cv-batchstep-t') || e; return (h.innerText || '').trim().split('\n')[0];
}), [H.S(SUT).steps]);

// ---------------------------------------------------------------------------------------------------------------

test('[PANEL-01][REG-005] tabs: only Merge / Batch in merge state, Edit / Batch for one picture, nothing above them', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => mergeWithPanel(p, testInfo, site));
  expect(await H.panelVisible(page), 'panel shown').toBe(true);
  expect(await visibleTabs(page, SUT)).toEqual(['Merge', 'Batch']);
  // the tab strip is the first thing in the panel: no invented hint / button / Layout panel above it
  const first = await page.evaluate(([ps, hs]) => {
    const p = document.querySelector(ps), h = document.querySelector(hs);
    const pr = p.getBoundingClientRect(), hr = h.getBoundingClientRect();
    const above = [...p.querySelectorAll('*')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.contains(h) && !h.contains(e) && (e.innerText || '').trim() && e.getBoundingClientRect().bottom <= hr.top + 1 && e.getBoundingClientRect().height > 0);
    return { gap: hr.top - pr.top, above: above.map((e) => e.innerText.trim().slice(0, 40)) };
  }, [H.S(SUT).panel, H.S(SUT).head]);
  expect(first.above, 'nothing with text above the tabs').toEqual([]);
  const txt = await H.panelText(page);
  expect(txt, 'no invented "Layout" panel').not.toMatch(/^\s*Layout\s*$/m);
  await compare(testInfo, 'PANEL-01-merge-tab', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[PANEL-01b][REG-005] one picture selected: tabs read Edit / Batch', async ({ page }, testInfo) => {
  const { errors } = await H.setupOne(page, testInfo);
  await H.ensurePanel(page, testInfo);
  expect(await visibleTabs(page, SUT)).toEqual(['Edit', 'Batch']);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-02] tab switch: Batch shows only batch content, active tab is white with accent text', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const style = async (re) => page.evaluate(([s, src]) => {
    const t = [...document.querySelectorAll(s)].find((e) => new RegExp(src).test(e.innerText.trim())); const c = getComputedStyle(t);
    return { bg: c.backgroundColor, color: c.color, weight: c.fontWeight };
  }, [H.S(SUT).tabs, re]);
  const accent = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return (r > 200 && r - g > 70) || (b > 180 && b - r > 70); };
  let on = await style('^Merge$');
  expect(on.bg, 'active tab background').toMatch(/rgba?\(255, 255, 255/);
  expect(accent(on.color), `active tab text is the accent colour (${on.color})`).toBe(true);
  expect(+on.weight).toBeGreaterThanOrEqual(800);
  await H.switchTab(page, testInfo, SUT, /^Batch$/);
  const txt = await H.panelText(page);
  expect(txt).toMatch(/1\. Pick a recipe/);
  expect(txt, 'merge controls hidden on the Batch tab').not.toMatch(/Rounded corners/);
  expect(txt, 'export section hidden on the Batch tab').not.toMatch(/^Export$/m);
  on = await style('Batch');
  expect(accent(on.color), 'Batch tab is now the active one').toBe(true);
  await H.switchTab(page, testInfo, SUT, /^Merge$/);
  expect(await H.panelText(page)).toMatch(/Rounded corners/);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-03][REG-001] header stays pinned while the panel scrolls: opaque, top padding, nothing shows behind it', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const s = await H.scrollPanel(page, testInfo, SUT, 240);
  expect(s.st, 'panel content scrolled').toBeGreaterThan(60);
  const r = await page.evaluate(([ps, hs]) => {
    const p = document.querySelector(ps), h = document.querySelector(hs);
    const pr = p.getBoundingClientRect(), hr = h.getBoundingClientRect();
    let pin = h;
    for (let e = h; e && e !== p; e = e.parentElement) if (/sticky|fixed/.test(getComputedStyle(e).position)) pin = e;
    // nearest opaque background behind the tab strip (pin and its ancestors up to the panel)
    let alpha = 0;
    for (let e = pin.parentElement === p ? pin : pin; e; e = e === p ? null : e.parentElement) {
      if (e !== pin && e !== p && !e.contains(pin)) continue;
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []; const a = m.length === 4 ? +m[3] : m.length === 3 ? 1 : 0;
      if (a > alpha && (e === pin || pin.contains(e) || e.contains(pin)) && e !== p) alpha = a;
      if (e === p) break;
    }
    const ys = [pr.top + 4, (pr.top + 4 + hr.top) / 2, hr.top + hr.height / 2];
    const bad = [];
    for (const fx of [0.2, 0.5, 0.8]) for (const y of ys) {
      const x = pr.left + pr.width * fx; const e = document.elementFromPoint(x, y);
      if (e && !(pin.contains(e) || e === p || e.contains(pin))) bad.push(`${Math.round(x)},${Math.round(y)}:${e.tagName}.${e.className}:${(e.innerText || '').trim().slice(0, 20)}`);
    }
    return { top: hr.top - pr.top, alpha, bad, pos: getComputedStyle(pin).position };
  }, [H.S(SUT).panel, H.S(SUT).head]);
  expect(r.top, `tabs pinned at the top of the panel after scrolling (tab top − panel top = ${Math.round(r.top)}px)`).toBeGreaterThanOrEqual(4);
  expect(r.top, 'tabs pinned at the top of the panel after scrolling').toBeLessThanOrEqual(26);
  expect(r.bad, 'nothing from the scrolled content shows above / behind the tabs').toEqual([]);
  expect(r.alpha, 'header background is opaque').toBeGreaterThanOrEqual(0.9);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-04][REG-002][REG-043] sections are separated by a divider line only; info rows have no border', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const r = await page.evaluate(([ps, ss]) => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const bw = (c, s) => parseFloat(c[`border${s}Width`]) > 0.4 && c[`border${s}Style`] !== 'none' && !/rgba\(\d+, \d+, \d+, 0\)/.test(c[`border${s}Color`]);
    const p = document.querySelector(ps);
    const secs = [...document.querySelectorAll(ss)].filter(vis);
    const boxed = secs.filter((e) => { const c = getComputedStyle(e); return ['Top', 'Left', 'Right'].filter((s) => bw(c, s)).length >= 2; }).map((e) => (e.innerText || '').trim().split('\n')[0]);
    // divider between consecutive sections: a bottom border on the section, a top border on the next, or a thin rule element in between
    const dividers = secs.slice(0, -1).map((e, i) => {
      const c = getComputedStyle(e), n = secs[i + 1], cn = getComputedStyle(n);
      if (bw(c, 'Bottom') || bw(cn, 'Top')) return true;
      const a = e.getBoundingClientRect().bottom, b = n.getBoundingClientRect().top;
      return [...p.querySelectorAll('hr, [class*=sep], [class*=divider], [class*=rule]')].some((x) => { const r = x.getBoundingClientRect(); return vis(x) && r.height <= 3 && r.top >= a - 2 && r.bottom <= b + 2; });
    });
    // non-interactive info rows with a box border (look clickable)
    const interactive = 'button, input, select, textarea, label, a, [role=button], [role=tab], [contenteditable]';
    const infoBoxed = [...p.querySelectorAll('p, div, span, output')].filter((e) => vis(e) && (e.innerText || '').trim() && !e.matches(interactive) && !e.closest(interactive) && !e.querySelector(interactive))
      .filter((e) => { const c = getComputedStyle(e); return ['Top', 'Bottom', 'Left', 'Right'].filter((s) => bw(c, s)).length >= 3; }).map((e) => (e.innerText || '').trim().slice(0, 40));
    return { n: secs.length, boxed, dividers, infoBoxed };
  }, [H.S(SUT).panel, H.S(SUT).secs]);
  expect(r.n, 'visible sections (merge + export)').toBeGreaterThanOrEqual(2);
  expect(r.boxed, 'sections with a boxed border').toEqual([]);
  expect(r.dividers.every(Boolean), `a divider line between every two sections (${JSON.stringify(r.dividers)})`).toBe(true);
  expect(r.infoBoxed, 'non-clickable info rows with a border').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-05][REG-044] no stray icon: every icon in the panel belongs to a labelled control', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const check = () => page.evaluate(([ps]) => {
    const p = document.querySelector(ps);
    return [...p.querySelectorAll('svg, img, i[class], [class*=icon]')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width >= 8)
      .filter((e) => { const c = e.closest('button, label, [role=tab], [role=button], a'); if (!c) return true; return !((c.innerText || '').trim() || c.getAttribute('aria-label') || c.getAttribute('title')); })
      .map((e) => `${e.tagName}.${e.getAttribute('class') || ''} in ${e.parentElement.tagName}.${e.parentElement.className}`);
  }, [H.S(SUT).panel]);
  expect(await check(), 'unlabelled icons on the Merge tab').toEqual([]);
  await H.switchTab(page, testInfo, SUT, /^Batch$/);
  expect(await check(), 'unlabelled icons on the Batch tab').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-06][REG-014] bottom action (Download) sits at the very bottom when scrolled to the end and covers nothing', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const s = await H.scrollPanelToEnd(page, testInfo, SUT);
  expect(s.st + s.ch, 'scrolled to the end').toBeGreaterThanOrEqual(s.sh - 3);
  const r = await page.evaluate(([ps]) => {
    const p = document.querySelector('[data-test-scroller]') || document.querySelector(ps);
    const pr = p.getBoundingClientRect();
    const b = [...p.querySelectorAll('button')].filter((e) => e.getClientRects().length && /^(Download|Save)\b/.test((e.innerText || '').trim())).pop();
    if (!b) return null;
    const br = b.getBoundingClientRect();
    const pts = [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5], [0.5, 0.15], [0.5, 0.85]].map(([fx, fy]) => document.elementFromPoint(br.left + br.width * fx, br.top + br.height * fy));
    // the natural-language command box (top-bar region, pimg .pc-cmd, z-index 6) floats over the phone sheet on pimg too; it is not panel content
    const covered = pts.filter((e) => !e || !(b.contains(e) || e === b || e.closest('.pc-cmd, [class*=cv-cmd], [class*=cv-ask], [class*=cv-nl]'))).length;
    // content (text / controls) under the button
    const under = [...p.querySelectorAll('p, span, label, input, select, button, output')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !b.contains(e) && !e.contains(b) && (e.innerText || e.value || '').toString().trim())
      .filter((e) => { const r = e.getBoundingClientRect(); return r.right > br.left + 2 && r.left < br.right - 2 && r.bottom > br.top + 2 && r.top < br.bottom - 2; }).map((e) => (e.innerText || e.value || '').toString().trim().slice(0, 30));
    return { top: br.top - pr.top, bottomGap: pr.bottom - br.bottom, inside: br.top >= pr.top - 1 && br.bottom <= pr.bottom + 1, covered, under, h: br.height };
  }, [H.S(SUT).panel]);
  expect(r, 'Download button in the panel').not.toBeNull();
  expect(r.inside, 'button fully inside the panel viewport').toBe(true);
  expect(r.bottomGap, `button at the very bottom (gap to panel bottom ${Math.round(r.bottomGap)}px)`).toBeLessThanOrEqual(30);
  expect(r.covered, 'nothing drawn over the button').toBe(0);
  expect(r.under, 'no panel content hidden under the button').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-06b][REG-092] no clipped button in the panel or the dock (top, middle, end of the panel)', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const clipped = () => page.evaluate(([ps, ds]) => {
    const out = [];
    const p = document.querySelector('[data-test-scroller]') || document.querySelector(ps);
    const pr = p.getBoundingClientRect();
    for (const b of p.querySelectorAll('button')) {
      if (!b.getClientRects().length || getComputedStyle(b).visibility === 'hidden') continue;
      const r = b.getBoundingClientRect();
      if (r.bottom < pr.top || r.top > pr.bottom || r.width < 4) continue; // scrolled out of view
      const txt = (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 30);
      if (r.left < pr.left - 1 || r.right > pr.right + 1) out.push('outside panel: ' + txt);
      else if ((b.innerText || '').trim() && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') out.push('text clipped: ' + txt); // icon-only swatches have no text to clip
    }
    for (const b of document.querySelectorAll(`${ds} button`)) {
      if (!b.getClientRects().length || getComputedStyle(b).visibility === 'hidden') continue;
      const r = b.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1) out.push('dock button off screen: ' + (b.innerText || b.getAttribute('aria-label') || '').trim());
      else if ((b.innerText || '').trim() && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') out.push('dock text clipped: ' + (b.innerText || '').trim());
    }
    return out;
  }, [H.S(SUT).panel, H.S(SUT).dock]);
  const all = [...await clipped()];
  await H.scrollPanel(page, testInfo, SUT, 250); all.push(...await clipped());
  await H.scrollPanelToEnd(page, testInfo, SUT); all.push(...await clipped());
  expect([...new Set(all)]).toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-07][REG-006] panel geometry: 272 px card on the right ≥ 721 px; phone sheet 10 px from both edges with inner padding', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, (p, site) => mergeWithPanel(p, testInfo, site));
  const { width: W, height: Hh } = testInfo.project.use.viewport;
  const r = await page.evaluate(([ps, hs]) => {
    const p = document.querySelector(ps), c = getComputedStyle(p), pr = p.getBoundingClientRect(), hr = document.querySelector(hs).getBoundingClientRect();
    return { x: pr.x, y: pr.y, w: pr.width, h: pr.height, right: innerWidth - pr.right, padL: parseFloat(c.paddingLeft), padR: parseFloat(c.paddingRight), inset: hr.left - pr.left, insetR: pr.right - hr.right };
  }, [H.S(SUT).panel, H.S(SUT).head]);
  if (!NARROW(testInfo)) {
    expect(near(r.w, 272, 3), `panel width ${r.w}`).toBe(true);
    expect(near(r.right, 16, 3), `16 px from the right edge (${r.right})`).toBe(true);
    expect(near(r.y, 76, 6), `top at 76 px (${r.y})`).toBe(true);
  } else {
    expect(near(r.x, 10, 3), `sheet 10 px from the left edge (${r.x})`).toBe(true);
    expect(near(r.right, 10, 3), `sheet 10 px from the right edge (${r.right})`).toBe(true);
    expect(r.h, `sheet height ${r.h} ≤ 58 % of the editor`).toBeLessThanOrEqual(Hh * 0.6);
    expect(r.h, 'sheet leaves the upper canvas visible').toBeLessThan(Hh - 200);
  }
  expect(r.inset, `content inner padding left (${r.inset})`).toBeGreaterThanOrEqual(12);
  expect(r.insetR, `content inner padding right (${r.insetR})`).toBeGreaterThanOrEqual(12);
  await compare(testInfo, 'PANEL-07-geometry', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[PANEL-08] phone: the sheet opens only from the dock settings button and closes with it; ≥ 721 px the panel is always open', async ({ page }, testInfo) => {
  const { errors } = await H.open(page, SUT, { images: ['dark-800x1200.png', 'mid-900x900.png'] });
  if (!isTouch(testInfo)) { await page.mouse.move(6, 450); await page.keyboard.press('v'); }
  await H.deselect(page, testInfo);
  await H.selectAll(page, testInfo);
  await H.pickLayout(page, testInfo, SUT, 'Side by side');
  if (!NARROW(testInfo)) {
    expect(await H.panelVisible(page), 'panel open without pressing anything (wide layout)').toBe(true);
    expect(await H.findBtn(page, H.S(SUT).dock, /^Merge settings$/), 'no Merge settings dock button in the wide layout').toBeNull();
  } else {
    expect(await H.panelVisible(page), 'sheet stays closed after Select all + Side by side').toBe(false);
    const b = await H.findBtn(page, H.S(SUT).dock, /^Merge settings$/);
    expect(b, 'Merge settings button in the dock').not.toBeNull();
    expect(b.title, 'tooltip').toBe('Merge settings');
    await H.press(page, testInfo, b.x, b.y); await page.waitForTimeout(500);
    expect(await H.panelVisible(page), 'sheet opens from the dock button').toBe(true);
    const b2 = await H.findBtn(page, H.S(SUT).dock, /^Merge settings$/);
    await H.press(page, testInfo, b2.x, b2.y); await page.waitForTimeout(500);
    expect(await H.panelVisible(page), 'second press closes the sheet').toBe(false);
  }
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-09][REG-091] inner scroll moves only the panel: page does not scroll, section titles move with their content', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  const titleY = () => page.evaluate(([ps]) => {
    const p = document.querySelector(ps);
    const t = [...p.querySelectorAll('p, label, span, div')].find((e) => e.getClientRects().length && /^(Export|Background)$/.test((e.innerText || '').trim()) && e.children.length === 0);
    return t ? t.getBoundingClientRect().top : null;
  }, [H.S(SUT).panel]);
  const y0 = await titleY(); const s0 = await H.scrollerInfo(page);
  const page0 = await page.evaluate(() => scrollY);
  const s1 = await H.scrollPanel(page, testInfo, SUT, 160);
  const y1 = await titleY();
  const page1 = await page.evaluate(() => scrollY);
  expect(s1.st - s0.st, 'panel scrolled').toBeGreaterThan(40);
  expect(page1, 'page did not scroll while scrolling inside the panel').toBe(page0);
  expect(Math.abs((y0 - y1) - (s1.st - s0.st)), `section title moved with the content (title Δ ${y0 - y1}, scroll Δ ${s1.st - s0.st})`).toBeLessThanOrEqual(3);
  const floating = await page.evaluate(([ps, hs]) => {
    const p = document.querySelector(ps), h = document.querySelector(hs);
    return [...p.querySelectorAll('*')].filter((e) => e.getClientRects().length && /sticky|fixed/.test(getComputedStyle(e).position) && !e.contains(h) && !h.contains(e) && !e.querySelector('button.cv-btn-accent, .pc-pill--go, [data-act=download], #cv-download, .cv-batchgo, .pc-run'))
      .map((e) => `${e.tagName}.${e.className}: ${(e.innerText || '').trim().slice(0, 30)}`);
  }, [H.S(SUT).panel, H.S(SUT).head]);
  expect(floating, 'section titles / rows never sticky or fixed inside the panel').toEqual([]);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-10] Edit tab for one picture: Image size, % chips, original size, Opacity, Split into pieces', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, async (p, site) => { const r = await H.setupOne(p, testInfo, site); await H.ensurePanel(p, testInfo, site); return r; });
  const t = await H.panelText(page);
  for (const s of ['Image size', 'W', 'H', '25%', '50%', '75%', '100%', '200%', 'Opacity', 'Split into pieces', '2 across', '2 down', '2×2', '3×3', 'Export'])
    expect(t, `panel shows "${s}"`).toContain(s);
  expect(t, 'original size line').toMatch(/Original 800 × 1200/);
  const op = await H.rangeInfo(page, SUT, 'Opacity');
  expect(op && [op.min, op.max, op.value], 'Opacity range 5–100, at 100').toEqual([5, 100, 100]);
  const lock = await H.findBtn(page, H.S(SUT).panel, /^Keep proportions$/);
  expect(lock, 'lock button titled "Keep proportions"').not.toBeNull();
  await compare(testInfo, 'PANEL-10-edit-tab', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

const RECIPES = ['Compress for the web', 'Under 200 KB', 'Instagram square', 'Same width', 'Convert to JPG', 'White border', 'Trim transparent edges'];
const STEP_TYPES = ['Trim transparent edges', 'Crop to ratio or size', 'Resize', 'Rotate', 'Flip', 'Add border', 'Combine every few pictures'];

test('[PANEL-11] Batch tab: recipes, steps (default Resize), Save as, Quality, size limit, file name, Process N pictures', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, async (p, site) => { const r = await mergeWithPanel(p, testInfo, site); await H.switchTab(p, testInfo, site, /^Batch$/); return r; });
  const t = await H.panelText(page);
  expect(t).toMatch(/Batch\s*2 pictures/);
  for (const s of ['1. Pick a recipe', '2. Adjust the steps (optional)', 'Every selected picture goes through these steps, in order.', '+ Add step', '3. Save as', 'Same', 'JPG', 'WebP', 'PNG', 'Quality', 'Compress to at most', 'KB', 'File name', 'Use [name], [n] (number), [w] and [h] (size).'])
    expect(t, `batch tab shows "${s}"`).toContain(s);
  const rec = await page.evaluate(([s]) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim().split('\n')[0]), [H.S(SUT).recipes]);
  expect(rec).toEqual(RECIPES);
  expect(await stepTitles(page), 'default step').toEqual(['Resize']);
  const q = await H.rangeInfo(page, SUT, 'Quality');
  expect(q && [q.min, q.max, q.value], 'Quality 30–100 at 82').toEqual([30, 100, 82]);
  expect(await H.findBtn(page, H.S(SUT).panel, /^Process 2 pictures$/), 'Process 2 pictures button').not.toBeNull();
  await compare(testInfo, 'PANEL-11-batch-tab', ref, await H.shot(page));
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[PANEL-12][REG-057] Add step menu offers every step type in pimg order; picking one appends it', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, async (p, site) => {
    const r = await mergeWithPanel(p, testInfo, site); await H.switchTab(p, testInfo, site, /^Batch$/);
    await H.pressBtn(p, testInfo, H.S(site).panel, /^\+ ?Add step$/); await p.waitForTimeout(400); return r;
  });
  const items = await page.evaluate(([s]) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText.trim()), [H.S(SUT).addItems]);
  expect(items).toEqual(STEP_TYPES);
  await compare(testInfo, 'PANEL-12-addstep-menu', ref, await H.shot(page));
  await H.pressBtn(page, testInfo, H.S(SUT).panel, /^Crop to ratio or size$/);
  await page.waitForTimeout(400);
  expect(await stepTitles(page)).toEqual(['Resize', 'Crop to ratio or size']);
  expect(await H.isVisible(page, H.S(SUT).addMenu), 'menu closes after picking').toBe(false);
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});

test('[PANEL-13] step card buttons: ↑ disabled on the first, ↓ disabled on the last, × removes the step', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  await H.switchTab(page, testInfo, SUT, /^Batch$/);
  await addStep(page, testInfo, 'Rotate');
  const state = () => page.evaluate(([s]) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((st) => {
    const b = (re) => [...st.querySelectorAll('button')].find((x) => re.test(x.getAttribute('aria-label') || x.getAttribute('title') || ''));
    return { up: b(/Move up/)?.disabled ?? null, down: b(/Move down/)?.disabled ?? null, del: !!b(/Remove step/) };
  }), [H.S(SUT).steps]);
  const s = await state();
  expect(s.length).toBe(2);
  expect(s[0].up, 'first step: Move up disabled').toBe(true);
  expect(s[0].down, 'first step: Move down enabled').toBe(false);
  expect(s[1].down, 'last step: Move down disabled').toBe(true);
  expect(s.every((x) => x.del), 'every step has Remove step').toBe(true);
  // remove the Rotate step with its × (real press)
  const x = await page.evaluate(([s]) => { const st = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length)[1]; const b = [...st.querySelectorAll('button')].find((x) => /Remove step/.test(x.getAttribute('aria-label') || x.getAttribute('title') || '')); window.__reveal && window.__reveal(b); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, [H.S(SUT).steps]);
  await H.press(page, testInfo, x.x, x.y);
  await page.waitForTimeout(300);
  expect(await stepTitles(page)).toEqual(['Resize']);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-14][REG-025] per-image adjustment: Crop step → "Adjust each picture" opens one frame per picture', async ({ page }, testInfo) => {
  const { errors } = await mergeWithPanel(page, testInfo, SUT);
  await H.switchTab(page, testInfo, SUT, /^Batch$/);
  await addStep(page, testInfo, 'Crop to ratio or size');
  await H.pressBtn(page, testInfo, H.S(SUT).panel, /^Adjust each picture$/);
  await page.waitForTimeout(800);
  const d = await page.evaluate(() => {
    const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const dl = [...document.querySelectorAll('[role=dialog], .pc-dlg, .pc-dlg-in, [aria-modal=true], [class*=modal], [class*=dialog]')].filter(vis).filter((e) => /Adjust each picture/.test(e.innerText || '') && !e.closest('.pc-panel, #cv-rightpanel'))
      .sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    let box = null; // the smallest ancestor of a visible "Done" button (outside the panel) that holds the title
    for (const b of [...document.querySelectorAll('button')].filter((e) => vis(e) && /^Done$/.test((e.innerText || '').trim()) && !e.closest('.pc-panel, #cv-rightpanel'))) {
      let e = b.parentElement; while (e && !/Adjust each picture/.test(e.innerText || '')) e = e.parentElement;
      if (e && e !== document.body) { box = e; break; }
    }
    const root = box || dl;
    if (!root) return null;
    return { zooms: [...root.querySelectorAll('input[type=range], [role=slider]')].filter(vis).length, imgs: [...root.querySelectorAll('img, canvas')].filter((e) => vis(e) && e.getBoundingClientRect().width > 30).length, text: root.innerText.slice(0, 200) };
  });
  expect(d, 'Adjust each picture dialog').not.toBeNull();
  expect(d.zooms, 'one zoom slider per selected picture').toBe(2);
  expect(d.imgs, 'each picture shown in the dialog').toBeGreaterThanOrEqual(2);
  await H.pressBtn(page, testInfo, 'body', /^Done$/);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden' && /^Done$/.test((b.innerText || '').trim()) && !b.closest('.pc-panel, #cv-rightpanel') && (() => { let e = b.parentElement; while (e && e !== document.body && !/Adjust each picture/.test(e.innerText || '')) e = e.parentElement; return !!e && e !== document.body; })())), 'Done closes it').toBe(false);
  expect(recordConsole(gate(errors)), 'console errors').toEqual([]);
});

test('[PANEL-15][REG-019] Batch crop step exists; Process opens a popup over the canvas (not a list in the panel), then close it', async ({ page, browser }, testInfo) => {
  const { o, ref } = await both(browser, page, testInfo, async (p, site) => {
    const r = await mergeWithPanel(p, testInfo, site); await H.switchTab(p, testInfo, site, /^Batch$/);
    const sv = SUT; return r;
  });
  await addStep(page, testInfo, 'Crop to ratio or size');
  expect(await stepTitles(page)).toContain('Crop to ratio or size');
  const panelH0 = (await H.scrollerInfo(page)).sh;
  await H.pressBtn(page, testInfo, H.S(SUT).panel, /^Process 2 pictures$/);
  let d = null;
  for (let i = 0; i < 40 && !d; i++) {
    await page.waitForTimeout(250);
    d = await page.evaluate(([ps]) => {
      const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
      const p = document.querySelector(ps);
      const c = [...document.querySelectorAll('[role=dialog], [aria-modal=true], .pc-res-card, [class*=modal], [class*=dialog], [class*=confirm]')].filter((e) => vis(e) && !p.contains(e) && e.getBoundingClientRect().width > 200 && e.getBoundingClientRect().height > 100);
      if (!c.length) return null;
      const r = c[0].getBoundingClientRect();
      return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, w: r.width, h: r.height, text: c[0].innerText.slice(0, 160) };
    }, [H.S(SUT).panel]);
  }
  expect(d, 'a popup opens after Process').not.toBeNull();
  const { width: W } = testInfo.project.use.viewport;
  expect(Math.abs(d.cx - W / 2), 'popup is centred over the canvas').toBeLessThan(W * 0.2);
  const panelH1 = (await H.scrollerInfo(page))?.sh ?? panelH0;
  expect(panelH1 - panelH0, 'no result list appended inside the panel').toBeLessThan(60);
  const draftBuf = await H.shot(page);
  // close it: Close / Cancel button, or Escape
  const closeBtn = await H.findBtn(page, '[role=dialog], [aria-modal=true], .pc-res-card, [class*=modal], [class*=dialog], [class*=confirm]', /^(Close|Cancel|×|✕)$/);
  if (closeBtn) await H.press(page, testInfo, closeBtn.x, closeBtn.y); else await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const still = await page.evaluate(([ps]) => { const p = document.querySelector(ps); return [...document.querySelectorAll('[role=dialog], [aria-modal=true], .pc-res-card, [class*=modal], [class*=dialog], [class*=confirm]')].some((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !p.contains(e) && e.getBoundingClientRect().width > 200 && e.getBoundingClientRect().height > 100); }, [H.S(SUT).panel]);
  expect(still, 'popup closes').toBe(false);
  await compare(testInfo, 'PANEL-15-process-popup', ref, draftBuf, async (pp) => {
    await H.pressBtn(pp, testInfo, '.pc-panel', /^\+ ?Add step$/); await H.pressBtn(pp, testInfo, '.pc-panel', /^Crop to ratio or size$/);
    await H.pressBtn(pp, testInfo, '.pc-panel', /^Process 2 pictures$/); await pp.waitForTimeout(2500);
  });
  expect(recordConsole(gate(o.errors)), 'console errors').toEqual([]);
});
