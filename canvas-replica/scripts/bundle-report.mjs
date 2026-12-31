// out/report.html + every image it shows → out/report-bundle.zip (images downscaled to ≤ MAXW px wide),
// small enough to attach to an issue. Usage: node scripts/bundle-report.mjs [MAXW=900] [--compare-only]
// --compare-only keeps only the side-by-side images (failure screenshots are left out of the zip).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PNG } from 'pngjs';

const MAXW = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 900);
const COMPARE_ONLY = process.argv.includes('--compare-only');
const OUT = path.resolve('out'), B = path.join(OUT, 'bundle');
fs.rmSync(B, { recursive: true, force: true });
fs.mkdirSync(path.join(B, 'img'), { recursive: true });

function shrink(src, dst) {
  const p = PNG.sync.read(fs.readFileSync(src));
  const k = Math.max(1, Math.ceil(p.width / MAXW));
  if (k === 1) { fs.copyFileSync(src, dst); return; }
  const w = Math.floor(p.width / k), h = Math.floor(p.height / k);
  const o = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const acc = [0, 0, 0, 0];
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
      const i = ((y * k + dy) * p.width + (x * k + dx)) * 4;
      for (let c = 0; c < 4; c++) acc[c] += p.data[i + c];
    }
    const j = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) o.data[j + c] = Math.round(acc[c] / (k * k));
  }
  fs.writeFileSync(dst, PNG.sync.write(o, { colorType: 2 }));
}

let html = fs.readFileSync(path.join(OUT, 'report.html'), 'utf8');
const map = new Map();
const notCompare = (rel) => !/\/attachments\/compare-|^compare\//.test(rel);
if (COMPARE_ONLY) html = html.replace(/<a[^>]*href="([^"]+\.png)"[^>]*>\s*<img[^>]*>\s*<\/a>|<img[^>]*src="([^"]+\.png)"[^>]*>/g,
  (m, a, b) => (notCompare(a || b) ? '<span class="muted">[screenshot: full report only]</span>' : m));
html = html.replace(/(src|href)="((?:artifacts|compare)[^"]+\.png)"/g, (m, attr, rel) => {
  if (!map.has(rel)) {
    const name = `img/${String(map.size).padStart(4, '0')}.png`;
    try { shrink(path.join(OUT, decodeURIComponent(rel)), path.join(B, name)); } catch { fs.copyFileSync(path.join(OUT, rel), path.join(B, name)); }
    map.set(rel, name);
  }
  return `${attr}="${map.get(rel)}"`;
});
fs.writeFileSync(path.join(B, 'report.html'), html);
const zip = path.join(OUT, 'report-bundle.zip');
fs.rmSync(zip, { force: true });
execFileSync('python3', ['-c', `import shutil; shutil.make_archive(${JSON.stringify(zip.replace(/\.zip$/, ''))}, 'zip', ${JSON.stringify(B)})`]);
console.log(`${zip}  ${map.size} images, ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB`);
