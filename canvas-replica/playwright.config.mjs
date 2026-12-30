// One command: DRAFT_URL='<preview url>' npm run check
// Viewports and DPRs mirror the acceptance matrix in spec/README.md.
import { defineConfig } from '@playwright/test';

const touch = { hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: './tests',
  outputDir: './out/artifacts',
  timeout: 90_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : 4,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: process.env.PW_JSON || 'out/results.json' }]],
  use: {
    browserName: 'chromium',
    actionTimeout: 10_000,
    navigationTimeout: 45_000,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-1440-dpr2', use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } },
    { name: 'phone-390-dpr2', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...touch } },
    { name: 'phone-390-dpr3', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...touch } },
    { name: 'landscape-844-dpr2', use: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, ...touch } },
  ],
});
