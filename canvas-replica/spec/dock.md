# Dock (bottom toolbar, top-right view bar, left rail, exports from the dock)

Tests: `tests/dock.spec.mjs` (helpers `tests/helpers/dock.mjs`). Screenshots and the measured values below:
`scripts/capture-dock.mjs` (writes `spec/img/dock-*.png` and `out/dock-pimg.json`; `SITE=draft` dumps the draft instead).
The "New" badge on the AI buttons (Q3) is specced in the left-toolbar spec, the shortcuts popup content in its own spec;
here only "Help opens it". Crop tool internals: `spec/crop.md` (D3).

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` (engine) | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` (editor styles) | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| `https://pimg.app/tc8i/23fb652dc553.css` (site styles) | `1b4285bec137a4a477a42d898aea506c33cd57aebd1a1d62e23da108713f771a` |

Line ranges (engine) and DOM (`https://pimg.app/` index.html):

| Lines | What |
|---|---|
| index.html `.pc-rail` (`role=toolbar aria-label="Canvas tools"`) | left rail: 10 buttons + 2 separators |
| index.html `.pc-top` (`aria-label="View"`) | top-right bar: undo, redo, sep, zoom out, zoom %, zoom in, fit, select several, help |
| index.html `.pc-dock` (`aria-label="Image actions"`) | dock with six groups `.pc-grp[data-for=none\|one\|multi\|board\|text\|crop]` |
| index.html `.pc-help` | shortcuts popup (hidden), opened by `data-act=help` |
| L94 | `OUT = { fmt: 'png', q: 90, scale: 1, kb: 0, pdfPages: 'one', paper: 'fit' }` (export defaults) |
| L676 | `exportList()` = the selected items, or every item when nothing is selected |
| L677-L681 | `exportSize` (padding and scale only for merges) |
| L688-L715 | `render(list)` draws **only** `list` (transparent for one picture; white behind JPG / PDF) |
| L716-L719 | `fileName`: `<name>-<w>x<h>.<ext>` for one picture, `pimg-merged-<w>x<h>.<ext>` for several; `jpeg` → `.jpg` |
| L728-L748 | phone save sheet *Your picture is ready* (only when `navigator.canShare` files on a coarse pointer) |
| L749-L771 | `download()`: board → `exportBoard`; PDF → `exportPdf`; size limit → `exportUnderKB`; else `toBlob('image/'+fmt)` and the extension follows the format the browser really made (L762); toast `Saved W × H PNG` |
| L772-L783 | `blobOrSmaller` fallback (PNG, then half size) |
| L785-L806 | `copyImage` / `copyCanvas`: PNG to the clipboard, toast `Copied W × H PNG. Paste it anywhere!` |
| L1298-L1304 | `state()`: `crop` › `board` (board, no item) › `text` › `none` / `one` / `multi` |
| L1306-L1331 | `syncLite`: writes `.pc[data-sel]`, `is-pieces`, layout `is-on` |
| L1332-L1356 | `sync`: `data-empty`, mode buttons `is-on`, format chips, undo/redo `disabled` (L1351-L1352), sheet closes in `none`/`crop` (L1353) |
| L1378-L1430 | action switch for every `data-act` (zoom ×1.25 / ×0.8 / 100 %, fit, help, crop, rotate, flip, dup, del, copy, download, ai, panel = toggle `is-sheet`, select-all + toast) |
| L1432 | click on the `.pc-help` backdrop closes the popup |
| L1679-L1705 | styled tooltips: every `[title]` becomes `data-tip` (title removed); `.pc-tip` after 350 ms (0 ms when moving along a bar within 700 ms); a trailing `(…)` that looks like keys becomes a `<kbd>` chip (L1684-L1689, `Ctrl` → `⌘` on Mac); rail tips to the right (≥ 720 px), top-bar tips below, all others above; mouse/pen only |
| L1737, L1757 | `Esc` closes the help popup; `?` toggles it |
| L2600-L2640 | PDF writer + `pdfFromCanvases` / `exportPdf` (no busy state; toast `Saved as PDF`) |
| L3454-L3456 | AI buttons get `is-new` + `data-new="New"` until the AI panel was seen (Q3, other spec) |
| CSS rules 8-40, 120-137, 325-336, 403-411, 499-507, 531, 548-551, 676-679 | toolbar boxes, buttons, pills, layout buttons, chips, phone overrides, Save pill, AI colours (yellow theme overrides at 676-679) |

## States

Captured from pimg by `scripts/capture-dock.mjs` at DPR 1 (clip = bottom strip with the dock, plus the phone rail when it
sits at the bottom). Fixtures: `light-1200x800.png` (+ `dark-800x1200.png` for none / multi). Mouse at 1440×900, touch
at the two others. At 844×390 pimg's editor is 520 px tall (min height), so the dock sits below the fold (y ≈ 444) and
the page is scrolled to show it.

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| dock-none | pictures, nothing selected: tip + *Select all* (desktop); phone: no dock, rail at the bottom | ![](img/dock-none-1440x900.png) | ![](img/dock-none-390x844.png) | ![](img/dock-none-844x390.png) |
| dock-one | one picture selected | ![](img/dock-one-1440x900.png) | ![](img/dock-one-390x844.png) | ![](img/dock-one-844x390.png) |
| dock-multi | two pictures selected = merge state | ![](img/dock-multi-1440x900.png) | ![](img/dock-multi-390x844.png) | ![](img/dock-multi-844x390.png) |
| dock-board | a board selected (New board on an empty canvas) | ![](img/dock-board-1440x900.png) | ![](img/dock-board-390x844.png) | ![](img/dock-board-844x390.png) |
| dock-text | a text selected (Add text) | ![](img/dock-text-1440x900.png) | ![](img/dock-text-390x844.png) | ![](img/dock-text-844x390.png) |
| dock-crop | crop mode on the selected picture (pimg; the draft's crop bar follows D3) | ![](img/dock-crop-1440x900.png) | ![](img/dock-crop-390x844.png) | ![](img/dock-crop-844x390.png) |
| dock-topbar | top-right view bar | ![](img/dock-topbar-1440x900.png) | ![](img/dock-topbar-390x844.png) | ![](img/dock-topbar-844x390.png) |
| dock-rail | left rail (none state) | ![](img/dock-rail-1440x900.png) | ![](img/dock-rail-390x844.png) | ![](img/dock-rail-844x390.png) |
| dock-tooltip | hovering the rail AI button | ![](img/dock-tooltip-1440x900.png) | – (no hover) | – |
| empty canvas | no dock at all (`.pc[data-empty="1"] .pc-dock{display:none}`) | (no strip) | | |

Deviation D1: where pimg uses pink — the green-labelled `.pc-pill--go` primary pills (gradient `#DF3570 → #D42A63`),
the rail *Add images* button (`#D92D66`), the active layout button (`#FFE3EA` bg, `#E23C6E` text), the *Sizes* chip, the
*Select several* on state — the draft uses its brand blue. D2: the draft's selected-image dock starts with *Remove
background* (local cutout); tests drop it before comparing. D3: the crop bar follows imglarger. Everything else is 1:1.
Yellow is not a brand accent: the AI buttons stay pimg's yellow.

## Controls

Tooltip = pimg's `title` → `data-tip` (exact text). Text = visible label. "≤ 720" = pimg phone layout
(`max-width:720px`, i.e. 390x844); 844x390 uses the wide layout. `hideS` = class `pc-hide-s` (hidden ≤ 720),
`showS` = `pc-show-s` (only ≤ 720). Every icon is a 22 × 22 stroke-2 svg.

### Dock — none (`.pc-grp[data-for=none]`)

| ID | Control | Order | Tooltip / text | Hidden at |
|---|---|---|---|---|
| DOCK-01a | hint `.pc-hint` | 1 | text `Tip: Shift-click or drag a box to pick several images, then merge them.` (`Shift` bold, ink) | ≤ 720 (whole dock hidden in none) |
| DOCK-01b | *Select all* pill `.pc-pill` | 2 | text `Select all` (no tooltip) | ≤ 720 |

### Dock — one (`data-for=one`) · DOCK-03

| ID | Control | Order | Tooltip (exact) / text | Hidden at |
|---|---|---|---|---|
| DOCK-03a | Nano Banana 3 AI `.pc-ai-b` | 1 | `Nano Banana 3 AI: cut out, split into layers, edit with words, upscale`; text `AI` (14 px / 900; ≤ 720 12 px, still shown) | never (REG-078) |
| DOCK-03b | Add images (label + file input) | 2 | `Add images` | > 720 (showS) |
| DOCK-03c | Crop | 3 | `Crop (C or double-click)`; text `Crop` (14 px / 700) | label ≤ 720 |
| DOCK-03d | Trim transparent edges | 4 | `Trim transparent edges` | ≤ 440 px (and ≤ 379) |
| DOCK-03e | Rotate left | 5 | `Rotate left` | ≤ 720 |
| DOCK-03f | Rotate right | 6 | `Rotate right` | ≤ 440 px |
| DOCK-03g | Flip horizontally | 7 | `Flip horizontally` | ≤ 720 |
| DOCK-03h | Flip vertically | 8 | `Flip vertically` | ≤ 720 |
| DOCK-03i | Duplicate | 9 | `Duplicate (Ctrl+D)` | ≤ 720 |
| DOCK-03j | Delete | 10 | `Delete (Del)` | – |
| DOCK-03k | separator `.pc-sep--v` 2 × 26 | 11 | – | – |
| DOCK-03l | Copy image | 12 | `Copy image to clipboard (Ctrl+C)` | – |
| DOCK-03m | Download pill `.pc-pill--go` | 13 | text `Download` (no tooltip); ≤ 720 icon + `Save` (10.5 px / 800, 46 px tall column) | – |
| DOCK-03n | Settings (opens the image-edit sheet) | 14 | `Size and export settings` (aria `Settings`) | > 720 (showS) — REG-079 |

At 390: AI, Add images, Crop, Delete, |, Copy, Save, Settings. At 844 and 1440: AI … Download (13 controls).

### Dock — multi = merge state (`data-for=multi`) · DOCK-04

| ID | Control | Order | Tooltip / text | Hidden at |
|---|---|---|---|---|
| DOCK-04a | Add `.pc-lay--add` | 1 | `Add images`; text `Add` | > 720 |
| DOCK-04b | Side by side `.pc-lay[data-lay=row]` | 2 | `Side by side`; text `Side by side`; default `is-on` | – |
| DOCK-04c | Stack | 3 | `Stack vertically`; text `Stack` | – |
| DOCK-04d | Grid | 4 | `Grid`; text `Grid` | – |
| DOCK-04e | As placed | 5 | `Keep as placed`; text `As placed` | ≤ 720 |
| DOCK-04f | Unmerge | 6 | `Unmerge: spread the pictures apart`; text `Unmerge` (`#6B6283`) | ≤ 720 |
| DOCK-04g | Batch | 7 | `Batch: resize, crop, compress or convert every selected picture`; text `Batch` (`#B8245A`) | – |
| DOCK-04h | separator | 8 | – | ≤ 720 when `is-pieces` |
| DOCK-04i | Copy merged image | 9 | `Copy merged image (Ctrl+C)` | ≤ 720 |
| DOCK-04j | Download pieces `.pc-pieces` | – | text `Download {n} pieces` | shown **only** when the selection is exactly one split group (`.pc.is-pieces`) |
| DOCK-04k | Merge & download pill | 10 | text `Merge & download`; ≤ 720 `Save` | ≤ 720 when `is-pieces` |
| DOCK-04l | Merge settings | 11 | `Merge settings` | > 720 |

No AI button in the multi dock (pimg has none).

### Dock — board (`data-for=board`) · DOCK-05

`Add pictures to the board` · `Duplicate board (Ctrl+D)` · `Delete board (Del)` · | · `Copy board (Ctrl+C)` · pill `Download board`
(≤ 720 `Save`) · `Board settings` (showS). Details: `spec/board.md` BOARD-18.

### Dock — text (`data-for=text`) · DOCK-06

pill `Edit text` · `Duplicate (Ctrl+D)` · `Bring to front` (hideS) · `Delete (Del)` · | · `Copy image to clipboard (Ctrl+C)` ·
pill `Download` (≤ 720 `Save`) · `Text settings` (showS).

### Dock — crop (`data-for=crop`) · DOCK-07 (pimg; draft follows D3)

`Ratio` hint (hideS) · chips `Free` (on) `1:1` `4:3` `16:9` `9:16` `3:2` `4:5` · `Sizes` chip (`Sizes for social media, photos and print`) · |
(hidden ≤ 720) · `Cancel (Esc)` · pill `Apply`. ≤ 720 the dock spans `left/right: 8px` and wraps: chips on row 1, Sizes / Cancel / Apply on row 2.

### Top-right bar (`.pc-top`) · DOCK-14

| ID | Control | Order | Tooltip / text | Hidden at |
|---|---|---|---|---|
| DOCK-14a | Undo | 1 | `Undo (Ctrl+Z)`; disabled (opacity .35) without history | – |
| DOCK-14b | Redo | 2 | `Redo (Ctrl+Shift+Z)`; disabled without redo history | – |
| DOCK-14c | separator | 3 | – | – |
| DOCK-14d | Zoom out | 4 | `Zoom out` | ≤ 720 |
| DOCK-14e | zoom % `.pc-zoom` | 5 | `Zoom to 100%`; text `NN%` | – |
| DOCK-14f | Zoom in | 6 | `Zoom in` | ≤ 720 |
| DOCK-14g | Fit | 7 | `Fit all images (Shift+1)` (icon, no text) | – |
| DOCK-14h | Select several `.pc-multi` | 8 | `Select several: tap pictures one by one` | – |
| DOCK-14i | Help (?) | 9, far right | `Shortcuts` (aria `Keyboard shortcuts`) | ≤ 720 |

### Left rail (`.pc-rail`) · DOCK-17

| ID | Control | Order | Tooltip | Hidden at |
|---|---|---|---|---|
| DOCK-17a | Select and move | 1 | `Select and move (V)` (`is-on`: ink bg, white icon) | ≤ 720 |
| DOCK-17b | Pan | 2 | `Pan the canvas (H, or hold Space)` | ≤ 720 |
| DOCK-17c | separator (26 × 2) | 3 | – | ≤ 720 (first separator) |
| DOCK-17d | Add images (filled brand button, white icon) | 4 | `Add images` | – |
| DOCK-17e | Paste | 5 | `Paste image from clipboard (Ctrl+V)` | – |
| DOCK-17f | Samples | 6 | `Add sample pictures` | – |
| DOCK-17g | Nano Banana 3 AI `.pc-ai-rail` | 7 | `Nano Banana 3 AI: cut out, split into layers, edit with words, upscale`; icon + `AI` label (10 px / 900) under it; yellow | – |
| DOCK-17h | New board | 8 | `New board: a blank page of any size` | – |
| DOCK-17i | Add text | 9 | `Add text (T)` | – |
| DOCK-17j | separator | 10 | – | – |
| DOCK-17k | Select all | 11 | `Select all images (Ctrl+A)` | – |
| DOCK-17l | Trash (badge `.pc-badge`) | 12 | `Trash: restore deleted images` | – |

The whole rail is hidden ≤ 720 while the state is one / multi / crop / board / text (DOCK-18).

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| DOCK-01 | pictures on the canvas, nothing selected | desktop/landscape: dock shows the none group (tip + Select all); ≤ 720: no dock, the rail is a horizontal strip 12 px above the bottom | CSS 13, 328-330 |
| DOCK-02 | empty canvas (no item, no board) | no dock at any width | CSS 14 |
| DOCK-19 | press *Select all* (dock) | every picture selected → merge state; toast `Now pick Side by side, Stack or Grid` | L1384 |
| DOCK-03…07 | select one / several / a board / a text / enter crop | dock swaps to that group (only one group visible); exact controls as in the tables; one separator before Copy | L1298-L1308, CSS 12-13, 277, 300 |
| DOCK-08 | – (REG-020) | icons 22 px; buttons 42 × ≥ 42 (≤ 720: 38 × ≥ 38); pills 42 tall (≤ 720 green pill 46 tall column with `Save`); gap between buttons 4 px (≤ 720 2 px, ≤ 379 1 px); label `.pc-lbl` 14 px / 700, AI label 900; pill text inherits 17 px (pimg `.pc button{font:inherit}` overrides `.pc-pill`'s 14.5 px); layout buttons 74 × 50 with 12 px / 700 labels (≤ 720: 48 × 46, 10.5 px) | CSS 17, 24, 26, 33-34, 125-135, 403-411, 500-501 |
| DOCK-09 | – (REG-020) | dock centred, 18 px above the editor bottom (≤ 720: 12 px), padding 6 px 8 px (≤ 720 4 px 6 px), radius 20, min-height 58 (50), background `rgba(255,255,255,.92)` + blur 12, 1.5 px `#EDE5F3` border, shadow `0 10px 30px -12px rgba(76,46,110,.28)`, max-width `100% - 24px` | CSS 8, 11, 128 |
| DOCK-10 | select a picture (REG-078) | AI is the first dock tool (draft: after D2 cutout), present at every width with its `AI` label (≤ 720 shown at 12 px); yellow theme (`#B37400` rule, ink via `.pc button{color:inherit}`; yellow `New` chip `#FFD84D` on ink until seen) | CSS 505-507, 676, 679 |
| DOCK-11 | – (REG-078) | rail AI: gradient `#FFD84D → #F5B301`, ink `#2D2445` icon, shadow `0 6px 14px -6px rgba(214,150,0,.75)`, no border / no pink line | CSS 548-551, 677-678 |
| DOCK-12 | phone: select a picture, press *Settings* (last dock button) (REG-079, REG-009) | edit panel hidden until pressed; then opens as bottom sheet (`left/right 10px; bottom 74px; max-height 58%`); second press closes; deselect closes | L1411, L1353, CSS 138-139 |
| DOCK-13 | mouse hover on any dock / rail / top button (REG-033) | styled tooltip `.pc-tip` (ink bg, white 13 px / 800, radius 12, max-width 260) after 350 ms; text = tooltip minus the trailing `(keys)`, keys in a `<kbd>` chip (e.g. `Delete` + `Del`, `Crop` + `C or double-click`); dock tips above the button, top-bar tips below, rail tips to the right; pills without title (Download, Select all, Edit text, Apply) show none; never on touch | L1679-L1705, CSS 172-175 |
| DOCK-14 | – | top bar top-right 16/16 px (≤ 720: left 12, top 72), same box style as the dock; zoom chip 56 × 34 (≤ 720 48 × 32), text 17 px / 800 tabular (inherits) | CSS 8, 10, 25, 124, 332 |
| DOCK-15 | press Help (?) (REG-012) | `.pc-help` popup opens over the editor (backdrop `rgba(45,36,69,.25)`); press Help again, the ×, the backdrop, or Esc closes it; `?` key toggles | L1393, L1432, L1737, L1757 |
| DOCK-16 | press Zoom in / Zoom out / zoom % | ×1.25 / ×0.8 around the centre; % chip → 100 %; Undo/Redo `disabled` (opacity .35, no hover) when there is no history. Adding pictures **is** an undo step in pimg (`addSources` → `push()`) | L1389-L1391, L1351-L1352, CSS 23 |
| DOCK-17 | – | rail at left 16 px, vertically centred (desktop); ≤ 720 horizontal strip at the bottom (12 px), first separator hidden, buttons 38 px | CSS 9, 121-125, 328-330 |
| DOCK-18 | phone: select anything | rail hidden while a picture, pictures, crop, a board or a text is selected | CSS 122, 296, 318 |
| DOCK-20 | – (REG-030) | Download icon = arrow into tray (`M12 4v11M7.5 10.5 12 15l4.5-4.5` + `M4.5 16.5v1A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5v-1`), white on the green pill | index.html |
| DOCK-21 | upload a JPG, choose PNG, press Download (REG-015) | file is PNG: name `<name>-<w>x<h>.png`, PNG bytes, full size; the extension always follows the format really produced | L749-L771 |
| DOCK-22 | choose PDF, press Download (REG-016) | a PDF downloads; the button never shows a busy state, stays enabled, a second export works; toast `Saved as PDF` | L2621-L2640 |
| DOCK-23 | two pictures, one selected, Download (REG-064) | only the selected picture is exported (1200 × 800), never the whole canvas | L676, L688-L715 |
| DOCK-24 | three pictures, two selected (Shift-click), Merge & download (REG-064) | merged file contains only the selection (smaller than the 3-picture merge) | L676 |
| DOCK-25 | press Copy (one picture) | PNG of the selection to the clipboard; toast `Copied 1200 × 800 PNG. Paste it anywhere!` | L785-L806 |

## Key CSS

| Thing | Value |
|---|---|
| toolbar box (`.pc-rail`, `.pc-top`, `.pc-dock`) | `display:flex; gap:4px; padding:6px; background:rgba(255,255,255,.92); backdrop-filter:blur(12px); border:1.5px solid #EDE5F3; border-radius:20px; box-shadow:0 10px 30px -12px rgba(76,46,110,.28), inset 0 2px 0 rgba(255,255,255,.8)` |
| dock | `left:50%; bottom:18px; transform:translateX(-50%); max-width:calc(100% - 24px); min-height:58px; padding:6px 8px` · ≤ 720 `bottom:12px; padding:4px 6px; min-height:50px; gap:2px` |
| `.pc-b` (icon button) | `min-width:42px; height:42px; padding:0 10px; border-radius:14px; color:#2D2445`; hover `#F6F0FA`; active `scale(.92)`; `is-on` ink bg / white; disabled opacity .35 · ≤ 720 38 × 38, padding 0 8 |
| `.pc-pill` | `height:42px; padding:0 16px; border-radius:14px; background:#F3ECF8; gap:7px` (font inherits 17 px / 400 in practice) · ≤ 720 38 px, padding 0 12 |
| `.pc-pill--go` (primary) | pimg `linear-gradient(180deg,#DF3570,#D42A63)` white, shadow `0 8px 18px -8px rgba(255,79,129,.9)` → **draft blue (D1)** · ≤ 720 column 46 px tall, `Save` 10.5 px / 800 |
| `.pc-lay` (merge layout) | `74 × 50`, column, 12 px / 700 label, radius 14; `is-on` `#FFE3EA` / `#E23C6E` (→ blue tint, D1) · ≤ 720 `48 × 46`, label 10.5 px |
| `.pc-sep--v` | `2 × 26`, `#EDE5F3`, margin `0 3px` (rail: `26 × 2`) |
| `.pc-hint` | 13.5 px / 700, `#6B6283`, `b` ink |
| `.pc-zoom` | `min-width:56px; height:34px; background:#F6F0FA; border-radius:11px; weight 800; tabular-nums` (≤ 720 48 × 32) |
| `.pc-tip` | `background:#2D2445; color:#fff; 13px/800; padding:7px 11px; radius:12px; max-width:260px`; kbd `rgba(255,255,255,.18)` 11.5 px |
| `.pc-ai-rail` | `linear-gradient(180deg,#FFD84D,#F5B301)`, ink, column, label 10 px / 900 |
| `.pc-b--pink` (rail Add images) | `#D92D66`, white, shadow `0 6px 14px -6px rgba(255,92,138,.8)` → **draft blue (D1)** |
| font | Nunito, ui-rounded, system-ui; `.pc button{font:inherit;color:inherit}` |

## Draft gaps seen while writing

Measured on production v34 (switchbg.com/combine-images), 2026-12-30. Not fixed here.

- Adding pictures does not select them (pimg selects the new picture / pictures, state `one` / `multi`).
- dock-one: extra **Edit** button (`Edit: size, scale, opacity`) at every width, pimg has none (pimg: Settings ≤ 720 only). Delete tooltip `Delete Del` (pimg `Delete (Del)`); the Download pill has a tooltip `Download` (pimg none). AI label 12 px / 700 (pimg 14 px / 900); at 844×390 the AI label is hidden (collapsed). Landscape drops Trim / Rotate / Flip / Duplicate (pimg keeps the desktop set above 720 px). Pill text 14.5 px (pimg 17 px).
- dock-multi: extra **Nano Banana 3 AI** button first (pimg: none in merge state); *Download pieces* is visible for any selection at 1440 / 844 (pimg only for a split group); default highlighted layout is *As placed* (pimg *Side by side*); at 844 the layout labels are hidden.
- dock-board: on an empty canvas a new board shows **no dock at all** (`#cv-dock` display:none); board tooltips lack keys (`Duplicate board`, `Delete board`, `Copy board`).
- dock-text: no separator before Copy; `Delete Del`.
- dock-crop: draft crop bar has `3:4`, `▾ Size presets`, `Apply crop (Enter)`, `✕` text glyph (D3 governs the crop tool; listed for completeness).
- rail: tooltips `Add images (drag & drop or Ctrl+V works too)` and `Paste image from clipboard ⌘V` (pimg `Add images`, `Paste image from clipboard (Ctrl+V)`; ⌘ shown on Linux too); *Add images* is not the filled brand button (pimg filled pink → should be filled blue); rail AI has no visible `AI` label; rail buttons carry a 1 px transparent border.
- top bar: zoom out / zoom in / fit are text glyphs (`−`, `+`, `Fit`) instead of pimg's 22 px icons; 15 px from the right/top (pimg 16, 1.5 px border vs 1 px); Help (?) is shown on phones (pimg hides it ≤ 720).
- tooltips: draft `.cv-tip` shows the raw string (`Undo (Ctrl+Z)`) with no key chip; pimg splits it (`Undo` + `Ctrl+Z` chip).
- landscape 844×390: the draft fits the editor into the viewport (dock at y ≈ 215); pimg's editor is 520 px tall and the dock sits below the fold.
- PDF export from the dock takes ≈ 5 s before the download starts and shows no `Saved as PDF` toast (the button itself stays idle).
- Undo is enabled (and Redo shows opacity .3) on a fresh empty canvas; pimg disables both (opacity .35) until there is history.
- *Select all* (dock) shows no `Now pick Side by side, Stack or Grid` toast; dock *Copy* shows no `Copied W × H PNG` toast (only the panel Copy button flashes `Copied!`).
- Tooltips appear after touch input (a tap on the rail leaves `.cv-tip` open over the rail and the AI button); pimg shows tooltips for mouse/pen only.
- Download pill icon is a different drawing (taller tray, longer arrow; overlap with pimg's icon ≈ 0.43 IoU).
- 844×390: the dock floats ≈ 110 px above the editor bottom, rail buttons are 30 px tall, the top bar sits 21 px from the edges (pimg 18 / 42 / 16 px).
- dock-one on phones: last button tooltip `Settings` (pimg `Size and export settings`); the dock sits 7 px above the editor bottom (pimg 12 px).
- every draft load logs `http 404 …/qb492/me?next=%2Fcombine-images` (console gate, REG-085).
