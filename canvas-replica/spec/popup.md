# Popups (size presets, Done / download, Adjust each picture, Shortcuts)

Tests: `tests/popup.spec.mjs` (helpers `tests/helpers/popup.mjs`). Screenshots: `scripts/capture-popup.mjs`.
`POPUP_SUT=pimg` runs every assertion against pimg as a sanity check of the test itself (compares are skipped then).

The four popups of the editor that are not menus or crop/AI dialogs:

| Popup | pimg element | How a user opens it |
|---|---|---|
| Size presets ("Crop to a size") | `.pc-presets` (index.html L206-L209), list built by `presetList()` | select a picture → **Crop** → **Sizes** chip in the crop toolbar (`data-act="presets"`) |
| Done (batch results / download) | `.pc-res` > `.pc-res-card[role=dialog][aria-label="Batch results"]` (index.html L391-L404) | select pictures → dock **Batch** → **Process N pictures** |
| Adjust each picture | `dialog()` shell `.pc-dlg` > `.pc-dlg-in` + `framing()` | Batch → **+ Add step** › **Crop to ratio or size** → **Adjust each picture** (also **Adjust framing** in the Done popup) |
| Shortcuts | `.pc-help` > `.pc-help-card[role=dialog][aria-label="Keyboard shortcuts"]` (index.html L416-L433) | top-bar **Help** button (`data-act="help"`, right end) or `?` |

The image-menu dialogs (*Crop to a size* from the menu, *Straighten*, *Passport photo sheet*, *Split into pieces*) are specced in
`spec/dialogs.md`; that file reuses this popup for *Crop to a size*.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |

Line ranges (engine):

| Lines | What |
|---|---|
| L1788-L1826 | `PRESETS` (`{l?, g, t, w, h, q}`); L1827 drops rows whose `l` is not the page language → English: 22 sizes in 3 groups |
| L1827-L1840 | `presetList(filter)`: filter on `t + T(t) + q + "WxH" + W + H`, group heading `.pc-pg`, grid `.pc-pgrid`, item `.pc-pi` (shape `<i>` scaled to 26 px on the long side, min 6 px; `<b>` name, `<small>` `W × H`); empty → `No size matches. Try “square”, “story” or a number like 1080.` |
| L1841-L1847 | `openPresets()`: enters crop if needed (needs exactly 1 selected), clears the search, shows the box, focuses the search only when `(pointer: coarse)` does not match |
| L1848 | `closePresets()` |
| L1849-L1861 | `setCropPreset(i)`: crop ratio = W/H, centred crop box, chip `.pc-chip--sizes` gets `is-preset` and label `W×H`, popup closes; toast `This picture is smaller than {w} × {h}, so it will be enlarged.` when the crop is < 98 % of the target |
| L1862-L1868 | list click, live search on `input`, Esc (closes, `stopPropagation`), Enter (presses the first `.pc-pi`), capture-phase `pointerdown` outside the box (and not on the chip) closes |
| L1428 | action `presets`: the chip toggles the popup |
| L1737 | global Esc order: multi-select mode → presets → Done popup → crop → Shortcuts → deselect |
| L2053-L2090 | `runBatch()`: button label `Working… i / n`, then `showResults()` |
| L2092-L2106 | `showResults()`: rows (`img`, `<b>` name, `W × H · a KB → b KB`, `[data-r-dl]` "Download this one"), summary `N pictures · a → b[ · p% smaller]`, `res-frame` hidden unless a framable crop step exists |
| L2107-L2136 | `saveBlob`, `uniqueNames`, `downloadZip` (`pimg-batch-N.zip`, toast `ZIP saved with {n} pictures`), `downloadEach` (350 ms apart), `resultsToCanvas` |
| L2137-L2147 | `.pc-res` click: backdrop closes, row download, ZIP / One by one / Put on canvas / Adjust framing / × |
| L2180-L2224 | `framable()`, `framing(si, rerun)`: dialog `Adjust each picture` (`.pc-dlg-in--wide`), text, Keep the middle/top/bottom, one `.pc-fr` tile per selected picture (preview ≤ 440 px, `.pc-fr-box` frame, range 100-300 step 5 `aria-label="Zoom"`), drag on the stage moves the frame, `Done` / `Apply and process again` |
| L2477-L2486 | `dialog(title)`: `.pc-dlg` > `.pc-dlg-in[role=dialog]` > `header` (`<b>` title + `.pc-dlg-x` "×" `aria-label="Close"`) + `.pc-dlg-b`; Esc (capture, `stopPropagation`), `pointerdown` on the backdrop, × close |
| L729-L748 | `saveSheet()`: on touch devices that can share files, Download opens `Your picture is ready` (`pc-dlg--save`) instead of saving directly (not reachable in headless Chromium: `navigator.canShare` is false) |
| L1393, L1432, L1757 | Shortcuts: `help` action toggles `.pc-help`; click on the backdrop closes; `?` toggles |
| index.html L92 | Help button `.pc-b.pc-hide-s[data-act=help]`, `title="Shortcuts"`, `aria-label="Keyboard shortcuts"`, last in `.pc-top` |

CSS (`t-combine-images.d337251b24f9.css`, rule numbers when split on `}`): `.pc-help*` 107-113, `.pc-res*` 214-225, `.pc-presets*`/`.pc-p*` 229-246,
`.pc-dlg*`/`.pc-fr*` 350-377, ≤ 720 px overrides 245-246 and 397-399, `.pc kbd` 49.

## States

Captured from pimg by `scripts/capture-popup.mjs` at DPR 1 (mouse at 1440x900, touch at the other two). Fixtures: `light-1200x800.png`
(presets), `light` + `dark-800x1200.png` (Done, Adjust), 12 copies of the three fixtures (Done scrolled).

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| presets | Sizes popup open over crop mode, empty search | `img/popup-presets-1440x900.png` | `img/popup-presets-390x844.png` | `img/popup-presets-844x390.png` |
| presets-search | search `passport` → 2 items | `img/popup-presets-search-1440x900.png` | `img/popup-presets-search-390x844.png` | `img/popup-presets-search-844x390.png` |
| done | Done popup after Process (2 pictures, default step Resize 1080) | `img/popup-done-1440x900.png` | `img/popup-done-390x844.png` | `img/popup-done-844x390.png` |
| done-scrolled | Done popup with 12 rows, list scrolled; title + × stay | `img/popup-done-scrolled-1440x900.png` | `img/popup-done-scrolled-390x844.png` | `img/popup-done-scrolled-844x390.png` |
| adjust | Adjust each picture (crop step 1:1, Keep the middle) | `img/popup-adjust-1440x900.png` | `img/popup-adjust-390x844.png` | `img/popup-adjust-844x390.png` |
| help | Shortcuts popup | `img/popup-help-1440x900.png` | – (no Help button ≤ 720 px) | `img/popup-help-844x390.png` |

Deviation D1 applies: pimg pink (`#FF5C8A` search focus border, `.pc-pi.is-on` border, `#D92D66` frame outline / range accent, Download ZIP
gradient `#DF3570 → #D42A63`) is brand blue on the draft. D5: English only. Everything else is 1:1.

## Controls

| ID | Name | Where / order | Text / tooltip (exact) | Hidden at |
|---|---|---|---|---|
| POPUP-01 | Sizes chip | crop toolbar, after the ratio chips | `title="Sizes for social media, photos and print"`, label `Sizes`, after a pick `W×H` | – |
| POPUP-01 | Presets header | one row: title `<b>` then search | title `Crop to a size`; search `type=search`, placeholder `Search: instagram, passport, 4k…`, `aria-label="Search sizes"` | – |
| POPUP-02 | Groups (English) | heading (uppercase via CSS) + 2-column grid | `Social media` (10), `Photos & print` (6), `Web & devices` (6) | – |
| POPUP-02 | Preset item | shape icon, name, size | e.g. `Instagram post, square` / `1080 × 1080` (full list: L1788-L1826 without `l:` rows) | – |
| POPUP-10 | Done title | top-left of the card | `Done!` | – |
| POPUP-10 | Done summary | under the title | `2 pictures · 11 KB → 37 KB` (`· p% smaller` only when smaller) | – |
| POPUP-10 | Result row | thumb, name, `W × H · a KB → b KB`, download | row button `aria-label` / `data-tip` `Download this one` | – |
| POPUP-10 | Done buttons | one row, wraps | `Download ZIP` (primary, download icon), `One by one`, `Put on canvas`, `Adjust framing`* | *pimg quirk: `hidden` is set when there is no crop step but `.pc-pill{display:inline-flex}` overrides it, so it shows (as a 2nd row) and does nothing. Not tested |
| POPUP-15 | Done close | absolute, top 10 / right 10 | `aria-label="Close"`, 42 × 42 X icon | – |
| POPUP-20 | Adjust title / close | `header`: `<b>` + `.pc-dlg-x` | `Adjust each picture`; `×` `aria-label="Close"` | – |
| POPUP-20 | Adjust text + tools | | `Drag the frame to choose which part each picture keeps. Use the slider to zoom in.`; buttons `Keep the middle` `Keep the top` `Keep the bottom` | – |
| POPUP-20 | Tile | stage (preview + frame), range | range min 100 max 300 step 5 value 100, `aria-label="Zoom"` | – |
| POPUP-20 | Adjust primary | bottom, full width pill | `Done` (from the Done popup: `Apply and process again`) | – |
| POPUP-30 | Help button | top bar, last button | `title="Shortcuts"` (shown as tooltip), `aria-label="Keyboard shortcuts"` | ≤ 720 px (`.pc-hide-s`) |
| POPUP-31 | Shortcuts list | `dl`, 2 columns | `Ctrl V` Paste an image · `Ctrl C` Copy selection as one image · `Ctrl A` Select all images · `Shift + click / drag` Pick several images · `Space + drag` Pan the canvas · `Ctrl + scroll / pinch` Zoom · `C or double-click` Crop · `Shift + corner drag` Resize freely · `Arrow keys` Nudge (Shift = 10px) · `Ctrl Z` Undo · `Del` Delete | – |
| POPUP-33 | Shortcuts close | top-right `.pc-help-x` | `aria-label="Close"` | – |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| POPUP-01 | press **Sizes** (mouse / tap) | popup opens; search empty; mouse devices: search focused; touch: not focused | L1841-L1847, L1428 |
| POPUP-02 / REG-021 | look at the popup | two columns at every width (desktop `repeat(auto-fill,minmax(205px,1fr))` in a 560 px card; ≤ 720 `1fr 1fr`), search at the top, groups in order | css 237, 246 |
| POPUP-03 | type in the search | list filters on every keystroke (`passport` → 2, `1080` → 5, `zzz` → hint text) | L1827-L1840, L1863 |
| POPUP-04 | press a preset | crop takes its ratio, popup closes, chip shows `1080×1080`; reopening marks it (`is-on`) | L1849-L1861 |
| POPUP-05 | Enter in the search / preset bigger than the picture | Enter picks the first result; toast `This picture is smaller than 3840 × 2160, so it will be enlarged.` | L1857, L1866 |
| POPUP-06 | Esc / press outside / chip again | popup closes, crop mode stays (Esc stops propagation so crop is not cancelled) | L1865, L1868, L1428 |
| POPUP-07 / REG-003 | scroll the list (wheel / swipe) | `.pc-plist` scrolls (overflow auto); header (title + search) stays; card centred, bottom 84 px (≤ 720: 70 px), width `min(560px, 100% - 24px)`, max-height `min(460px, 100% - 180px)` | css 229-235, 245 |
| POPUP-10 | **Process N pictures** | Done popup over the editor (`.pc-res` absolute, backdrop `rgba(45,36,69,.28)`): title, summary, rows, buttons | L2092-L2106 |
| POPUP-11 / REG-024 | look at the Done popup | title 900 15 px; summary 800 14 px `#1F9E7E`; rows 64 px (52 px checkered thumb, name 13.5 px, size 12.5 px 700), list gap 6; buttons 42 px, gap 8, equal width (`flex:1`), labels render at **17 px** (computed — the site's `button` rule beats `.pc-pill`'s 14.5 px), primary filled with an icon | css 214-225 |
| POPUP-12 / REG-024 | wheel / swipe while the Done popup is open | **page must not scroll** (dong peng 12-16 "弹出弹窗后，我要锁住不能滚动屏幕"). Decided 12-31: keep the lock (D8 in `deviations.md`). pimg itself does **not** lock (wheel over `.pc-res` scrolls the home page) — the regression row overrides pimg here; the test is skipped in pimg sanity mode | REG-024 |
| POPUP-13 | **Download ZIP** / row download | ZIP file (pimg `pimg-batch-2.zip`, draft its own prefix), row → the picture's file name (`light-1200x800.png`). Local download only | L2116-L2125, L2140 |
| POPUP-14 | **Put on canvas** | popup closes; results are added to the canvas next to the originals | L2130-L2135 |
| POPUP-15 | × / backdrop press / Esc | Done popup closes | L2137-L2146, L1737 |
| POPUP-16 / REG-003 | 12 results, scroll the list | only `.pc-res-list` scrolls; title, summary and × stay pinned. pimg quirk: at 1440x900 the 12-row card grows past the bottom edge (action row cut off) — not required | css 216-218 |
| POPUP-20 | **Adjust each picture** | dialog `.pc-dlg` (fixed, z 2000, backdrop `rgba(30,22,45,.55)`), wide card `min(980px,100%)`, tiles in `repeat(auto-fill,minmax(200px,1fr))` | L2181-L2224, css 350-377 |
| POPUP-21 | drag inside a tile / move the slider / Keep the top | frame follows the drag (clamped to the picture), cursor `grab` (`grabbing` while pressed); slider 300 % → frame ⅓ size; Keep… resets manual drags and places all frames | L2198-L2222 |
| POPUP-22 | Done / × / backdrop / Esc | dialog closes (`Done` in rerun mode also runs the batch again) | L2477-L2486, L2216 |
| POPUP-30 | Help button | top-right of the top bar, tooltip `Shortcuts`; not shown ≤ 720 px | index.html L92 |
| POPUP-31 / REG-034 | open Shortcuts | exactly the 11 pimg rows, incl. `Space + drag` → `Pan the canvas` (dong peng 12-19 asked to add it back; 12-17 asked to drop rows that do nothing) | index.html L420-L431 |
| POPUP-32 / REG-034 | use the listed shortcuts | Space+drag pans the view, Ctrl+wheel zooms, Ctrl+A selects all, Shift+Arrow nudges 10 px, Del deletes, Ctrl+Z undoes | L1730-L1757 |
| POPUP-33 | × / backdrop / Esc / `?` / Help button again | Shortcuts popup closes; `?` and the Help button toggle. **No focus trap** in pimg (Tab leaves the card; Esc still closes because the handler is on the document) — the draft must not invent a different focus behaviour, but a trap is not required | L1393, L1432, L1737, L1757 |
| POPUP-34 | look at Shortcuts | see Key CSS | css 107-113, 49 |
| POPUP-40 | phone / landscape: presets popup | card inside the screen; list swipe scrolls the list, not the page. pimg quirk: at 844x390 its editor box is taller than the screen, so pimg's own popups run past the screen edge (presets above the top, Done card below the bottom); the scope (and dong peng's "弹窗也不能再画布外显示") requires them inside — the pimg sanity run skips these two rows at 844x390, and POPUP-07 checks the % sizes only at 1440x900 / 390x844 | css 245-246, 397-399 |
| POPUP-41 / REG-024 | phone / landscape: Done popup | card inside the screen (padding 16), × reachable and tappable, page locked (REG-024) | css 214-216 |
| POPUP-42 | phone / landscape: Adjust each picture | card inside the screen (16 px padding), max-height `100vh - 32px`, the card scrolls (overflow auto), page does not move, × reachable | css 350-351 |

## Key CSS

From the source CSS and computed styles (`out/popup-css.json`, written by the capture script).

| Element | Values |
|---|---|
| Presets box `.pc-presets` | absolute, z 8, centred, bottom 84 (≤ 720: 70), width `min(560px, 100% - 24px)`, max-height `min(460px, 100% - 180px)`, padding 12, radius 22, `rgba(255,255,255,.98)`, 1.5 px `#EDE5F3` border, shadow `0 30px 60px -20px rgba(45,36,69,.45)`, flex column |
| Presets header | flex, gap 10, margin-bottom 8; title 15 px (900 from `b`); search height 36, padding 0 12, 1.5 px `#EDE5F3`, radius 12, 700 13.5 px Nunito, focus border pink (D1 → blue) |
| Group heading `.pc-pg` | margin 8px 2px 4px, 900 12 px, `#6B6283`, uppercase, letter-spacing .04em |
| Grid / item | grid gap 6; item flex, gap 9, padding 7px 9px, 1.5 px `#EDE5F3`, radius 12, white; hover `#F5B3C6`/`#FFF6F8`; on: pink border + `#FFE3EA` (D1 → blue); icon 2 px `#2D2445` border, radius 4, `#FFE3EA` fill; name 12.5 px/1.2 ellipsis; size 11.5 px 700 `#6B6283` |
| Done backdrop `.pc-res` | absolute inset 0 inside the editor, z 7, grid centre, `rgba(45,36,69,.28)`, padding 16 |
| Done card | width `min(560px,100%)`, max-height `calc(100% - 20px)`, flex column, padding 18px 18px 16px, radius 24, white, shadow `0 30px 60px -20px rgba(45,36,69,.5)` |
| Done text | title `.pc-h` 900 15 px, margin 0 0 10; summary 800 14 px `#1F9E7E`, margin -4px 0 10px; list `overflow:auto`, gap 6 |
| Done row | flex, gap 10, padding 6, radius 14, `#FBF7FD`; thumb 52 × 52 contain, radius 10, checkered; name 13.5 px ellipsis; size 12.5 px 700 `#6B6283`; download button 42 × 42 |
| Done buttons | `.pc-res-acts` flex wrap, gap 8, margin-top 12; pills `flex:1`, height 42, radius 14, padding 0 16, label 17 px (computed); primary `linear-gradient(180deg,#DF3570,#D42A63)` white (D1 → blue); others `#F3ECF8` |
| Close (Done / Shortcuts) `.pc-help-x` | absolute right 10 top 10, `.pc-b` 42 × 42, radius 14, 22 px X icon |
| Dialog `.pc-dlg` | fixed inset 0, z 2000, flex centre, padding 16, `rgba(30,22,45,.55)` |
| Dialog card `.pc-dlg-in` | width `min(760px,100%)` (`--wide`: `min(980px,100%)`), max-height `calc(100vh - 32px)`, overflow auto, radius 22, padding 16px 18px, 400 15px/1.5 Nunito `#2D2445`; header title 900 18 px; × 36 × 36 radius 12 1.5 px `#EFE6F4`, 22 px |
| Dialog text / tools | `.pc-dlg-p` 14.5 px `#625A78` margin 6px 0 10px; tool buttons height 36, padding 0 12, radius 12, 1.5 px `#EFE6F4`, 800 |
| Adjust tiles | `.pc-frs` grid `repeat(auto-fill,minmax(200px,1fr))` gap 12; `.pc-fr` padding 8 radius 14 `#F3EEF7`; stage cursor `grab`; frame 2 px white + 1 px `#D92D66` ring + `rgba(30,22,45,.55)` outside (D1 → blue ring); range accent `#D92D66` (D1) |
| Shortcuts backdrop `.pc-help` | absolute inset 0, z 6, grid centre, `rgba(45,36,69,.25)`, padding 20 |
| Shortcuts card | width `min(420px,100%)`, padding 20px 22px, radius 24, white, shadow `0 30px 60px -20px rgba(45,36,69,.45)`; title 900 15 px |
| Shortcuts list | `dl` grid `auto 1fr`, gap 8px 14px, 14 px; `dt` 700 13 px `#6B6283` nowrap; `kbd` min-width 22, padding 1px 6px, radius 7, white, 1.5 px `#EDE5F3` border with 3 px bottom, 800 12px/1.5 Nunito |

## Draft gaps seen while writing

Measured on production v34 (`https://switchbg.com/combine-images`, engine `canvas-engine-8f19b2bf66`) with the same flows:

- **Presets header** (POPUP-01): title `Crop to a size` sits on its own line above the search (centres 36 px apart); pimg puts title and search in one row.
- **Presets search** (POPUP-03): `passport` finds only `Passport photo 2 × 2 in (US)`; pimg also finds `ID photo 35 × 45 mm` (its `q` keywords include "passport").
- **Chosen preset** (POPUP-04): the crop-toolbar chip keeps the text `▾ Size presets`; pimg relabels it `1080×1080` and marks the chosen item (`is-on`) when reopened.
- **Enter** in the search does not pick the first match (POPUP-05); **press outside** the popup does not close it (POPUP-06).
- **Presets scrolling** (POPUP-07 / REG-003): at 1440x900 the size list (`#cv-presets-grid`) does not scroll by itself; at 390x844 the card is 359 px wide (pimg `min(560px, 100% - 24px)` = 366) and sits near the top (y ≈ 121) instead of 70 px above the dock; at 844x390 it is 62 px off centre and runs above the screen top (y ≈ -68).
- **Done popup** (POPUP-10/11, REG-024): card has no `role="dialog"`; title `Done!` 18 px (pimg 15 px); summary 13.6 px on a tinted, padded box (pimg plain 14 px); rows 56 px with a 42 px thumbnail (pimg 64 / 52); size line `1080×720 · 5KB → 18KB` without spaces (pimg `1080 × 720 · 5 KB → 18 KB`); button labels 13.5 px / 800 (pimg renders 17 px, 16.5 px ≤ 720); the × is 42 px at 390 px (pimg 38). It does lock page scroll (REG-024) and is `position:fixed` (z 70000), which pimg does not do.
- **Done popup closing**: Esc does not close it (POPUP-15); Put on canvas toasts `Processed pictures added to the canvas.` (pimg `2 images added`, POPUP-14).
- **Long Done list** (POPUP-16 / REG-003): with 12 results the whole card scrolls, so `Done!` and × scroll away (260 px at 1440x900, 470 px on phones); pimg scrolls only the list.
- **Download ZIP**: the draft fetches `fflate` from cdn.jsdelivr.net on the first click; on a slow link the ZIP arrives after > 10 s (pimg has it loaded before).
- **Adjust each picture** (POPUP-22): Esc does not close it (×, backdrop and Done do).
- **Shortcuts** (POPUP-34): list text, order, keycaps and card match pimg; `dl` font-size 16 px instead of 14 px (rows themselves are 13/14 px).
- Same as pimg: Shortcuts list (11 rows incl. Space + drag), the shortcuts work (POPUP-32), Help button hidden ≤ 720 px, Adjust dialog texts/tiles/slider, Done popup buttons and per-row download.
