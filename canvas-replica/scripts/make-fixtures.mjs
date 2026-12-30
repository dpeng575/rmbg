// Deterministic test images, so pimg and the draft get identical input.
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'fixtures');
fs.mkdirSync(dir, { recursive: true });

function make(name, w, h, paint) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = paint(x, y, w, h);
    const i = (y * w + x) * 4;
    png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255;
  }
  fs.writeFileSync(path.join(dir, name), PNG.sync.write(png));
}

// light landscape with a corner marker, so rotation/crop direction is visible
make('light-1200x800.png', 1200, 800, (x, y, w, h) => {
  if (x < 120 && y < 120) return [230, 60, 60];
  const t = x / w; return [235 - 20 * t, 240 - 10 * t, 250];
});
// dark portrait (guide-line / slider visibility on dark images)
make('dark-800x1200.png', 800, 1200, (x, y) => {
  if (x > 680 && y > 1080) return [60, 200, 90];
  return [24 + ((x >> 6) & 1) * 10, 26, 34 + ((y >> 6) & 1) * 10];
});
// mid-tone square
make('mid-900x900.png', 900, 900, (x, y) => [120 + (x % 90), 140, 160 + (y % 60)]);
console.log('fixtures written to', dir);
