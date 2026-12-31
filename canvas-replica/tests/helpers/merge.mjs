// Merge-region helpers on top of tests/helpers/panel.mjs: select / segmented controls by label, swatches, canvas geometry.
import { isTouch } from '../../lib/input.mjs';
import * as H from './panel.mjs';

/** Native <select> in the panel whose label starts with `name`: its option texts and current text. */
export async function selectInfo(page, site, name) {
  return page.evaluate(([sel, name]) => {
    const p = document.querySelector(sel);
    for (const s of p.querySelectorAll('select')) {
      if (!s.getClientRects().length) continue;
      const c = s.closest('label, .pc-field, .cv-ctrl, .cv-field') || s.parentElement;
      const lab = (c.innerText || '').trim().split('\n')[0];
      if (!lab.toLowerCase().startsWith(name.toLowerCase())) continue;
      const r = s.getBoundingClientRect();
      return { options: [...s.options].map((o) => o.text.trim()), value: s.options[s.selectedIndex]?.text.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }
    return null;
  }, [H.S(site).panel, name]);
}
/**
 * Pick an option of a panel <select>. The native popup is not rendered headless and cannot be driven by CDP touch,
 * so the option is chosen with selectOption (fires input + change like a user's pick); noted on the test.
 */
export async function chooseOption(page, testInfo, site, name, optionText) {
  const info = await selectInfo(page, site, name);
  if (!info) throw new Error('no select ' + name);
  const idx = info.options.indexOf(optionText);
  if (idx < 0) throw new Error(`option "${optionText}" not in ${JSON.stringify(info.options)}`);
  {
    testInfo.annotations.push({ type: 'input', description: `native <select> "${name}" set with selectOption (the OS / Chromium select popup is not rendered or drivable headless; keyboard Enter on the draft leaked to the canvas)` });
    await page.evaluate(([sel, name]) => {
      const p = document.querySelector(sel);
      for (const s of p.querySelectorAll('select')) { const c = s.closest('label, .pc-field, .cv-ctrl, .cv-field') || s.parentElement; if ((c.innerText || '').trim().toLowerCase().startsWith(name.toLowerCase()) && s.getClientRects().length) { s.setAttribute('data-test-select', name); return; } }
    }, [H.S(site).panel, name]);
    await page.locator(`[data-test-select="${name}"]`).selectOption({ label: optionText });
  }
  await page.waitForTimeout(700);
}

/** Buttons of a segmented control (Align) by label: texts + which one is on. */
export async function segInfo(page, site, name) {
  return page.evaluate(([sel, name]) => {
    const p = document.querySelector(sel);
    for (const c of p.querySelectorAll('.pc-field, .cv-ctrl, .cv-field, div')) {
      if (!c.getClientRects().length) continue;
      const first = c.firstElementChild; if (!first || (first.innerText || '').trim() !== name) continue;
      const bs = [...c.querySelectorAll('button')].filter((b) => b.getClientRects().length);
      if (!bs.length) continue;
      return bs.map((b) => { const r = b.getBoundingClientRect(); return { t: b.innerText.trim(), on: b.classList.contains('is-on') || b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true', x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    }
    return null;
  }, [H.S(site).panel, name]);
}

/** Background swatches (Transparent / White / … / Custom): aria-label, title, active ring. */
export async function swatches(page, site) {
  return page.evaluate(([sel]) => {
    const p = document.querySelector(sel);
    return [...p.querySelectorAll('button, label')].filter((b) => b.getClientRects().length && /background|custom colou?r/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || b.getAttribute('data-tip') || '')) && !/board/i.test(b.getAttribute('aria-label') || ''))
      .filter((b) => b.getBoundingClientRect().width <= 44)
      .map((b) => { const r = b.getBoundingClientRect(); return { label: b.getAttribute('aria-label'), title: b.getAttribute('data-tip') || b.getAttribute('title'), on: b.classList.contains('is-on') || b.classList.contains('is-active') || b.getAttribute('aria-checked') === 'true', x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
  }, [H.S(site).panel]);
}

/** Merge heading of the panel: "Merge 2 images" (pimg: "Merge" + span "2 images"). */
export async function mergeHeading(page, site) {
  const t = await H.panelText(page, site);
  const m = t.replace(/\n/g, ' ').match(/Merge\s+(\d+)\s+images/);
  return m ? +m[1] : null;
}
/** Dock buttons in order (visible): text or aria-label. */
export async function dockButtons(page, site) {
  return page.evaluate(([sel]) => [...document.querySelectorAll(`${sel} button, ${sel} label`)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'))
    .map((e) => ({ t: (e.innerText || '').trim().replace(/\s+/g, ' '), label: e.getAttribute('aria-label') || '', title: e.getAttribute('data-tip') || e.getAttribute('title') || '', on: e.classList.contains('is-on') || e.classList.contains('is-active') })), [H.S(site).dock]);
}

/** Canvas geometry after closing the phone sheet: the dark / mid fixture rects (screen px). */
export async function geometry(page, testInfo, site) {
  if (H.NARROW(testInfo)) await H.closeSheet(page, testInfo, site);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const p = await H.grab(page);
  return { p, ...H.pictures(p) };
}
export function union(a, b) {
  if (!a) return b; if (!b) return a;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), r = Math.max(a.x + a.w, b.x + b.w), bb = Math.max(a.y + a.h, b.y + b.h);
  return { x, y, w: r - x, h: bb - y, r, b: bb, cx: (x + r) / 2, cy: (y + bb) / 2 };
}
/** Set a range to `v` with a real thumb drag (opens the phone sheet first). */
export async function setRange(page, testInfo, site, name, v) {
  await H.ensurePanel(page, testInfo, site);
  const r = await H.dragRange(page, testInfo, site, name, v, { steps: 18 });
  // a drag lands within a step or two: nudge with the keyboard on desktop when needed (still real input)
  let cur = r.after.value;
  if (!isTouch(testInfo) && cur !== v) {
    const k = cur < v ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < Math.min(40, Math.abs(v - cur)); i++) await page.keyboard.press(k);
    await page.waitForTimeout(300);
    cur = (await H.rangeInfo(page, site, name)).value;
  }
  return cur;
}
/** Press the Fit button (pimg [data-act=fit] / draft #cv-zoomfit). */
export async function fit(page, testInfo, site) {
  if (H.NARROW(testInfo)) await H.closeSheet(page, testInfo, site);
  const b = await H.findBtn(page, 'body', /^(Fit|Fit all images|Fit all|Zoom to fit|Fit to screen)$/i);
  if (b) { await H.press(page, testInfo, b.x, b.y); await page.waitForTimeout(700); }
  else {
    const l = page.locator('[data-act="fit"]:visible, #cv-zoomfit:visible').first();
    if (await l.count()) { const c = await H.center(l); await H.press(page, testInfo, c.x, c.y); await page.waitForTimeout(700); }
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
}
