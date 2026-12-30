# Menu: image context menu + phone toolbars

The menu that opens on an image with a desktop right-click or a phone long-press (desktop flyout submenus, phone
in-place expansion), plus which toolbars/panels a phone shows by default and after selecting an image.
Everything here is 1:1 with pimg unless `deviations.md` says otherwise. Relevant deviations: **D1** (the hover/open
row tint `--pink2` and the `is-on` pink become the brand blue tint), **D2** (the draft may add the local
*Remove background* action; it must be the first item of the selected-image menu/toolbar), **D5** (English only),
**Q1** (pimg's *Crop to a size*, *Passport photo sheet*, *Straighten*, *Split into pieces* are open questions:
until dong peng decides, they are part of the 1:1 list).

## Source

| What | Where |
|---|---|
| Engine | `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js`, sha256 `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| Editor CSS | `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css`, sha256 `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| Long-press timer (550 ms, cancelled by second finger or >8 px move) | L1034, L1046, L1124 |
| `menuGuard` (lifted finger ignored for 350 ms) | L1230-1231 |
| Desktop `contextmenu` on canvas | L1267-1271 |
| Menu state / `menuModel()` (text, board, crop, single image, multi, canvas) | L1490-1606; single image L1536-1563; canvas L1592-1605 |
| Row rendering `menuButtons()`; submenu toggle on click | L1607-1631; toggle L1621; hover open L1622; leaf click L1626 |
| Flyout placement `placeSub()` (flip left if <210 px room, clamp bottom) | L1632-1638 |
| `openMenu()` (target pick, position + clamp) | L1639-1661 |
| Close: outside pointerdown, blur, resize, scroll | L1662-1667 |
| Keyboard inside menu (arrows, ArrowRight/Left on submenus, Esc) | L1668-1676 |
| Global Esc / ContextMenu key / Shift+F10 | L1727-1728 |
| Nano Banana 3 submenu items (`AI_MODES`, `aiMenu()`) | L3222-3233 |
| Phone sheet (`is-sheet`) toggled by dock button `data-act="panel"` | L1353, L1411; DOM `index.html` L153/167/176/186 |
| Menu CSS | editor CSS rules `.pc-menu`, `.pc-m-*` (rules 146-170), `@media (max-width:720px)` (rules 168-170, 401), `@media (min-width:721px)` (431), `@media (min-width:721px) and (max-height:800px)` (533-534) |
| Phone panel visibility | CSS rules 57-58 (desktop), 138-139 (`max-width:720px`: panel `display:none!important` unless `.is-sheet`) |

Note: the breakpoint in pimg is **720 px** (`max-width:720px` inline, `min-width:721px` flyout), not 600 px.
390x844 is inline; 844x390 landscape is flyout.

## States

| State | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|
| desktop-rightclick (single image menu) | ![](img/menu-desktop-rightclick-1440x900.png) | | |
| desktop-nano-flyout (Nano Banana 3 hovered) | ![](img/menu-desktop-nano-flyout-1440x900.png) | | |
| desktop-canvas (right-click on empty canvas) | ![](img/menu-desktop-canvas-1440x900.png) | | |
| phone-longpress | | ![](img/menu-phone-longpress-390x844.png) | |
| phone-nano-expanded (inline submenu) | | ![](img/menu-phone-nano-expanded-390x844.png) | |
| landscape (long-press, flyout layout) | | | ![](img/menu-landscape-844x390.png) |
| landscape-nano-flyout | | | ![](img/menu-landscape-nano-flyout-844x390.png) |
| phone-default-toolbars (nothing selected) | | ![](img/menu-phone-default-toolbars-390x844.png) | |
| phone-selected-toolbars (image selected) | | ![](img/menu-phone-selected-toolbars-390x844.png) | |
| phone-settings-sheet (after dock *Settings*) | | ![](img/menu-phone-settings-sheet-390x844.png) | |

Captured by `scripts/capture-menu.mjs` from pimg (DPR 1). Fixture: `fixtures/light-1200x800.png`.

## Controls

Single-image menu (L1536-1563), fixture 1200x800, not cropped, Windows/Linux modifier (`MOD` = `Ctrl+`, `⌘` on Mac).
Rows that pimg only shows conditionally: *Passport photo sheet* (when the passport studio is present, it is on
pimg.app), *Undo crop* (image is cropped), *Original size (W × H)* (image resized).

| ID | Name | Order | Text exactly as pimg (shortcut) | Hidden at |
|---|---|---|---|---|
| MENU-01 | Header | top | `<file name> · <w> × <h>` e.g. `light-1200x800 · 1200 × 800` (12px/800, dashed bottom border) | never |
| MENU-02 | Item list + order | 1-17 | `Copy image` (Ctrl+C), `Download as PNG` (format follows export setting), — , `Nano Banana 3 AI` ›, `Select several`, `Crop` (C), `Crop to a size (Instagram, passport…)`, `Passport photo sheet (4 × 6, A4)…`, `Trim transparent edges`, `Straighten (fix perspective)…`, `Rotate left`, `Rotate right`, `Flip` ›, `Split into pieces` ›, — , `Duplicate` (Ctrl+D), `Bring to front`, `Send to back`, — , `Delete` (Del) | never; long labels ellipsize (`.pc-m-t` `text-overflow:ellipsis`) |
| MENU-03 | Shortcut hints | right side of row | `Ctrl+C`, `C`, `Ctrl+D`, `Del` (12px/800 `#A39CB5`, no chip background) | never |
| MENU-04 | Row icons | left of every row | 18x18 SVG in `.pc-m-ic` (copy, download, sparkle, multi, crop, grid, person, trim, perspective, rotl, rotr, fliph, split, dup, front, back, trash); submenu rows show a 14px chevron | never |
| MENU-05 | Nano Banana 3 AI submenu | 4th row | `Cut out`, `Split into layers`, `Edit with words…`, `Upscale to 4K` (L3223-3233; no icons, no shortcuts). Never pressed by tests | only for one non-text image |
| MENU-06 | Flip submenu | row 13 | `Flip horizontally`, `Flip vertically` (L1557) | never |
| MENU-07 | Split into pieces submenu | row 14 | `2 side by side`, `2 stacked`, `3 side by side`, `3 stacked`, `2 × 2 grid`, `3 × 3 grid` (L1558-1561) | never |
| MENU-08 | Delete row | last | `Delete`, class `is-danger`, colour `#D9435F`, hover `#FFE4E8` | never |
| MENU-22 | Canvas menu (empty canvas) | — | header `Canvas · 1 image`; `Paste image` (Ctrl+V), `Add images…`, `Add sample pictures`, `New board`, `New carousel board (3 slides)`, `Add text`, — , `Select all` (Ctrl+A), `Fit all images` (⇧1), `Zoom to 100%`, — , `Remove all images` (danger). *Select all / Fit / Remove all* disabled (opacity .38) when the canvas is empty (L1592-1605) | — |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| MENU-09 | Desktop: right mouse button on an image | Browser menu suppressed; image becomes the selection; menu opens with its top-left at pointer +2/+2 px. If it does not fit on the right it opens to the left of the pointer (`sx - mw - 2`); if it does not fit below it is pushed up to `H - mh - 8` (never above 8 px). The menu may overlap the bottom dock (z-index 9 above it); it never leaves the viewport | L1267-1271, L1639-1659 |
| MENU-10 | Touch: finger held still 550 ms on an image | Menu opens at the finger (same placement as MENU-09), image selected, 12 ms vibration. The finger lifting afterwards does not press the row under it (`menuGuard`, 350 ms) | L1046, L1230 |
| MENU-11 | Touch: short tap (<550 ms) | No menu; the tap only selects | L1231 clears the timer on pointerup |
| MENU-12 | Touch: finger moves >8 px before 550 ms (drag) | No menu; the image is dragged; two fingers (pinch) also cancel | L1034, L1124 |
| MENU-13 | Desktop / >720 px: hover a row with › | Submenu flies out to the right (`left:100%`, 4px gap, min-width 190px, radius 16px). If the row's right edge + 210 > editor right edge it opens on the left (`.is-left`). Its top is clamped so its bottom stays 8 px above the editor bottom. Hovering a leaf row of the main list closes open submenus | L1622, L1627, L1632-1638 |
| MENU-14 | ≤720 px: tap a row with › | Submenu expands **in place** below the row (`position:static`, dashed border, 18 px left indent, no shadow) and the row turns tinted; tapping the same row again collapses it; opening one closes any other (L1621 toggle). Note: in Chromium touch emulation pimg's `mouseenter` (open) and `click` (toggle) both fire on the first tap, so on pimg the first tap appears to do nothing and the second opens. dong peng's expectation (REG-099) is one tap opens, next tap collapses | L1621-1622, CSS rule 170 |
| MENU-15 | Menu near viewport edges | Fully inside the viewport with ≥8 px margin at 1440x900 and 390x844 (menu left/top clamp). 844x390: pimg's flyout layout has no max-height, so the menu is pinned at top 8 px and its lower rows are cut off by the viewport (pimg limitation, not asserted) | L1655-1659 |
| MENU-16 | ≤720 px: long menu | `max-height: calc(100% - 16px)`, `overflow-y:auto`, `overscroll-behavior:contain`: with the Nano submenu expanded the menu scrolls inside itself and the last row (Delete) is reachable; the page behind does not scroll | CSS rule 401 |
| MENU-17 | Pointer down outside the menu (mouse or touch); Esc; window blur / resize / scroll | Menu closes; the outside pointerdown is still delivered (it can select / deselect) | L1662-1667, L1675, L1727 |
| MENU-18 | Keyboard: ContextMenu key or Shift+F10 with an image selected | Menu opens at the selection centre with the first enabled row focused; ArrowDown/ArrowUp cycle rows (wrap), ArrowRight opens a submenu and focuses its first row, ArrowLeft closes it, Esc closes | L1668-1676, L1728 |
| MENU-19 | Press a local row: Duplicate / Rotate left / Flip › Flip horizontally / Bring to front / Send to back / Delete | Menu closes and the action runs immediately (no AI, no network): duplicate adds a copy, rotate swaps W×H in the header, flip mirrors the image, delete removes it | L1626, L1554-1563 |
| MENU-20 | Phone 390x844, nothing selected | Exactly one bottom toolbar (add / paste / samples / AI / board / text / select / trash); the top zoom bar; **no** right panel (Edit/Export) and no second toolbar | CSS rule 138 (`.pc-panel{display:none!important}` ≤720) |
| MENU-21 | Phone, tap an image | The bottom toolbar switches to the selected-image tools (Nano Banana 3 AI, Crop, Delete, Copy, Download, Settings). The size/export panel stays hidden until the dock **Settings** button (`data-act="panel"`, title "Size and export settings") is tapped; it then opens as a bottom sheet (`left/right:10px; bottom:74px; max-height:58%`). Tapping Settings again closes it; deselecting closes it | L1353, L1411, CSS rules 138-139 |

## Key CSS

Computed on pimg (Chromium, 1440x900 / 390x844):

| Part | Desktop (>720) | Phone (≤720) |
|---|---|---|
| `.pc-menu` | absolute, z 9, min-width 236px, max-width 340px (300px base, 340 at ≥721), padding 6px, radius 18px, border 1.5px `--line` (`rgb(237,229,243)`), bg `rgba(255,255,255,.97)` + blur(14px), shadow `0 24px 50px -18px rgba(45,36,69,.45), 0 6px 14px -8px rgba(45,36,69,.25)`, pop animation .12s | min-width 220px, max-width 300px, max-height calc(100% - 16px), overflow-y auto |
| `.pc-m-head` | 12px / 800, `rgb(107,98,131)`, padding 6px 10px 7px, 1.5px dashed bottom border, ellipsis | same |
| `.pc-m-i` row | height 36px (32px when height ≤800), padding 0 10px, gap 10px, radius 11px, computed font 17px, colour `rgb(45,36,69)`; hover / open bg `--pink2` (D1: brand blue tint in the draft) | height 42px, computed font 16.5px |
| `.pc-m-ic` | 18x18 | same |
| `.pc-m-k` | 12px / 800 `#A39CB5`, transparent background; chevron 14px | same |
| `.pc-m-sep` | 1.5px, margin 4px 8px, `--line` | same |
| `.pc-m-sub` | absolute, left 100%, margin-left 4px, min-width 190px, padding 6px, radius 16px, bg #fff, shadow `0 20px 40px -16px rgba(45,36,69,.4)` | static, margin 2px 0 4px 18px, dashed border, no shadow |
| Danger row | `#D9435F`, hover bg `#FFE4E8` | same |

## Draft gaps seen while writing

Seen on `https://switchbg.com/combine-images` (production v34, same engine family) on 2026-12-30:

- Item order differs: *Nano Banana 3 AI* is the first row (pimg: after *Copy image* / *Download as PNG* and a separator).
- Missing rows: *Crop to a size…*, *Passport photo sheet…*, *Straighten (fix perspective)…*, *Split into pieces* (Q1, still 1:1 until decided).
- No row icons at all (pimg: 18px icon on every row).
- Rows are 34px / 13.5px / 600 on every width (pimg 36px desktop, 42px phone); shortcut hints are grey chips (pimg: plain text).
- Desktop: menu gets a max-height and is clamped above the dock (pimg: no max-height, may overlap the dock).
- Menu radius 16px, z-index 70030, 1px separators (pimg 18px, 9, 1.5px).
- Phone: selected-image dock has an extra *Edit image: size, scale, opacity* button that pimg does not have (pimg: Nano Banana 3 AI, Crop, Delete, Copy, Download, Settings); *Remove background* first is D2.
- Console: 404 on `/qb492/me?next=…` and aborted JSON requests on every load (fails the zero-error gate).
