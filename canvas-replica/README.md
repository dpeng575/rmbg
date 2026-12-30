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
- `out/report-bundle.zip`: the same report with downscaled images, small enough to attach to an issue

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
