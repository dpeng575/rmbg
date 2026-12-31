// Capture the AI-region state screenshots from pimg.app into spec/img/ai-<state>-<viewport>.png.
// Read-only: opens the panel/dialog, switches modes, types into the command box. It never presses Generate,
// Cut out (AI), Go, Upscale or the Nano Banana fallback. The only Enter it sends is the local command "stack".
//   node scripts/capture-ai.mjs           (ONLY=390x844 to redo one viewport)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { UI, open, box, pressSel, setupSelected, deselect, typeCommand } from '../tests/helpers/ai.mjs';

const OUT = path.join(process.cwd(), 'spec', 'img');
fs.mkdirSync(OUT, { recursive: true });
const u = UI.pimg;
const VP = {
  '1440x900': { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  '390x844': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  '844x390': { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
};
const ti = (vp) => ({ project: { use: VP[vp] } });

async function withPage(browser, vp, fn) {
  const ctx = await browser.newContext(VP[vp]);
  const page = await ctx.newPage();
  try { await fn(page, ti(vp), !!VP[vp].hasTouch); }
  catch (e) { console.error(`  ! ${vp}: ${e.message.split('\n')[0]}`); }
  finally { await ctx.close(); }
}
async function save(page, state, vp, clip) {
  const file = path.join(OUT, `ai-${state}-${vp}.png`);
  await page.screenshot({ path: file, scale: 'css', ...(clip ? { clip } : {}) });
  console.log(`  ${path.relative(process.cwd(), file)} ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
async function railOpen(page, t, touch, images = ['light-1200x800.png']) {
  await open(page, 'pimg', { images });
  if (!touch) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
  if (images.length && !(await box(page, u.rail))) await deselect(page, t);
}
async function pressMode(page, t, sel, label) {
  const m = await page.evaluate(([s, label]) => { const e = [...document.querySelectorAll(s)].find((b) => b.innerText.replace(/\s+/g, ' ').trim() === label); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, [sel, label]);
  if (!m) throw new Error('mode not found ' + label);
  if (t.project.use.hasTouch) { const { tap } = await import('../lib/input.mjs'); await tap(page, m.x, m.y); } else await page.mouse.click(m.x, m.y);
  await page.waitForTimeout(500);
}

const browser = await chromium.launch();
const ONLY = process.env.ONLY;
const vps = Object.keys(VP).filter((v) => !ONLY || v === ONLY);
console.log('capturing AI states from pimg');
for (const vp of vps) {
  // badge (fresh browser)
  await withPage(browser, vp, async (page, t, touch) => {
    await railOpen(page, t, touch, []);
    const r = await box(page, u.rail);
    await save(page, 'badge', vp, { x: Math.max(0, r.x - 40), y: Math.max(0, r.y - 40), width: r.w + 80, height: r.h + 80 });
  });
  // panel (Make), panel cut out
  await withPage(browser, vp, async (page, t, touch) => {
    await railOpen(page, t, touch);
    await pressSel(page, t, u.rail); await page.waitForTimeout(1500);
    await save(page, 'panel', vp);
    if (vp !== '844x390') { await pressMode(page, t, u.panelModes, 'Cut out'); await save(page, 'panel-cutout', vp); }
  });
  // panel with the selected picture (wide layouts only: ≤720 hides the rail while a picture is selected)
  if (vp !== '390x844') await withPage(browser, vp, async (page, t) => {
    await setupSelected(page, t, 'pimg');
    await pressSel(page, t, u.rail); await page.waitForTimeout(1500);
    await save(page, 'panel-selected', vp);
  });
  // dialog from the dock, edit mode
  await withPage(browser, vp, async (page, t) => {
    await setupSelected(page, t, 'pimg');
    await pressSel(page, t, u.dockAi); await page.waitForTimeout(1500);
    await save(page, 'dialog', vp);
    if (vp !== '844x390') { await pressMode(page, t, u.dialogModes, 'Edit with words'); await save(page, 'dialog-edit', vp); }
  });
  // command box
  await withPage(browser, vp, async (page, t, touch) => {
    await open(page, 'pimg', { images: ['light-1200x800.png', 'dark-800x1200.png'] });
    if (!touch) { await page.mouse.move(5, 450); await page.keyboard.press('v'); }
    await typeCommand(page, t, 'pimg', 'stack');
    await save(page, 'cmd-plan', vp);
    if (vp === '844x390') return;
    await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    await save(page, 'cmd-done', vp);
    await typeCommand(page, t, 'pimg', 'zxqv blorp');
    await save(page, 'cmd-miss', vp);
    await page.keyboard.press('Escape'); // never Enter on the fallback
  });
}
await browser.close();
