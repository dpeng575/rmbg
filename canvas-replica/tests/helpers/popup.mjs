// Popup-region helpers: site-agnostic selectors (pimg .pc-* / draft #cv-* .cv-*) and the user flows that open
// each popup with real input. POPUP_SUT=pimg runs tests/popup.spec.mjs against pimg to sanity-check the assertions.
import { isTouch, touchStart, touchMove, touchEnd } from '../../lib/input.mjs';
import { open, press, pressEl, center } from './board.mjs';

export const SUT = process.env.POPUP_SUT || 'draft';

export const P = {
  // size presets popup (crop › Sizes chip)
  selectAll: '[data-act="select-all"]:visible, #cv-selallbtn:visible',
  crop: '[data-act="crop"]:visible, #cv-dock [data-sel="cropbtn"]:visible',
  sizes: '[data-act="presets"]:visible, #cv-crop-sizes:visible',
  presets: '.pc-presets, #cv-croppresets',
  presetsTitle: '.pc-presets-h b, .cv-croppresets-t',
  psearch: '.pc-psearch, #cv-psearch',
  plist: '.pc-plist, #cv-presets-grid',
  pgroup: '.pc-pg, .cv-pgroup',
  pgrid: '.pc-pgrid, .cv-pgrid',
  pitem: '.pc-pi, .cv-presetcard',
  cropCancel: '[data-act="crop-cancel"]:visible, #cv-crop-cancel:visible',
  // Done popup (batch results)
  batch: '.pc-grp[data-for="multi"] [data-act="batch"]:visible, .pc-grp[data-for="one"] [data-act="batch"]:visible, [data-act="batch"]:visible, #cv-dock-batch:visible',
  run: '[data-act="brun"]:visible, .cv-batchgo:visible',
  done: '.pc-res:not([hidden]), .cv-batchmodal',
  doneCard: '.pc-res:not([hidden]) .pc-res-card, .cv-batchmodal-card',
  doneTitle: '.pc-res:not([hidden]) .pc-res-card > .pc-h, .cv-batchmodal-t',
  doneClose: '.pc-res:not([hidden]) [data-act="res-close"], .cv-batchmodal-x',
  doneSum: '.pc-res:not([hidden]) .pc-res-sum, .cv-batchmodal .cv-batchsum',
  doneThumb: '.pc-res:not([hidden]) .pc-res-list img, .cv-batchmodal .cv-batchresult img',
  doneRow: '.pc-res:not([hidden]) .pc-res-list li, .cv-batchresult',
  doneZip: '.pc-res:not([hidden]) [data-act="res-zip"], .cv-batchmodal .cv-bres-btn.cv-btn-primary',
  doneBtns: '.pc-res:not([hidden]) .pc-res-acts .pc-pill:not([hidden]), .cv-batchmodal .cv-bres-btn:not([hidden])',
  doneRowDl: '.pc-res:not([hidden]) [data-r-dl], .cv-batchmodal .cv-bres-dl',
  // Adjust each picture (batch crop step)
  dlg: '.pc-dlg, .cv-frdlg',
  dlgCard: '.pc-dlg .pc-dlg-in, .cv-frdlg > *',
  dlgClose: '.pc-dlg .pc-dlg-x, .cv-frdlg .cv-batchmodal-x',
  // Shortcuts popup
  help: '[data-act="help"]:visible, #cv-shortcutbtn:visible, #cv-keys:visible',
  helpWrap: '.pc-help, #cv-keysmodal',
  helpCard: '.pc-help-card, .cv-keysmodal-card',
  helpClose: '.pc-help .pc-help-x, #cv-keys-close',
  helpRows: '.pc-help dl dt, #cv-keysmodal dl dt',
};

/** Visible = has boxes and is not visibility:hidden (offsetParent is null for fixed popups). */
const dom = (s) => s.replace(/:visible/g, '');
export async function visible(page, sel) {
  sel = dom(sel);
  return page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0), sel);
}
export async function waitVisible(page, sel, want = true, timeout = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { if ((await visible(page, sel)) === want) return true; await page.waitForTimeout(100); }
  return false;
}
/** Fail fast (short timeout) with a readable message when a control does not exist on this side. */
export async function need(page, sel, what, timeout = 3000) {
  if (!(await waitVisible(page, sel, true, timeout))) throw new Error(`${what} not found (${sel})`);
}
export async function rect(page, sel) {
  sel = dom(sel);
  return page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, sel);
}
export async function css(page, sel, props) {
  sel = dom(sel);
  return page.evaluate(([s, props]) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null; const c = getComputedStyle(e); return Object.fromEntries(props.map((p) => [p, c.getPropertyValue(p)])); }, [sel, props]);
}

/** Scroll a control to the middle of its scroll box (phone sheets: the floating command bar covers the sheet's bottom edge). */
export async function centerInView(page, sel) {
  await page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (e) e.scrollIntoView({ block: 'center' }); }, dom(sel));
  await page.waitForTimeout(250);
}

/** Press the part of a control that is really on top (a floating bar may cover part of it), like a user would. */
export async function pressHit(page, testInfo, sel) {
  await page.locator(sel).first().scrollIntoViewIfNeeded().catch(() => {});
  const pt = await page.evaluate((s) => {
    const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null;
    const r = e.getBoundingClientRect();
    for (const fy of [0.5, 0.3, 0.15, 0.7, 0.85]) for (const fx of [0.5, 0.3, 0.7]) {
      const x = r.x + r.width * fx, y = r.y + r.height * fy, t = document.elementFromPoint(x, y);
      if (t && (t === e || e.contains(t))) return { x, y };
    }
    return null;
  }, dom(sel));
  if (!pt) throw new Error('control is covered everywhere: ' + sel);
  await press(page, testInfo, pt.x, pt.y);
}

/** Select every picture on the canvas the way a user does (pimg starts with added pictures selected, the draft does not). */
export async function selectAllPics(page, testInfo) {
  if (await visible(page, P.selectAll)) { await pressEl(page, testInfo, page.locator(P.selectAll)); await page.waitForTimeout(400); }
}

/** One picture → crop mode → Sizes chip → presets popup open. */
export async function openPresetsPopup(page, testInfo, site = SUT) {
  const o = await open(page, site, { images: ['light-1200x800.png'] });
  await selectAllPics(page, testInfo);
  await need(page, P.crop, 'Crop button for the selected picture');
  await pressEl(page, testInfo, page.locator(P.crop));
  await page.waitForTimeout(500);
  await need(page, P.sizes, 'Crop toolbar "Sizes" chip');
  await pressEl(page, testInfo, page.locator(P.sizes));
  await page.waitForTimeout(400);
  await need(page, P.presets, 'Size presets popup');
  return o;
}

/** Two pictures selected → dock Batch → Process → Done popup open. */
export async function openDonePopup(page, testInfo, site = SUT, { images } = {}) {
  const o = await open(page, site, images ? { images } : undefined);
  await selectAllPics(page, testInfo);
  await need(page, P.batch, 'Dock "Batch" button for the selected pictures');
  await pressEl(page, testInfo, page.locator(P.batch));
  await page.waitForTimeout(600);
  await need(page, P.run, '"Process N pictures" button');
  await pressHit(page, testInfo, P.run);
  if (!(await waitVisible(page, P.done, true, 15000))) throw new Error('Done popup did not open after Process');
  // reaching Process can scroll the page (landscape: the panel runs below the fold); come back to the editor like a user would
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  return o;
}

/** Two pictures → Batch → + Add step › Crop → "Adjust each picture" dialog open. */
export async function openAdjustPopup(page, testInfo, site = SUT) {
  const o = await open(page, site);
  await selectAllPics(page, testInfo);
  await need(page, P.batch, 'Dock "Batch" button for the selected pictures');
  await pressEl(page, testInfo, page.locator(P.batch));
  await page.waitForTimeout(600);
  const add = page.locator('[data-act="badd"]:visible, button.cv-batchadd:visible').filter({ hasText: /Add step/ });
  if (!(await add.count())) throw new Error('"+ Add step" button not found in the Batch panel');
  await pressEl(page, testInfo, add);
  await page.waitForTimeout(300);
  const cropStep = page.locator('[data-step="crop"]:visible, .cv-batchmenu-i:visible').filter({ hasText: /Crop to ratio or size/ });
  if (!(await cropStep.count())) throw new Error('"Crop to ratio or size" step not in the Add step menu');
  await pressEl(page, testInfo, cropStep);
  await page.waitForTimeout(400);
  const fr = page.locator('.pc-frbtn:visible, button:visible').filter({ hasText: /^Adjust each picture$/ });
  if (!(await fr.count())) throw new Error('"Adjust each picture" button not found on the crop step');
  await pressEl(page, testInfo, fr);
  if (!(await waitVisible(page, P.dlg, true, 5000))) throw new Error('"Adjust each picture" dialog did not open');
  await page.waitForTimeout(400);
  return o;
}

/** Shortcuts popup from the top-right Help button. */
export async function openHelp(page, testInfo, site = SUT) {
  const o = await open(page, site, { images: [] });
  await need(page, P.help, 'Help (Keyboard shortcuts) button');
  await pressEl(page, testInfo, page.locator(P.help));
  if (!(await waitVisible(page, P.helpCard, true, 3000))) throw new Error('Shortcuts popup did not open');
  return o;
}

/** Wheel (mouse) or one-finger swipe (touch) over a point; returns window.scrollY after. */
export async function scrollAt(page, testInfo, x, y, dy = 600) {
  if (isTouch(testInfo)) {
    await touchStart(page, [{ x, y }]);
    for (let i = 1; i <= 10; i++) { await touchMove(page, [{ x, y: y - (dy / 2) * (i / 10) }]); await page.waitForTimeout(16); }
    await touchEnd(page);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, dy);
  }
  await page.waitForTimeout(400);
  return page.evaluate(() => window.scrollY);
}

export { open, press, pressEl, center };
