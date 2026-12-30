# Intentional deviations from pimg.app

**Status: DRAFT. Waiting for dong peng to confirm on DONG-62.**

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

## Open questions for dong peng (not decided, so currently 1:1 with pimg)

These came up in the threads but were never settled. Until dong peng decides, the draft must copy pimg:

| # | Question | Source |
|---|---|---|
| Q1 | Crop menu items pimg has that we have not built: *Crop to a size*, *Straighten*, *Split into pieces* in the image menu. Build them, or list them here as "not in scope"? | 01a2b681 · 12-29 (agent question, unanswered) |
| Q2 | pimg's top bar has a natural-language command box ("Tell Pimg.app what to do…"). Copy it, or list it as a deviation? | pimg home page, 2026-12-29 snapshot |
| Q3 | pimg's left toolbar has a "New" badge on AI. Copy it? | pimg home page, 2026-12-29 snapshot |
