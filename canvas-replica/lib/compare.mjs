// Side-by-side images: left = original (pimg / imglarger), right = draft.
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const LEFT_BAR = [236, 72, 153];   // pimg pink header strip
const RIGHT_BAR = [37, 99, 235];   // draft blue header strip

export function sideBySide(leftBuf, rightBuf) {
  const a = PNG.sync.read(leftBuf), b = PNG.sync.read(rightBuf);
  const gap = 16, bar = 12;
  const W = a.width + gap + b.width, H = Math.max(a.height, b.height) + bar;
  const out = new PNG({ width: W, height: H });
  out.data.fill(255);
  const blit = (src, ox, color) => {
    for (let y = 0; y < bar; y++) for (let x = 0; x < src.width; x++) {
      const i = (y * W + ox + x) * 4; out.data[i] = color[0]; out.data[i + 1] = color[1]; out.data[i + 2] = color[2]; out.data[i + 3] = 255;
    }
    for (let y = 0; y < src.height; y++) src.data.copy(out.data, ((y + bar) * W + ox) * 4, y * src.width * 4, (y + 1) * src.width * 4);
  };
  blit(a, 0, LEFT_BAR);
  blit(b, a.width + gap, RIGHT_BAR);
  return PNG.sync.write(out);
}

/** Attach a pimg|draft side-by-side to the test, and keep both halves. */
export async function attachCompare(testInfo, name, leftBuf, rightBuf) {
  const dir = path.join(process.cwd(), 'out', 'compare');
  fs.mkdirSync(dir, { recursive: true });
  const slug = `${testInfo.project.name}__${name}`.replace(/[^\w.-]+/g, '_');
  const file = path.join(dir, `${slug}.png`);
  fs.writeFileSync(file, sideBySide(leftBuf, rightBuf));
  await testInfo.attach(`compare:${name}`, { path: file, contentType: 'image/png' });
  return file;
}

/** Fraction of pixels in a PNG buffer that match a predicate — cheap pixel assertions. */
export function pixelShare(buf, pred, rect) {
  const p = PNG.sync.read(buf);
  const x0 = rect ? Math.max(0, Math.round(rect.x)) : 0, y0 = rect ? Math.max(0, Math.round(rect.y)) : 0;
  const x1 = rect ? Math.min(p.width, Math.round(rect.x + rect.width)) : p.width;
  const y1 = rect ? Math.min(p.height, Math.round(rect.y + rect.height)) : p.height;
  let hit = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * p.width + x) * 4; n++;
    if (pred(p.data[i], p.data[i + 1], p.data[i + 2], p.data[i + 3])) hit++;
  }
  return n ? hit / n : 0;
}
