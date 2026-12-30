// Real input only: page.mouse for mouse, CDP Input.dispatchTouchEvent for touch.
// No element.click(), no synthetic dispatchEvent — those skip the hit-testing and
// pointer-capture paths that most regressions live in.

async function cdp(page) {
  if (!page.__cdp) page.__cdp = await page.context().newCDPSession(page);
  return page.__cdp;
}

const pt = (x, y, id = 0) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 });

export async function touchStart(page, points) {
  await (await cdp(page)).send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.map((p, i) => pt(p.x, p.y, p.id ?? i)) });
}
export async function touchMove(page, points) {
  await (await cdp(page)).send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points.map((p, i) => pt(p.x, p.y, p.id ?? i)) });
}
export async function touchEnd(page) {
  await (await cdp(page)).send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

export async function tap(page, x, y) {
  await touchStart(page, [{ x, y }]);
  await page.waitForTimeout(40);
  await touchEnd(page);
  await page.waitForTimeout(120);
}

export async function longPress(page, x, y, ms = 650) {
  await touchStart(page, [{ x, y }]);
  await page.waitForTimeout(ms);
  await touchEnd(page);
  await page.waitForTimeout(150);
}

/** One-finger drag from (x0,y0) to (x1,y1) in `steps` moves. */
export async function touchDrag(page, x0, y0, x1, y1, { steps = 12, holdMs = 0 } = {}) {
  await touchStart(page, [{ x: x0, y: y0 }]);
  if (holdMs) await page.waitForTimeout(holdMs);
  for (let i = 1; i <= steps; i++) {
    await touchMove(page, [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }]);
    await page.waitForTimeout(16);
  }
  await touchEnd(page);
  await page.waitForTimeout(150);
}

/** Two-finger pinch around (cx,cy): fingers move from d0 to d1 apart. */
export async function pinch(page, cx, cy, d0, d1, { steps = 12 } = {}) {
  const pts = (d) => [{ x: cx - d / 2, y: cy, id: 0 }, { x: cx + d / 2, y: cy, id: 1 }];
  await touchStart(page, pts(d0));
  for (let i = 1; i <= steps; i++) { await touchMove(page, pts(d0 + ((d1 - d0) * i) / steps)); await page.waitForTimeout(16); }
  await touchEnd(page);
  await page.waitForTimeout(150);
}

/** Mouse drag with intermediate moves, optional modifier key held. */
export async function mouseDrag(page, x0, y0, x1, y1, { steps = 15, key } = {}) {
  if (key) await page.keyboard.down(key);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps });
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
  await page.waitForTimeout(120);
}

/** Mouse drag that pauses mid-gesture so callers can observe the "during drag" state. */
export async function mouseDragHold(page, x0, y0, x1, y1, during, { steps = 10 } = {}) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps });
  const r = await during();
  await page.mouse.up();
  await page.waitForTimeout(120);
  return r;
}

/** Cursor shown at a point: computed cursor of the top element there (canvas apps set it on the canvas/wrapper). */
export async function cursorAt(page, x, y) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(60);
  return page.evaluate(([x, y]) => {
    let el = document.elementFromPoint(x, y);
    while (el) { const c = getComputedStyle(el).cursor; if (c && c !== 'auto') return c; el = el.parentElement; }
    return 'auto';
  }, [x, y]);
}

export const isTouch = (testInfo) => !!testInfo.project.use.hasTouch;
