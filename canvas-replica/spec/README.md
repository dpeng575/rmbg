# Canvas replica spec pack

The written spec of the original (pimg.app) that the draft canvas copies. Everything not listed in
[`deviations.md`](deviations.md) is copied 1:1.

## Layout

| Path | What |
|---|---|
| `spec/<region>.md` | one file per region: source, state screenshots, controls, interactions, key CSS |
| `spec/img/<region>-<state>-<viewport>.png` | state screenshots, viewport ∈ `1440x900`, `390x844`, `844x390` |
| `spec/deviations.md` | intentional differences from pimg. Everything else is 1:1 |
| `regressions.md` | every item dong peng has raised, one line each. Every round must pass it |
| `tests/<region>.spec.mjs` | Playwright cases. Titles start with the spec/regression ID |
| `baseline/<date>-<target>.md` | failure list of a baseline run |

## Regions

| Region | Spec | Tests | Covers |
|---|---|---|---|
| Board | `board.md` | `../tests/board.spec.mjs` | "New board" blank page, frame, resize, remove (batch 1) |
| Text | `text.md` | `../tests/text.spec.mjs` | text tool, editing, style bar (batch 1) |
| Crop | `crop.md` | `../tests/crop.spec.mjs` | crop / rotate-to-fit, against imglarger (batch 1) |
| Menu | `menu.md` | `../tests/menu.spec.mjs` | image context menu, phone toolbars (batch 1) |
| Dock | `dock.md` | `../tests/dock.spec.mjs` | bottom toolbar, view bar, left rail, exports (batch 2) |
| Panel | `panel.md` | `../tests/panel.spec.mjs` | right settings panel / phone bottom sheet (batch 2) |
| Merge | `merge.md` | `../tests/merge.spec.mjs` | merging 2–9 pictures, gap, border, background (batch 2) |
| AI | `ai.md` | `../tests/ai.spec.mjs` | Nano Banana panel, cutout, command box (Q2), "New" badge (Q3) (batch 2) |
| Popups | `popup.md` | `../tests/popup.spec.mjs` | size presets, Done / download, Adjust each picture, Shortcuts (batch 2) |
| Dialogs | `dialogs.md` | `../tests/dialogs.spec.mjs` | the four dialogs behind the image menu (Q1) (batch 2) |
| Canvas | `canvas.md` | `../tests/canvas.spec.mjs` | add, zoom, pan, select, snap, marquee, keyboard, canvas menu, autosave (batch 2) |
| Console | n/a | `../tests/console.spec.mjs` | zero console errors on the draft |

## IDs

- Spec items: `BOARD-01`, `TEXT-01`, `CROP-01`, `MENU-01`, `DOCK-01`, `PANEL-01`, `MERGE-01`, `AI-01`, `POPUP-01`, `DLG-01`, `CANVAS-01` … (one per control or interaction row)
- Regression items: `REG-001` … (see `regressions.md`)
- A test title always starts with the IDs it covers, e.g. `[BOARD-07][REG-041] dragging a board does not draw a marquee`.

## Acceptance matrix

| Project | Viewport | DPR | Input |
|---|---|---|---|
| `desktop-1440-dpr2` | 1440×900 | 2 | real mouse + keyboard |
| `phone-390-dpr2` | 390×844 | 2 | real touch (CDP) |
| `phone-390-dpr3` | 390×844 | 3 | real touch (CDP) |
| `landscape-844-dpr2` | 844×390 | 2 | real touch (CDP) |

Console errors, page errors and failed requests on the draft are recorded by every test and gated to zero by
`tests/console.spec.mjs` (third-party analytics and browser-cancelled requests are ignored; see `lib/console.mjs`).

## Source snapshot

Captured 2026-12-30 from `https://pimg.app/` (the editor lives on the home page). On 12-30 pimg shipped a new build:
the bundle file names changed and code comments are now stripped, but the engine code and line count (4066) are
identical to the 12-29 build, so line references are unchanged.

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` (editor engine) | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` (editor styles) | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| `https://pimg.app/tc8i/23fb652dc553.css` (site styles) | `1b4285bec137a4a477a42d898aea506c33cd57aebd1a1d62e23da108713f771a` |
| `https://pimg.app/tc8i/476e7a7568ef.js` (site shell) | `7c2c04bba0fe55674045e2e637c08840a9ebf8e292324e611c19b788dcf74677` |
| `https://pimg.app/tc8i/0976721c9ac2.js` (site helper) | `3c404facb21a6058c5a811bd40f696dec94defb6a48a4bddac008597f9bd8421` |

`npm run source:check` re-downloads these files and reports any whose hash changed, so a pimg update shows up
as a diff instead of a surprise. Line numbers in the spec files (`L1621` etc.) refer to the engine file above.
