# canvas-replica

Spec pack and regression scripts for the canvas editor (`/combine-images`, `/before-after-photo-maker`) that copies
pimg.app. Built in DONG-69. **Nothing here changes the site.**

| What | Where |
|---|---|
| Spec per region (source + hashes, state screenshots, controls, interactions, key CSS) | `spec/<region>.md`, `spec/img/` |
| Intentional differences from pimg (everything else is 1:1) | `spec/deviations.md` |
| Every item dong peng raised, one line each | `regressions.md` |
| Playwright cases (titles start with the spec / regression IDs) | `tests/*.spec.mjs` |
| Baseline results | `baseline/` |

## Regions

| Region | Spec | Tests | Covers |
|---|---|---|---|
| Board | `spec/board.md` | `tests/board.spec.mjs` | "New board" blank page, frame, resize, remove (batch 1) |
| Text | `spec/text.md` | `tests/text.spec.mjs` | text tool, editing, style bar (batch 1) |
| Crop | `spec/crop.md` | `tests/crop.spec.mjs` | crop / rotate-to-fit, against imglarger (batch 1) |
| Menu | `spec/menu.md` | `tests/menu.spec.mjs` | image context menu, phone toolbars (batch 1) |
| Dock | `spec/dock.md` | `tests/dock.spec.mjs` | bottom toolbar, view bar, left rail, exports (batch 2) |
| Panel | `spec/panel.md` | `tests/panel.spec.mjs` | right settings panel / phone bottom sheet (batch 2) |
| Merge | `spec/merge.md` | `tests/merge.spec.mjs` | merging 2–9 pictures, gap, border, background (batch 2) |
| AI | `spec/ai.md` | `tests/ai.spec.mjs` | Nano Banana panel, cutout, command box (Q2), "New" badge (Q3) (batch 2) |
| Popups | `spec/popup.md` | `tests/popup.spec.mjs` | size presets, Done / download, Adjust each picture, Shortcuts (batch 2) |
| Dialogs | `spec/dialogs.md` | `tests/dialogs.spec.mjs` | the four dialogs behind the image menu (Q1) (batch 2) |
| Canvas | `spec/canvas.md` | `tests/canvas.spec.mjs` | add, zoom, pan, select, snap, marquee, keyboard, canvas menu, autosave (batch 2) |
| Console | n/a | `tests/console.spec.mjs` | zero console errors on the draft |

## Run

```bash
cd canvas-replica
npm install
npx playwright install chromium        # once
DRAFT_URL="https://gefeisites.dpeng575.workers.dev/_preview/<token>/combine-images" npm run check
```

`npm run check` runs every case on 4 projects (desktop 1440×900 DPR2 with a real mouse; phone 390×844 DPR2 and DPR3,
and landscape 844×390 DPR2, with real CDP touch), then writes:

- `out/report.html`: pass/fail per test and project, error text, failure screenshots, and side-by-side images
  (left = pimg / imglarger, right = draft)
- `out/report-bundle.zip`: the same report with downscaled images. `node scripts/bundle-report.mjs 640 --compare-only`
  keeps only the side-by-side images (about 9 MB for a full run), small enough to attach to an issue

Useful variants:

```bash
npm run check -- tests/crop.spec.mjs --project=phone-390-dpr2    # one file / one project
CONSOLE_GATE=strict npm run check                                # every test fails on console errors
npm run source:check                                             # has pimg / imglarger shipped new code since the spec?
node scripts/baseline-md.mjs "Baseline <date> — <target>" > baseline/<date>-<target>.md
```

## Rules the scripts follow

- Read-only on pimg.app and imglarger: no AI, upscale, cutout, payment or login is ever pressed. Menus are opened and
  their labels checked; that is all.
- Console errors: every test records them in the report, and `tests/console.spec.mjs` is the hard zero-error gate.
  This keeps a single page-load error from hiding every functional result.
- Network errors on `page.goto` are retried up to 3 times (`lib/sites.mjs`); a test that still times out is
  inconclusive, not a product failure.
