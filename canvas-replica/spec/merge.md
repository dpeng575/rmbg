# Merge (2–9 selected pictures)

Tests: `tests/merge.spec.mjs` (helpers `tests/helpers/panel.mjs`, `tests/helpers/merge.mjs`). Screenshots: `scripts/capture-merge.mjs`.
The panel container, tabs, scrolling and Export row are in [`panel.md`](panel.md).

pimg never fuses pictures on the canvas: "merged" means 2+ pictures are selected (`data-sel=multi`). The layout arranges them,
the merge frame (background + border) is painted under them, and the merged file is only rendered on Copy / Download.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |

| Lines | What |
|---|---|
| L93 | merge model `M = { layout:'free', cols:2, match:'min', align:'center', gap:0, pad:0, radius:0, bg:'transparent', order:null, label:'none' }` |
| L304-L305 | adding 2+ files at once (not onto a board) selects them and lays them out **Side by side** |
| L370-L379 | `orderFor()` slot order (row: by x, col: by y, grid: rows then x) |
| L381-L445 | `applyLayout()` row / col / grid, Match sizes (`min` / `max` / `off` / `fill`), Align (`alignOff`), Gap |
| L446-L457 | `setLayout()`: grid starts at `ceil(√n)` columns, then `fit(selItems())` |
| L506-L520 | `unmerge()` pushes pictures apart, clears the selection, toast |
| L523-L545 | `overlay()` centres every picture on the biggest, which goes to the back, toast |
| L677-L681 | `exportSize()`: `W = (bbox.w + 2·pad)·scale` — Border adds `2 × value` px to each side pair |
| L698-L715 | `render()`: background fill, per-picture rounded clip (`roundRect(… M.radius)`), labels |
| L804-L810 | `checkerPattern()`: 16 px tile, two 8 px squares `#fff` / `#ECE6F2`, painted in **screen** pixels (always 8 px at any zoom) |
| L826-L836 | merge frame: `bbox ± pad` filled with the checker (transparent) or `M.bg`, **under** the pictures |
| L846 | Rounded corners clip only pictures that are in the selection (`sel.indexOf(it.id) >= 0`) |
| L877-L888 | selection: every selected picture gets a 2 px `#FF5C8A` stroke; the merge gets a dashed `rgba(255,92,138,.9)` 1.5 px frame (`setLineDash([6,5])`) at `bbox ± pad` and the canvas pill `Merged: W × H px` 18 px under it |
| L1074-L1098 | pointerdown on a selected picture inside a merge: drag to reorder / pull out (`drag.type='one'`) |
| L1099-L1106 | pointerdown on **empty space inside the merge frame** (gaps, border): move the whole group (`drag.type='move', keep:true`) |
| L1115-L1118 | empty canvas: touch pans; mouse starts a marquee (`marquee`) |
| L1146 | moving a merged group with a layout → layout becomes `free` unless `keep` |
| L1233 | marquee end selects every picture it touches → multi state |
| L1281 | hover cursor `move` inside the merge frame |
| L1305-L1324 | `syncLite()`: `data-sel`, `data-layout`, `Merge N images`, `Output: W × H px`, layout button `is-on` |
| L1342-L1345, L1366, L1473 | Background swatch `is-on`, swatch click, custom colour `input` |
| L1363 | dock layout buttons → `setLayout()` |
| L1384 | **Select all** → toast `Now pick Side by side, Stack or Grid` |
| index.html L155-L168 | dock group `data-for=multi` |
| index.html L240-L275 | panel section `data-for=multi` |
| css `.pc[data-layout=free] [data-hide=free]{display:none}`, `.pc:not([data-layout=grid]) [data-only=grid]{display:none}`, `.pc:not([data-layout=col]) [data-only=col]{display:none}` | which merge rows show per layout |
| css `.pc-lay{…}`, `.pc-lay.is-on{background:#FFE3EA;color:#E23C6E}`, `@media (max-width:720px){.pc-hide-s{display:none!important}…}` | layout buttons |

## States

Captured from pimg by `scripts/capture-merge.mjs` at DPR 1 with `dark-800x1200` + `mid-900x900` (nine = 9 alternating copies).
Phone canvas states are taken with the sheet closed.

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| row | Select all → **Side by side**: equal heights, touching, dashed frame, `Merged: 1500 × 900 px` | `img/merge-row-1440x900.png` | `img/merge-row-390x844.png` | `img/merge-row-844x390.png` |
| stack | **Stack**: equal widths, 800 × 2000 | `img/merge-stack-1440x900.png` | `img/merge-stack-390x844.png` | `img/merge-stack-844x390.png` |
| grid | **Grid**: 2 columns, Columns stepper in the panel, 1600 × 1200 | `img/merge-grid-1440x900.png` | `img/merge-grid-390x844.png` | `img/merge-grid-844x390.png` |
| as-placed | **As placed** (≥ 721 px only) | `img/merge-as-placed-1440x900.png` | – | `img/merge-as-placed-844x390.png` |
| nine | 9 pictures side by side | `img/merge-nine-1440x900.png` | `img/merge-nine-390x844.png` | `img/merge-nine-844x390.png` |
| settings | merge settings in the panel / sheet | `img/merge-settings-1440x900.png` | `img/merge-settings-390x844.png` | `img/merge-settings-844x390.png` |
| border-white | 9 pictures, Background White, Border 200: one thick white outer border | `img/merge-border-white-1440x900.png` | `img/merge-border-white-390x844.png` | `img/merge-border-white-844x390.png` |
| rounded | Gap 60, Rounded corners 80: each selected picture rounded | `img/merge-rounded-1440x900.png` | `img/merge-rounded-390x844.png` | `img/merge-rounded-844x390.png` |
| bg-black | Gap 80, Background Black: the gap (merge frame) turns black, canvas unchanged | `img/merge-bg-black-1440x900.png` | `img/merge-bg-black-390x844.png` | `img/merge-bg-black-844x390.png` |
| checker | Gap 80, Border 60, transparent: 8 px checker in gap and border | `img/merge-checker-1440x900.png` | `img/merge-checker-390x844.png` | `img/merge-checker-844x390.png` |
| dragging | Gap 100, the group dragged by its gap, pointer still down: nothing left behind | `img/merge-dragging-1440x900.png` | `img/merge-dragging-390x844.png` | `img/merge-dragging-844x390.png` |
| marquee | mouse marquee over both pictures (pointer down), then released (`marquee-done`) | `img/merge-marquee-1440x900.png`, `img/merge-marquee-done-1440x900.png` | – | – |

Deviation D1: pimg's pink (selection strokes `#FF5C8A`, dashed merge frame `rgba(255,92,138,.9)`, active layout `#FFE3EA` /
`#E23C6E`, active swatch ring, slider thumbs) is **blue** on the draft. The checker colours, the swatch colours (`#FFE3E8`
"Pink" is a background colour, not a brand accent) and the ink pill are content colours and stay 1:1.

## Controls

| ID | Name | Where / order | Text / tooltip (exact) | Hidden at |
|---|---|---|---|---|
| MERGE-01a | Add | dock multi group, 1st (`.pc-show-s`, file input) | `Add` / title `Add images` | > 720 |
| MERGE-01b | Side by side | dock, layout button (icon + label) | `Side by side` / title `Side by side` | – |
| MERGE-01c | Stack | dock | `Stack` / `Stack vertically` | – |
| MERGE-01d | Grid | dock | `Grid` / `Grid` | – |
| MERGE-01e | As placed | dock (`.pc-hide-s`) | `As placed` / `Keep as placed` | ≤ 720 |
| MERGE-01f | Unmerge | dock (`.pc-hide-s`) | `Unmerge` / `Unmerge: spread the pictures apart` | ≤ 720 |
| MERGE-01g | Batch | dock | `Batch` / `Batch: resize, crop, compress or convert every selected picture` | – |
| MERGE-01h | Copy merged image | dock, after a separator (`.pc-hide-s`) | aria `Copy merged image`, title `Copy merged image (Ctrl+C)` | ≤ 720 |
| MERGE-01i | Merge & download | dock primary pill | `Merge & download` (≤ 720: icon + `Save`) | – |
| MERGE-01j | Merge settings | dock, last | aria/title `Merge settings` | > 720 |
| MERGE-01k | Heading | panel `Merge` + span `N images` | – | – |
| MERGE-05 | Columns | grid only: `Columns` `−` N `+` (aria `Fewer columns` / `More columns`), chips `2×2` `3×3` `4×4` `5×5` (titles `2 columns` … `5 columns`) | – | not grid |
| MERGE-08 | Match sizes | select | `Same size (shrink to smallest)`, `Same size (grow to largest)`, `Keep original sizes`, `Fill the cells (crop to one shape)` | As placed |
| MERGE-09 | Align | segmented | `Start` `Center` (on) `End` | As placed |
| MERGE-10 | Gap | range 0–120 step 1, default 0, output `0 px` | `Gap` | As placed |
| MERGE-11 | Border | range 0–200, default 0 | `Border` | – |
| MERGE-13 | Rounded corners | range 0–120, default 0 | `Rounded corners` | – |
| MERGE-14 | Labels | select | `No labels`, `1, 2, 3…`, `A, B, C…`, `Before / After`, `File names` | – |
| MERGE-15 | Overlay | full-width pill | `Overlay (one on top of another)` / title `Puts the selected pictures on top of each other, centered. Then select one to change its opacity or size` | – |
| MERGE-15b | Remove repeated parts | full-width pill, Stack only | `Remove repeated parts` / `For screenshots of one long page: trims what repeats from one to the next` | not Stack |
| MERGE-16 | Background | `Background` label + 30 px round swatches | titles `Transparent`, `White`, `Black`, `Pink` (`#FFE3E8`), `Mint` (`#DDF6EE`), `Butter` (`#FFF1C9`); aria `… background` | – |
| MERGE-17 | Custom colour | 7th swatch, conic rainbow, hidden `input[type=color]` value `#C9D7FF` | title `Custom color`, aria `Custom background color` | – |
| MERGE-18 | Size pill | canvas, centred 18 px under the merge frame | `Merged: W × H px` | – |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| MERGE-01 | select 2+ pictures (Ctrl+A, Select all, Shift+click, marquee) | `data-sel=multi`: multi dock group, panel tab `Merge`, heading `Merge N images`; the layout stays as it was (Select all shows toast `Now pick Side by side, Stack or Grid`) | L1305-L1324, L1384 |
| MERGE-02 | 9 pictures | `Merge 9 images`, one strip / frame around all nine | L381 |
| MERGE-03 | **Side by side** | heights matched to the smallest picture's own pixels (dark 600 × 900 + mid 900 × 900), tops aligned, touching (Gap 0), output `1500 × 900`; then fit view | L392-L401, L446 |
| MERGE-04 | **Stack** | widths matched (800), stacked, output `800 × 2000` | L402-L409 |
| MERGE-05 | **Grid** | `ceil(√n)` columns, cell width matched (800), output `1600 × 1200`; Columns row + presets only in Grid | L410-L440, L449 |
| MERGE-06 | **As placed** | pictures keep their places; Match sizes / Align / Gap rows hidden; Border / Rounded corners / Labels / Overlay / Background stay | css `data-hide=free` |
| MERGE-07 | **Unmerge** | every picture pushed away from the group centre by `0.22·d + 0.12·avg`, selection cleared, view fits all, toast `Unmerged. Each picture can now be moved, cropped and saved on its own.` | L506-L520 |
| MERGE-08 | Match sizes | `grow to largest` → `2000 × 1200`; `Keep original sizes` stops matching, pictures keep their current size (stays `2000 × 1200`); `shrink to smallest` → `1500 × 900` | L392-L397 |
| MERGE-09 | Align | Start / Center / End align picture tops / centres / bottoms inside a row slot (lefts / centres / rights in a stack); visible when slot sizes differ, e.g. Grid (800-wide cells, dark 1200 tall next to mid 800 tall) | L446 |
| MERGE-10 | drag the Gap thumb (mouse / touch) | value and label follow the thumb continuously while held (not click-only), output width + gap × (n − 1) (REG-027) | L1342, `input` handler |
| MERGE-11 | Border | **one** outer border around the merged picture (`bbox ± pad`, filled with the Background), not one per picture; output + 2 × value on both axes; 200 is a clearly thick band (REG-017). pimg has no separate border colour: the band is the Background colour (transparent → checker) | L677-L681, L826-L836 |
| MERGE-12 | Border, Rounded corners 0 | the band has square corners — no default radius (REG-038) | L828-L835 |
| MERGE-13 | Rounded corners | each **selected** picture is clipped to a rounded rect; pictures outside the selection keep square corners (REG-018) | L846, L708 |
| MERGE-14 | Labels | badges drawn on each selected picture (canvas + export) | L848, L713 |
| MERGE-15 | Overlay | pictures centred on the biggest (back), sizes restored to pixel scale, layout `free`, toast `Stacked on top of each other. Click one picture to change its opacity or size.` | L523-L545 |
| MERGE-16 | Background swatch | fills the merge frame (gaps + border) and the exported background; the canvas stays as it was (REG-026); active swatch ring | L826-L836, L1366 |
| MERGE-17 | Custom colour | the colour input sets `M.bg` live (`input` event); the rainbow swatch gets the ring when the colour is not one of the six | L1345, L1473 |
| MERGE-18 | any merge | canvas pill `Merged: W × H px` = Output size, 18 px under the frame | L887 |
| MERGE-19 | transparent background at default zoom | the frame shows a 16 px checker (8 px `#fff` / `#ECE6F2` squares, screen pixels at any zoom) — clearly different from the canvas; the band is never black (REG-045) | L804-L836 |
| MERGE-20 | press empty space inside the frame (gap / border) and drag | the whole group moves with the background and checker; nothing (white / black box, checker) stays at the old place; the layout stays (REG-042). Cursor `move` there (mouse) | L1099-L1106, L1281 |
| MERGE-21 | multi selection | each selected picture: 2 px solid accent stroke; group: dashed 1.5 px accent frame at `bbox ± Border`; no corner handles (REG-029) | L877-L888 |
| MERGE-22 | mouse marquee over pictures | every touched picture selected → merge state (dock layouts, `Merge N images`) automatically (REG-041). Touch: an empty-canvas drag pans; marquee only in **Select several** mode | L1117-L1118, L1233 |

## Key CSS

| Element | Values |
|---|---|
| layout button `.pc-lay` | column flex, min-width 74, height 50, padding `4px 8px`, radius 14, label 12 px; on: bg `#FFE3EA`, text `#E23C6E` (D1 → blue); ≤ 720: min-width 48, height 46, label 10.5 px |
| primary pill `Merge & download` | height 42, radius 14, 800 14.5 px, gradient `#DF3570 → #D42A63`, shadow `0 8px 18px -8px rgba(255,79,129,.9)` (D1 → blue) |
| swatch `.pc-swb` | 30 × 30, round, border 2 px `#E3D8EC`, bg `var(--c)`; transparent = 12 px conic checker `#ECE6F2/#fff`; on: `box-shadow:0 0 0 3px #fff,0 0 0 5px #FF5C8A` (D1 → blue); custom = conic rainbow `#FF8FA3,#FFD166,#7EDCC4,#8FB3FF,#C59BFF` |
| Overlay pill `.pc-dedupe` | full width, centred, margin `4px 0 8px`, bg `#F3ECF8`, 800 14.5 px |
| canvas checker | 8 px squares `#ffffff` / `#ECE6F2`, screen pixels |
| selection stroke | 2 px (screen) `#FF5C8A`; merge frame dashed 6/5, 1.5 px `rgba(255,92,138,.9)` |
| size pill | canvas `label()`: ink `#2D2445` rounded pill, white bold text, 18 px under the frame |

## Draft gaps seen while writing

Measured on production v34 (`https://switchbg.com/combine-images`), DPR 1, same fixtures:

- After **Select all** the draft starts in **As placed** with Gap 16; output reads `1548 × 932` for the pair where pimg (Side by side, Gap 0) reads `1500 × 900`. Gap default is 16 (pimg 0).
- Extra **Border color** row (default white); pimg has none (the border is the Background colour).
- Size pill reads `2048 × 1232 px` / `8860 × 1232 px` (DOM pill) without the `Merged:` prefix; an extra `W × H px · N images` line is shown under the top bar.
- Background swatch 6 is `Cream` (aria `Cream background`), pimg `Butter`; the custom swatch is labelled `Custom color` instead of `Custom background color`; its colour input is a separate hidden input.
- Labels options read `1, 2, 3, …` / `A, B, C, …` (pimg `1, 2, 3…` / `A, B, C…`).
- Overlay tooltip differs (`Pile the pictures on top of each other, centred — the biggest one goes to the back`).
- Phone: a tooltip bubble (`Nano Banana 3 AI: …`) shows after a tap on touch.
- Border does not grow the output (output stays the same when Border goes 0 → 200; pimg grows by 2 × border); the border band shows no checker on a transparent merge.
- Unmerge toast reads `Unmerged — each picture is on its own now.`.
- A transient top toast `Merged: W × H px` appears in addition to the pill.
- Dragging the merged group by an empty area (the gap) does not move the group (pimg moves all pictures, L1099-1106).
- With a Border the dashed multi-selection frame is not drawn along the outer edge of the border band.
- Changing **Match sizes** (native select change) drops the selection on desktop; the output stays `1548 × 932` instead of growing to `2000 × 1200`.
- Landscape 844x390: the dock has no **As placed** / **Unmerge** buttons and overlaps the panel.
