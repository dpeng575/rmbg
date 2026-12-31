# Dialogs behind the image menu (Q1)

The four rows of the single-image menu that dong peng decided to build 1:1 (`deviations.md` Q1, 2026-12-31):
*Crop to a size (Instagram, passport…)*, *Passport photo sheet (4 × 6, A4)…*, *Straighten (fix perspective)…* and
*Split into pieces* › six layouts. The rows themselves (text, order, icon) are `spec/menu.md` MENU-02 / MENU-07; this
file specs what each row opens, its controls, defaults, preview, apply / cancel and output. All four are local canvas
operations (no AI, no network), so tests apply them; downloads stay local.

The look of the size-presets popup as a popup (two columns, search on top, REG-021) is owned by `spec/popup.md`; here it
is specced as reached from the menu, with its list, search and result.

Tests: `tests/dialogs.spec.mjs` (helpers `tests/helpers/dialogs.mjs`; `DLG_SUT=pimg` runs every test against pimg as a
sanity check of the assertions). Screenshots: `scripts/capture-dialogs.mjs`.

Relevant deviations: **D1** blue instead of pink for brand accents (the straighten quad stroke `#FF5C8A` / handle ring
`#D92D66`, the Straighten / Apply pill, the search focus border, the `is-on` preset, the Sizes chip tint, selection
frames around split pieces). **D5** English only: pimg's zh/ja/ko-only presets (`l:` rows) are not shown in the English
build, so the draft lists only the 22 English presets. No other deviation applies.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` (engine) | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` (editor CSS) | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| `https://pimg.app/tc8i/t-scene-passport-photo-sheet.73b7895ce038.js` (passport studio page, 302 lines) | `c0ab1b2293d5765a5a71307cde8acc8a7b2c5694f20ffaf3c9e593a3684a6931` |
| `https://pimg.app/tc8i/t-scene-passport-photo-sheet.efe51e46dff8.css` (passport studio CSS) | `484f3512fee8ea03f7e8c65be062c3fa4748166d2fc88ee3b262f6eb418cebe7` |

The passport files were fetched 2026-12-30 from `https://pimg.app/passport-photo-4x6-template` (not yet in
`npm run source:check`). Line numbers `L…` are the engine; `pp L…` the passport script.

| Lines | What |
|---|---|
| L1544-1561 | single-image menu rows: `Crop to a size…` → `openPresets`, `Passport photo sheet…` → `sendToStudio('passport')` (only when `STUDIOS.passport`, L60), `Straighten…` → `straighten`, `Split into pieces` sub → `splitSel(cols, rows)` |
| L627-641 | `startCrop` (crop mode on the selected picture, Sizes chip reset to "Sizes", view fits the whole picture) |
| L643-654 | `applyCrop`: with a preset target the picture is sized to exactly `w × h`; toast `{name}: {w} × {h}` |
| L655 | `cancelCrop` (also closes the presets popup) |
| L1786-1826 | `PRESETS` (by use) and the LANG filter |
| L1827-1840 | `presetList(filter)`: groups, thumbnail box (26 px on the long side, min 6), name + `w × h`, empty message |
| L1841-1848 | `openPresets` (enters crop first if needed; clears search; focuses it on fine pointers only), `closePresets` |
| L1849-1862 | `setCropPreset`: ratio + target, crop box centred and as large as fits, chip label `w×h`, enlarge toast |
| L1863-1868 | list click, search `input`, Esc / Enter in the search box, outside `pointerdown` closes |
| L1426 | dock chip `data-act=presets` toggles the popup |
| L1737 | global Esc: closes the presets popup before leaving crop |
| L543-562 | `splitSel(cols, rows)`: pieces, gap, selection, toast |
| L1305-1312 | `syncLite`: `is-pieces` when the whole split group is selected; dock button `Download {n} pieces` |
| L1566-1568 | multi-selection menu header `{n} images · merged {w} × {h}` |
| L2223-2256 | `downloadPieces` (ZIP `<name>-<n>-pieces.zip`, files `<name>-<i>.<ext>` in grid order) / `piecesSheet` (phones with a share sheet) |
| L2476-2487 | `dialog(title)` shell: backdrop, card, header, × close, Esc (capture), backdrop press |
| L2488-2526 | `croppedSource`, `homography`, `detectQuad` (auto edge finder), `warpQuad` (bilinear) |
| L2527-2562 | `straighten()` dialog: texts, buttons, preview paint, corner drag, apply |
| L2563-2577 | hand-off store (`pimg-handoff` IndexedDB, key `h`, 10 min), `sendToStudio(kind)` |
| index.html L199 | crop dock chip `data-act="presets"` title `Sizes for social media, photos and print`, label `Sizes` |
| index.html L206-209 | `.pc-presets` popup DOM (`<b>Crop to a size</b>`, search input, `.pc-plist`) |
| index.html L165 | multi dock button `data-act="pieces"` `Download pieces` |
| CSS rules 226-246, 397-399 | presets popup, list, items, Sizes chip; ≤720 px two equal columns |
| CSS rules 350-366 | `.pc-dlg` dialog shell |
| pp L5-17 | passport `SPECS` (8 documents), spacing presets, default doc `{s:'us', n:0 (Fill), head:30}` |
| pp L191-201 | passport `paint`: sheet preview, fit count `{n} photos on one sheet`, `· edge to edge: {n}`, px label, buttons disabled without a photo |
| pp L225-242 | passport downloads (JPG sheet, PDF, single photo), file names, status line |
| pp L285-287 | passport page takes the hand-off (`hoTake('passport')`) and loads the picture |

## States

Captured from pimg by `scripts/capture-dialogs.mjs` at DPR 1 with `fixtures/light-1200x800.png` (1440x900 mouse,
390x844 and 844x390 touch).

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| presets-open | menu › Crop to a size: crop mode + "Crop to a size" popup above the crop dock | `img/dlg-presets-open-1440x900.png` | `img/dlg-presets-open-390x844.png` | `img/dlg-presets-open-844x390.png` |
| presets-search | `passport` typed: 2 items, one group | `img/dlg-presets-search-1440x900.png` | `img/dlg-presets-search-390x844.png` | `img/dlg-presets-search-844x390.png` |
| presets-picked | *Instagram post, square* picked: square crop box, chip `1080×1080`, enlarge toast | `img/dlg-presets-picked-1440x900.png` | `img/dlg-presets-picked-390x844.png` | `img/dlg-presets-picked-844x390.png` |
| straighten | menu › Straighten: dialog, whole picture selected, `Result: 1200 × 800 px` | `img/dlg-straighten-1440x900.png` | `img/dlg-straighten-390x844.png` | `img/dlg-straighten-844x390.png` |
| straighten-dragged | top-left corner dragged in, result smaller | `img/dlg-straighten-dragged-1440x900.png` | `img/dlg-straighten-dragged-390x844.png` | `img/dlg-straighten-dragged-844x390.png` |
| split-3x3 | Split into pieces › 3 × 3 grid: 9 selected pieces with gaps, toast, `Download 9 pieces` | `img/dlg-split-3x3-1440x900.png` | `img/dlg-split-3x3-390x844.png` | – (row unreachable, see note) |
| passport | Passport photo sheet hand-off page, scrolled to the editor (photo, sizes, sheet) | `img/dlg-passport-1440x900.png` | `img/dlg-passport-390x844.png` | `img/dlg-passport-844x390.png` |

Notes on 844x390 (landscape, touch): pimg uses the desktop flyout menu above 720 px and it has no max-height, so the
single-image menu (≈ 790 px tall) is pinned at the top and every row below ≈ 380 px is cut off by the viewport
(`spec/menu.md` MENU-15). *Split into pieces* (row 14) cannot be reached there, so its state and tests are skipped at
844x390 on both sides (same limit, not a draft gap). In landscape the Straighten card (`max-height: calc(100vh - 32px)`,
`overflow:auto`) scrolls as a whole: its title, × and footer scroll with the content (pimg does not pin the dialog header).

Touch note: in Chromium touch emulation a tap on pimg's *Split into pieces* row fires the compat `mouseenter` (opens,
L1622) and then `click` (L1621 toggles it shut), and the emulated mouse then leaves to the canvas, so taps never leave the
submenu open. The tests fall back to hovering the row on touch projects (annotated); the leaf row is still tapped.

## Controls

### Crop to a size (presets popup)

| ID | Name | Order | Text exactly as pimg | Hidden at |
|---|---|---|---|---|
| DLG-01 | Popup title + search | top row | `<b>Crop to a size</b>`; search `type=search`, placeholder `Search: instagram, passport, 4k…`, aria-label `Search sizes`. Opening from the menu enters crop mode on the picture (crop dock with ratio chips, `Sizes` chip, Cancel, Apply) | never |
| DLG-02 | Preset list | below the search, scrolls | 3 groups (headings uppercase via CSS): **Social media** — Instagram post, square 1080 × 1080 · Instagram post, portrait 1080 × 1350 · Instagram / TikTok story 1080 × 1920 · YouTube thumbnail 1280 × 720 · X (Twitter) post 1600 × 900 · X (Twitter) header 1500 × 500 · Facebook / link preview 1200 × 630 · Facebook cover 851 × 315 · LinkedIn banner 1584 × 396 · Pinterest pin 1000 × 1500; **Photos & print** — Passport photo 2 × 2 in (US) 600 × 600 · ID photo 35 × 45 mm 413 × 531 · Print 4 × 6 in 1800 × 1200 · Print 5 × 7 in 2100 × 1500 · ID card 85.6 × 54 mm (300 dpi) 1011 × 638 · A4 at 300 dpi 2480 × 3508; **Web & devices** — Profile picture 400 × 400 · App icon 512 × 512 · Full HD wallpaper 1920 × 1080 · 4K wallpaper 3840 × 2160 · Phone wallpaper 1170 × 2532 · Blog / website hero 1920 × 1080. Each item: shape thumbnail (`w,h × 26/max(w,h)`, min 6 px, 2 px ink border, `#FFE3EA` fill), bold name, small `w × h` | never (zh/ja/ko rows are language-only, D5) |
| DLG-02a | Empty result | in the list | `No size matches. Try “square”, “story” or a number like 1080.` | when something matches |
| DLG-02b | Sizes chip | crop dock | title `Sizes for social media, photos and print`, label `Sizes`; after a pick shows `w×h` (no spaces) with class `is-preset`; ≤720 px label max 72 px with ellipsis | outside crop mode |

### Passport photo sheet (hand-off page `/passport-photo-4x6-template`)

The menu row does not open a dialog: it stores the picture (cropped source, PNG) in the `pimg-handoff` IndexedDB and
navigates to the passport studio page, which loads it (pp L287). One picture only (`list.slice(0, 1)`).

| ID | Name | Order | Text / default exactly as pimg | Hidden at |
|---|---|---|---|---|
| DLG-07 | Page | — | breadcrumb `Pimg.app › Passport photo sheet`, H1 `Passport Photo 4x6 Template: Print Your Own Sheet`; step 1 `Your photo` `drag the 3 lines onto your head`, button `Use another photo`, lines `Top of head` (pink), `Chin` (purple), middle (green dashed) | never |
| DLG-08 | Document select (aria-label `Document`) | step 2 row | options `US passport / visa · 2 × 2 in` (default), `UK passport · 35 × 45 mm`, `Schengen / EU · 35 × 45 mm`, `Canada passport · 50 × 70 mm`, `Australia passport · 35 × 45 mm`, `India passport · 35 × 45 mm`, `China visa · 33 × 48 mm`, `Japan passport · 35 × 45 mm` | never |
| DLG-08 | Copies select (aria-label `Copies`) | next to it | `Fill` (default), `1 ×` … `12 ×` | never |
| DLG-08 | Head size slider | under it | range 25–35 step 0.5, default 30; label `Head 30.0 mm allowed 25–35 mm` (allowed range per document) | never |
| DLG-08 | Warnings | under the slider | e.g. `⚠ The photo is too tight here: white is added. Take it from a little further away.` / `⚠ Background looks dark or coloured` (photo dependent) | when fine |
| DLG-08 | `+ Add another size` | step 2 bottom | adds the next unused document with 2 copies | never |
| DLG-08 | Print on select | step 3 | `4 × 6 in photo print` (default), `10 × 15 cm photo print`, `5 × 7 in photo print`, `A4 paper`, `US Letter paper` | never |
| DLG-08 | Cut marks / 50 mm check bar | step 3 | two checkboxes, both on | never |
| DLG-08 | Spacing select | step 3 | `Safe · 3 mm edge, 2 mm gaps` (default), `Tight · 1.5 mm edge, no gaps`, `Edge to edge · fits the most` | never |
| DLG-08 | Fit line | under the sheet preview | `2 photos on one sheet · edge to edge: 6` for the defaults | never |
| DLG-09 | Downloads | bottom | `⬇ JPG for the photo lab` / `1800 × 1200 px at 300 dpi` (main), `⬇ PDF for your printer` / `prints at actual size`, `⬇ Single photo` / `one cut photo as JPG`; disabled until a photo is loaded | never |

### Straighten dialog

| ID | Name | Order | Text exactly as pimg | Hidden at |
|---|---|---|---|---|
| DLG-10 | Header | 1 | title `Straighten` (18px/900), close `×` button, aria-label `Close` | never |
| DLG-10 | Help text | 2 | `Drag the four corners onto the edges of the card, page or screen. It is flattened into a straight rectangle.` | never |
| DLG-10 | Tools | 3 | `✨ Find the edges` (re-runs auto detection), `Whole picture` (corners to the picture corners) | never |
| DLG-10 | Preview stage | 4 | picture scaled to fit (`min(stage width / w, min(55 vh, 520) / h)`), outside of the quad dimmed `rgba(45,36,69,.5)`, quad stroke 2 px `#FF5C8A`, corner handles r 9 white fill + 3 px `#D92D66` ring (D1: blue) | never |
| DLG-10 | Footer | 5 | left `Result: {w} × {h} px` (mean of opposite edge lengths, source px), right pill `Straighten` (`pc-pill--go`) | never |

### Split into pieces

| ID | Name | Order | Text exactly as pimg | Hidden at |
|---|---|---|---|---|
| DLG-15 | Submenu rows | menu row 14 › | `2 side by side` (2×1), `2 stacked` (1×2), `3 side by side` (3×1), `3 stacked` (1×3), `2 × 2 grid`, `3 × 3 grid` | never (MENU-07) |
| DLG-15 | Toast | after split | `Split into {n} pieces. Download pieces saves them as separate files, numbered in order.` (ok style, 2.6 s) | — |
| DLG-15 | Dock button | multi dock, replaces nothing | `Download {n} pieces` (`pc-pill--go pc-pieces`, ≤720 px shows the icon + `× {n}`); visible only while exactly the whole split group is selected | otherwise |

Note: pimg also has a *Split into pieces* section in the Edit panel (`2 across`, `2 down`, `2×2`, `3×3`; index.html
L232-237, handler L1375) calling the same `splitSel` — panel region, not covered here.

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| DLG-01 | Image menu › *Crop to a size…* (right-click / long-press, then click / tap the row) | Crop mode starts on that picture (view fits the whole picture, ratio `Free` on, chip `Sizes`), the presets popup opens centred above the crop dock (`left:50%`, `bottom:84px`, 70 px ≤720), search cleared, list unfiltered. Search box focused on a mouse device only (`pointer: coarse` → no focus, so no on-screen keyboard) | L1841-1847, L627 |
| DLG-02 | Look at the list | 22 English presets in 3 groups, pimg order; 2 columns (`repeat(auto-fill,minmax(205px,1fr))` in a 560 px popup; `1fr 1fr` ≤720 px); list scrolls inside the popup (`max-height:min(460px,100% - 180px)`) | L1827-1840, CSS 229-246 |
| DLG-03 | Type in the search box | Live filter on `name + keywords + "wxh" + w + h`, case-insensitive: `passport` → *Passport photo 2 × 2 in (US)*, *ID photo 35 × 45 mm* (group Photos & print only); `1080` → every preset with 1080 in its size; nothing → empty message. **Enter** picks the first visible item; **Esc** closes the popup only (crop stays) | L1828-1829, L1864-1867 |
| DLG-04 | Click / tap a preset | Crop box gets the preset ratio, centred on the current box, as large as the picture allows; ratio chips lose `is-on`; Sizes chip shows `w×h`; popup closes. If the crop is smaller than 98 % of the preset's long side: toast `This picture is smaller than {w} × {h}, so it will be enlarged.` (1200×800 + Instagram square → 800×800 crop → toast) | L1849-1862 |
| DLG-05 | Apply (crop dock pill / Enter) after a preset | Picture cropped and sized to exactly the preset pixels; toast `{name}: {w} × {h}` (e.g. `Instagram post, square: 1080 × 1080`); menu header then reads `<name> · 1080 × 1080`; view fits the picture | L643-654 |
| DLG-06 | Esc / pointerdown outside the popup / the Sizes chip | Esc and an outside press close the popup and keep crop mode; the Sizes chip toggles it (outside-press handler ignores the chip). Cancel (×, Esc again) leaves crop and closes the popup | L1868, L1426, L1737, L655 |
| DLG-07 | Image menu › *Passport photo sheet (4 × 6, A4)…* | The cropped picture is put in IndexedDB (`pimg-handoff`, `{to:'passport', at, files}`), then the page navigates to `/passport-photo-4x6-template` in the same tab; that page loads the picture into step 1 within 10 min of the hand-off; download buttons become enabled. On failure: toast `Could not open it here. Download the pictures and add them on that page instead.` | L2568-2577, pp L285-287, pp L200 |
| DLG-08 | Passport page defaults | As in Controls; changing any control repaints the sheet preview and the fit line | pp L178-201 |
| DLG-09 | Passport: change *Print on*, press *JPG for the photo lab* | Label under the JPG button follows the paper at 300 dpi (A4 → `3508 × 2480 px at 300 dpi`). JPG: local download `passport-photos-<doc>-<paper>.jpg` (defaults: `passport-photos-us-2x2-4x6.jpg`), status `1800 × 1200 px · 2 photos on one sheet · <size> KB`; PDF: `passport-photos-…pdf`; Single photo: `passport-photo-us-2x2.jpg` | pp L199, L225-242 |
| DLG-10 | Image menu › *Straighten (fix perspective)…* | Dialog opens (fixed, `z-index:2000`), corners from `detectQuad` (biggest blob that differs from the border colour; falls back to the whole picture for small / edge-touching shapes) — the light fixture gives the whole picture: `Result: 1200 × 800 px` | L2527-2537, L2498-2514 |
| DLG-11 | Press within 30 px (preview px) of a corner and drag (mouse or one finger) | That corner follows the pointer, clamped to the picture; pointer captured; quad, dim and footer repaint live. Cursor on the preview: `crosshair`; `touch-action:none`. *Whole picture* resets to the picture corners; *Find the edges* re-detects | L2549-2557, CSS 361 |
| DLG-12 | Press the *Straighten* pill | Picture warped to a `w × h` rectangle (each side ≤ 4000, ≥ 8), replaces the picture's pixels at the same display scale (undoable), dialog closes, toast `Straightened: {w} × {h}` | L2553-2558 |
| DLG-13 | × button / press on the backdrop / Esc | Dialog removed, picture unchanged. Esc listener is on capture phase and stops propagation (does not also deselect) | L2477-2487 |
| DLG-14 | Dialog layout at any size | Backdrop `position:fixed; inset:0` `rgba(30,22,45,.55)`, padding 16 px; card `width:min(760px,100%)`, `max-height:calc(100vh - 32px)`, `overflow:auto`, radius 22 px, padding 16/18 px; on phones the card stays inside the screen with the close button reachable | CSS 350-366 |
| DLG-15 | Image menu › *Split into pieces* › layout | One picture becomes cols × rows pieces (same file, different crop, numbered `<name>-1…n` in grid order), placed in a grid with a gap, all pieces selected (multi state, `is-pieces`), layout `As placed`, view fits everything; toast; dock `Download {n} pieces`. Undoable in one step | L543-562, L1311-1312 |
| DLG-16 | Split 3 × 3 (REG-013) | 9 pieces (menu header `9 images · merged …`, dock `Download 9 pieces` — never 10); gap between pieces = `max(16, 4 % of the picture's shorter display side)` world px (1200×800 → 32 px = 8 % of a 400 px piece) so the selection frames do not fill it — the canvas / checker shows through the middle of every gap; the size label under the selection reads `Merged: 1264 × 864 px` (1200 + 2 × 32, 800 + 2 × 32). On ≤720 px the dock button shows the download icon + `× 9` (text kept for screen readers, CSS L438-439) | L546, L1568 |
| DLG-17 | Press *Download {n} pieces* | Desktop: one ZIP `<name>-<n>-pieces.zip` with `<name>-<i>.<ext>` (pad to 2 digits above 9 pieces, original format). Phones with a share sheet: dialog `Your {n} pieces are ready` with thumbnails, `Save or share` / `Save to Photos` (iOS) and `Download ZIP` | L2224-2256 |

## Key CSS

| Element | Values (pimg) |
|---|---|
| Presets popup `.pc-presets` | absolute, z 8, `left:50%; bottom:84px` (70 px ≤720), `width:min(560px,100% - 24px)`, `max-height:min(460px,100% - 180px)`, padding 12, radius 22, `rgba(255,255,255,.98)`, border 1.5 px `#EDE5F3`, shadow `0 30px 60px -20px rgba(45,36,69,.45)` |
| Popup head | flex gap 10, `b` 15 px nowrap; search height 36, padding 0 12, border 1.5 px `#EDE5F3`, radius 12, font 700 13.5 px Nunito; focus border `#FF5C8A` (D1: blue) |
| Group heading `.pc-pg` | 900 12 px uppercase, letter-spacing .04em, `#6B6283`, margin 8/2/4 |
| Item `.pc-pi` | flex gap 9, padding 7/9, border 1.5 px `#EDE5F3`, radius 12, white; hover `#F5B3C6` / `#FFF6F8`; on `#FF5C8A` / `#FFE3EA` (D1); name 12.5 px bold ellipsis, size 11.5 px 700 `#6B6283` |
| Sizes chip | `#FFE3EA` bg, `#FBCAD7` border, `#E23C6E` text (D1: blue tint), icon 16 px |
| Dialog backdrop `.pc-dlg` | fixed, inset 0, z 2000, flex centre, padding 16, `rgba(30,22,45,.55)` |
| Dialog card `.pc-dlg-in` | `width:min(760px,100%)`, `max-height:calc(100vh - 32px)`, overflow auto, white, radius 22, padding 16/18, shadow `0 30px 80px -20px rgba(0,0,0,.5)`, font 400 15px/1.5 Nunito, colour `#2D2445` |
| Dialog title | 18 px / 900; close `.pc-dlg-x` 36×36, radius 12, border 1.5 px `#EFE6F4`, 22 px `×` |
| Help text `.pc-dlg-p` | 14.5 px `#625A78`, margin 6/0/10 |
| Tool buttons | height 36, padding 0 12, radius 12, border 1.5 px `#EFE6F4`, weight 800 |
| Stage | `#F3EEF7`, radius 12, padding 8; canvas `cursor:crosshair; touch-action:none`, radius 6 |
| Footer | flex space-between, gap 12, wrap; result 700 13.5 px `#625A78` |
| Measured 1440x900 (light fixture) | card 760 × ~600 at x 340; title 18 px |

## Draft gaps seen while writing

Measured on production v34 (`https://switchbg.com/combine-images`, 2026-12-30), single-image menu:
`Nano Banana 3 AI, —, Copy image, Download as PNG, —, Select several, Crop, Trim transparent edges, Rotate left,
Rotate right, Flip, —, Duplicate, Bring to front, Send to back, —, Delete`.

- No *Crop to a size (Instagram, passport…)* row (DLG-01…06 fail at the row check).
- No *Passport photo sheet (4 × 6, A4)…* row and no passport studio page / hand-off (DLG-07…09).
- No *Straighten (fix perspective)…* row, no perspective dialog (DLG-10…14).
- No *Split into pieces* row / submenu (DLG-15…17, REG-013); so no pieces, gap, `Download {n} pieces`.
