# Intentional deviations from pimg.app

**Status: CONFIRMED by dong peng on DONG-62, 2026-12-31** (D1-D6 accepted unchanged; Q1-Q3 answered "build it", so they are 1:1 items, not deviations; D7 added from REG-090).

Everything not listed here is copied 1:1 from pimg.app (source snapshot in `spec/README.md`). If the original has
something that is not built yet, or the draft has something the original does not, and neither appears on this list,
it is a defect. Agents do not add features. Anything new goes onto this list first, after dong peng approves it.

| # | Area | pimg.app | Ours | Decided | Source |
|---|---|---|---|---|---|
| D1 | Brand colour | Pink accent (`#e8457a`-ish) on selection frame, active tabs, primary buttons, canvas background tint | **Blue** brand colour everywhere pimg uses pink: selection frame, handles' accent, active tab, primary button, canvas background tint. Never pink | 12-17, reaffirmed 12-26 | 01a27f70 · 12-17 ("主色用蓝色"); 01a2b10c · 12-26 |
| D2 | One-click cutout | Not present | First button of the selected-image toolbar/menu: **local-model background removal** (same model as the home page tool). No file re-pick, no step UI, same "processing" overlay as Nano Banana. The result is placed **to the right of** the original, which stays | 12-20, 12-26, 12-27 | 01a28dbf · 12-20; 01a2b10c · 12-26; 01a2b681 · 12-27 |
| D3 | Crop | pimg crop (ratio chips, no free rotation) | Crop follows **imglarger.com/cn/features/crop-image** (Rotate-to-Fit): rotate slider with label, zoom slider with label, rotation auto-zooms so no empty corners, reset button, crop box cannot leave the image. See `spec/crop.md` | 12-19 → 12-29 | 01a28dbf · 12-19; 01a2b10c · 12-26; 01a2b681 · 12-27 |
| D4 | AI result placement | Result replaces / overlays the original | AI (Nano Banana) results are placed **to the right of** the original | 12-23 | 01a29eb5 · 12-23 |
| D5 | Language | Multi-language (en / zh / ja / ko) | **English only** UI. No Chinese text anywhere in the UI | standing rule on DONG-62 | DONG-62 description |
| D6 | Backend | pimg's own API | **Our own backend (Kie)** for AI; credits/pricing are ours. UI flows copy pimg | standing rule | DONG-62 description |

| D7 | Delete board | Deletes the board only; the pictures on it stay (toast `Board removed (the pictures on it stay)…`) | Deleting a board **also deletes the pictures on it**. Ctrl+Z restores board and pictures together. See `spec/board.md` BOARD-16, REG-090 | 12-27 | 01a2b681 · 12-27 |

## Decided: copy 1:1 from pimg (formerly open questions)

dong peng answered all three on DONG-62 (2026-12-31, "要做"). They are **not** deviations: the draft must build them
exactly as pimg does, and a missing one is a defect.

| # | Item | Spec |
|---|---|---|
| Q1 | Image menu rows *Crop to a size (Instagram, passport…)*, *Straighten (fix perspective)…*, *Split into pieces* › (six layouts). *Passport photo sheet (4 × 6, A4)…* sits in the same menu and was never a deviation, so it is 1:1 too | `spec/menu.md` MENU-02, MENU-07; the dialogs behind the rows are specced in batch 2 |
| Q2 | Top-bar natural-language command box ("Tell Pimg.app what to do…") | batch 2 (top bar). Runs on our backend (D6); needs a model call per command, so its cost is listed when the spec is written |
| Q3 | "New" badge on the left toolbar's AI button | batch 2 (left toolbar) |
