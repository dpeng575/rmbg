// Capture the dialogs-region state screenshots from pimg.app into spec/img/dlg-<state>-<viewport>.png.
// Local canvas operations only (crop presets, straighten, split, passport hand-off). Never presses an AI row.
//   node scripts/capture-dialogs.mjs            ONLY=390x844 to redo one viewport
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { mouseDrag, touchDrag } from '../lib/input.mjs';
import * as D from '../tests/helpers/dialogs.mjs';

const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
const VP = {
  '1440x900': { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  '390x844': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  '844x390': { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
};
async function save(page, state, vp) {
  const file = path.join(OUT, `dlg-${state}-${vp}.png`);
  fs.writeFileSync(file, await D.shot(page)); // D.shot falls back to CDP when web fonts stall
  console.log(`  ${path.relative(process.cwd(), file)} ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
async function run(browser, vp, images, fn) {
  const ctx = await browser.newContext(VP[vp]);
  const page = await ctx.newPage();
  try { const S = await D.open(page, 'pimg', images); await fn(S, page, !!VP[vp].hasTouch); }
  catch (e) { console.error(`  ! ${vp}: ${e.message.split('\n')[0]}`); }
  finally { await ctx.close(); }
}

const browser = await chromium.launch();
const ONLY = process.env.ONLY;
for (const vp of Object.keys(VP).filter((v) => !ONLY || v === ONLY)) {
  console.log(vp);
  // 1. Crop to a size: presets popup, then a preset picked
  await run(browser, vp, undefined, async (S, page, touch) => {
    await D.pressMenuRow(S, 'presets', touch);
    await page.waitForTimeout(400);
    await save(page, 'presets-open', vp);
    await D.searchPresets(page, touch, 'passport');
    await save(page, 'presets-search', vp);
    await D.searchPresets(page, touch, '');
    const pr = await D.readPresets(page);
    const it = pr.items.find((i) => i.name === 'Instagram post, square');
    await D.press(page, touch, it.x + it.w / 2, it.y + it.h / 2);
    await page.waitForTimeout(600);
    await save(page, 'presets-picked', vp);
  });
  // 2. Straighten dialog, then a corner dragged
  await run(browser, vp, undefined, async (S, page, touch) => {
    await D.pressMenuRow(S, 'straighten', touch);
    await page.waitForTimeout(500);
    await save(page, 'straighten', vp);
    const c = (await D.readDialog(page, 'Straighten')).canvas;
    const dx = Math.round(c.w * 0.25), dy = Math.round(c.h * 0.2);
    if (touch) await touchDrag(page, c.x + 2, c.y + 2, c.x + 2 + dx, c.y + 2 + dy); else await mouseDrag(page, c.x + 2, c.y + 2, c.x + 2 + dx, c.y + 2 + dy);
    await page.waitForTimeout(300);
    await save(page, 'straighten-dragged', vp);
  });
  // 3. Split 3 × 3 (submenu, then result)
  await run(browser, vp, undefined, async (S, page, touch) => {
    await D.splitVia(S, '3 × 3 grid', touch);
    await page.waitForTimeout(400);
    await save(page, 'split-3x3', vp);
  });
  // 4. Passport photo sheet hand-off page (editor + sheet preview)
  await run(browser, vp, undefined, async (S, page, touch) => {
    await D.pressMenuRow(S, 'passport', touch);
    await page.waitForURL(/passport-photo-4x6-template/, { timeout: 30000, waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3500);
    await page.evaluate(() => scrollTo(0, 380));
    await page.waitForTimeout(400);
    await save(page, 'passport', vp);
  });
}
await browser.close();
