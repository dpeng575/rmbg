// Hard zero-console-error gate (REG-085, REG-097). Functional tests only record console errors
// (lib/console.mjs recordConsole); this file is where any console error, page error or failed request fails the run.
import { test, expect } from '@playwright/test';
import { openSite } from '../lib/sites.mjs';
import { isTouch, mouseDrag, touchDrag, tap } from '../lib/input.mjs';

test('[REG-085] draft loads with zero console errors', async ({ page }) => {
  const { errors } = await openSite(page, 'draft', { images: [] });
  await page.waitForTimeout(2000);
  expect(errors, 'console errors on load').toEqual([]);
});

test('[REG-085][REG-097] add, select and drag images: zero console errors, no long tasks over 200 ms', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    window.__long = [];
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch {}
  });
  const { errors } = await openSite(page, 'draft');
  const box = await page.locator('#cv-canvas').boundingBox();
  const cx = box.x + box.width * 0.35, cy = box.y + box.height * 0.45;
  await page.evaluate(() => { window.__long.length = 0; });
  if (isTouch(testInfo)) { await tap(page, cx, cy); await touchDrag(page, cx, cy, cx + 60, cy + 40); }
  else { await page.mouse.click(cx, cy); await mouseDrag(page, cx, cy, cx + 120, cy + 60, { steps: 30 }); }
  await page.waitForTimeout(800);
  const long = await page.evaluate(() => window.__long.filter((d) => d > 200));
  expect(errors, 'console errors during basic use').toEqual([]);
  expect(long, 'long tasks > 200 ms while dragging').toEqual([]);
});
