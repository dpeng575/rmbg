// Open each side in a comparable state: page loaded, banners dismissed, the same fixture images added.
import path from 'node:path';
import { PIMG_URL, IMGLARGER_URL, draftUrl } from './targets.mjs';
import { watchConsole } from './console.mjs';

export const FIX = (name) => path.join(process.cwd(), 'fixtures', name);
export const DEFAULT_IMAGES = ['light-1200x800.png', 'dark-800x1200.png'];

export const SITES = {
  pimg: {
    url: () => PIMG_URL,
    fileInput: 'input[type=file]',
    canvas: 'canvas.pc-cv',
  },
  draft: {
    url: () => draftUrl(),
    fileInput: '#cv-file',
    canvas: '#cv-canvas',
  },
};

/** page.goto with up to 3 tries on network errors (flaky CI / sandbox networks); real HTTP errors are not retried. */
export async function gotoRetry(page, url, opts) {
  let last;
  for (let i = 0; i < 3; i++) {
    try { return await page.goto(url, opts); } catch (e) {
      last = e;
      if (!/net::ERR_|Timeout/.test(e.message)) throw e;
      await page.waitForTimeout(2000 * (i + 1));
    }
  }
  throw last;
}

async function dismissBanners(page) {
  // draft analytics consent (bottom bar) — Decline keeps analytics off during tests
  const decline = page.getByRole('button', { name: /^Decline$/ });
  if (await decline.count()) await decline.first().click({ timeout: 2000 }).catch(() => {});
}

/**
 * Open `site` ('pimg' | 'draft'), clear local autosave so every run starts empty,
 * optionally add fixture images. Returns { errors } — the console/pageerror sink.
 */
export async function openSite(page, site, { images = DEFAULT_IMAGES } = {}) {
  const s = SITES[site];
  const errors = watchConsole(page);
  const url = s.url();
  await gotoRetry(page, url, { waitUntil: 'domcontentloaded' });
  // both apps autosave to IndexedDB/localStorage; wipe it so state from a previous test cannot leak in
  await page.evaluate(async () => {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    try { const dbs = (await indexedDB.databases?.()) || []; await Promise.all(dbs.map((d) => new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }))); } catch {}
  });
  await gotoRetry(page, url, { waitUntil: 'networkidle' });
  await dismissBanners(page);
  if (images && images.length) {
    await page.locator(s.fileInput).first().setInputFiles(images.map(FIX));
    await page.waitForTimeout(1800);
  }
  await page.waitForTimeout(300);
  return { errors, site: s };
}

export async function openImglarger(page) {
  const errors = watchConsole(page);
  await gotoRetry(page, IMGLARGER_URL, { waitUntil: 'networkidle' });
  return { errors };
}
