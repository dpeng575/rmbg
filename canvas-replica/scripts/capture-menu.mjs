// Capture the menu-region state screenshots from pimg.app into spec/img/menu-<state>-<viewport>.png.
// Read-only: opens menus and submenus, never presses an AI / Nano Banana row.
//   node scripts/capture-menu.mjs            (pimg, the reference)
//   SITE=draft DRAFT_URL=... node scripts/capture-menu.mjs   (same states from the draft into out/menu-draft/)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { tap } from '../lib/input.mjs';
import { UI, openOne, findImage, openImageMenu, rowBox, hoverRow, readSub, blankPoint } from '../tests/helpers/menu.mjs';

const SITE = process.env.SITE || 'pimg';
const OUT = SITE === 'pimg' ? path.join(process.cwd(), 'spec', 'img') : path.join(process.cwd(), 'out', 'menu-draft');
fs.mkdirSync(OUT, { recursive: true });
const ui = UI[SITE];

const VP = {
  '1440x900': { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  '390x844': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  '844x390': { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
};

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext(VP[vp]);
  const page = await ctx.newPage();
  try { await openOne(page, SITE); await fn(page, !!VP[vp].hasTouch); }
  catch (e) { console.error(`  ! ${vp}: ${e.message}`); }
  finally { await ctx.close(); }
}
async function save(page, state, vp) {
  const file = path.join(OUT, `menu-${state}-${vp}.png`);
  await page.screenshot({ path: file, scale: 'css' });
  console.log(`  ${path.relative(process.cwd(), file)} ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
// pimg ≤720 / landscape: in Chromium touch emulation the first tap on a submenu row fires the compat
// mouseenter (opens) and then click (L1621 toggles it shut again), so a second tap is needed. Tap until open.
async function openSub(page, label, touch) {
  for (let i = 0; i < 2; i++) {
    const b = await rowBox(page, ui, label);
    if (!b) return false;
    if (touch) await tap(page, b.x + 40, b.y + b.h / 2); else await hoverRow(page, b);
    await page.waitForTimeout(300);
    if (await readSub(page, ui)) return true;
  }
  return false;
}

const browser = await chromium.launch();
console.log(`capturing menu states from ${SITE}`);

// 1. menu open via the platform gesture, all three viewports
const ONLY = process.env.ONLY; // e.g. ONLY=844x390 to redo one viewport
for (const vp of Object.keys(VP).filter((v) => !ONLY || v === ONLY)) {
  await withPage(browser, vp, async (page, touch) => {
    await openImageMenu(page, ui, touch);
    await save(page, vp === '1440x900' ? 'desktop-rightclick' : vp === '390x844' ? 'phone-longpress' : 'landscape', vp);
    // 2. Nano Banana 3 submenu: flyout on >720 px, inline on ≤720 px
    if (await openSub(page, 'Nano Banana 3 AI', touch)) {
      await save(page, vp === '1440x900' ? 'desktop-nano-flyout' : vp === '390x844' ? 'phone-nano-expanded' : 'landscape-nano-flyout', vp);
    } else console.error(`  ! ${vp}: Nano Banana 3 submenu did not open`);
  });
}

if (!ONLY || ONLY === '390x844') {
// 3. phone toolbars: nothing selected, picture selected, Settings sheet opened from the dock
await withPage(browser, '390x844', async (page) => {
  const bp = await blankPoint(page);
  await tap(page, bp.x, bp.y); await page.waitForTimeout(500);
  await save(page, 'phone-default-toolbars', '390x844');
  const { inside } = await findImage(page);
  await tap(page, inside.x, inside.y); await page.waitForTimeout(500);
  await save(page, 'phone-selected-toolbars', '390x844');
  const settings = page.locator(ui.dock).getByRole('button', { name: 'Settings', exact: true });
  const sb = await settings.boundingBox();
  if (sb) { await tap(page, sb.x + sb.width / 2, sb.y + sb.height / 2); await page.waitForTimeout(500); await save(page, 'phone-settings-sheet', '390x844'); }
});

}
if (!ONLY || ONLY === '1440x900') {
// 4. desktop canvas menu (right-click on empty canvas)
await withPage(browser, '1440x900', async (page) => {
  const { img } = await findImage(page);
  const x = Math.max(120, img.x - 60), y = img.y + img.h / 2;
  await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(400);
  await save(page, 'desktop-canvas', '1440x900');
});

}
await browser.close();
