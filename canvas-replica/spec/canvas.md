# Canvas basics (add, zoom, pan, select, snap, marquee, keyboard, trash, canvas menu, autosave)

Tests: `tests/canvas.spec.mjs` (helpers `tests/helpers/canvas.mjs`). Screenshots: `scripts/capture-canvas.mjs`.
`CANVAS_SUT=pimg` runs the test file against pimg to check the assertions.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| `https://pimg.app/tc8i/23fb652dc553.css` | `1b4285bec137a4a477a42d898aea506c33cd57aebd1a1d62e23da108713f771a` |

Line ranges (engine):

| Lines | What |
|---|---|
| L73 | colours `PINK #FF5C8A`, `INK #2D2445`, `MINT #2BB894` |
| L79-L80 | `trash` (deleted pictures, 30 days), `sel` |
| L83 | `mode`: **hand** on a fine pointer (mouse), **select** on touch; `?demo=1`/`?test=1` force select |
| L89-L91 | `spaceDown`, `multiMode`, `lockRatio = true` (lock on by default) |
| L160-L240 | `store`: IndexedDB db `pimg` v1, stores `blobs` (one per picture file) + `state` (key `canvas`: view, merge settings, items, boards, trash); `later()` saves **700 ms** after the last change; `load()` restores on start, drops trash older than 30 days, toast `Your image is back…` / `{n} images are back. They were kept in this browser.` |
| L157 | `redraw()` = mark dirty + `store.later()` (every visible change schedules a save) |
| L252-L261 | `push/undo/redo` (60 steps) |
| L273-L283 | `safeArea` (≥ 720: left 84, top 92, right 16 / 300 with panel, bottom 130; < 720: 12/128/16/120) |
| L284-L301 | `fit` (92 % of the safe area, max 100 %), `zoomAt` (range **0.02 … 16**), `setZoomLabel` (`Math.round(z*100)+'%'`) |
| L304-L328 | `addSources`: new pictures placed in a row 80 px right of everything (40 px apart), become the selection; several at once get the `row` layout once; own photos switch hand → select; toast `Image added` / `{n} images added` |
| L329-L348 | `addFiles` (file input, paste, drop share it; non-images → `No image found. Try PNG, JPG, WebP, GIF, AVIF or SVG.`) |
| L349-L357 | `addSamples` (4 SVG samples; toast `4 sample pictures added. Try Side by side, Stack or Grid!`, touch `Sample pictures added. Tap Add to use your own photos.`) |
| L358-L371 | `pasteFromButton` (Clipboard API; fallback toast `Press Ctrl+V (⌘+V on Mac) to paste an image.`) |
| L481-L500 | `duplicate` (+30/+30, copy selected), `toTrash`, `removeSel` (toast `Moved to the trash. Undo with Ctrl+Z`) |
| L606-L611 | `setMulti` (toast `Multi-select is on: tap pictures to pick several, drag on empty space to pick an area.`) |
| L785-L790 | `copyImage` (toast `Copied {w} × {h} PNG. Paste it anywhere!`) |
| L807-L822 | `draw`: dot grid (step 28 × zoom, doubled/halved to stay 14…56 px, 2 × 2 px dots `rgba(122,94,160,.22)`) |
| L868-L882 | selection: 2 px accent stroke per selected picture; single selection: handles + `W × H` pill; several: dashed bbox + `Merged: W × H px` |
| L907-L911 | marquee: fill `rgba(255,92,138,.08)`, 1 px dashed (4/4) accent stroke |
| L913-L933 | `dot` (corner handle r 6.5 px white, 2.5 px accent), `pill` (26 × 10 px side handle), `label` pill |
| L934-L940 | `sideHandles` (short side ≥ 70 px on screen), `handles` |
| L944-L951 | `hitItem`, `hitHandle` (10 px mouse / 18 px coarse, divided by zoom → constant on screen), `CURS` |
| L953-L970 | `snapMove` (7 px on screen, edges + centres of other pictures and boards; no canvas-centre target) |
| L972-L1010 | `snapResize` (8 px, 16 px once snapped; edges/centres + same width/height markers) |
| L1012-L1123 | `pointerdown`: pinch (2 pointers), touch on an empty canvas with no items scrolls the page, long-press 550 ms → menu, middle button / hand / Space → pan, handles → resize, picture → select/move (Shift/Ctrl/⌘/multi toggles), board, empty: touch pans (deselect on tap), mouse starts a marquee |
| L1124-L1200 | `pointermove`: pinch zoom, marquee selects every picture it touches, pan, move (3 px dead zone, Alt = no snap), resize (corner keeps ratio unless Shift; Alt = no snap) |
| L1220-L1266 | `endPointer` (hand-mode click on a picture selects it and switches to select mode) |
| L1267-L1271 | `contextmenu` → `openMenu` |
| L1272-L1284 | `hoverCursor` |
| L1285-L1296 | `wheel`: Ctrl/⌘ + wheel (and trackpad pinch) zooms at the pointer, factor `exp(-deltaY·0.0022)`; Shift + wheel pans sideways; plain wheel scrolls the page |
| L1340-L1356 | `sync`: `data-mode`, `.is-on` on mode buttons, `.pc-lock.is-on` |
| L1377-L1420 | `act`: mode-select, mode-hand, paste, samples, select-all (toast `Now pick Side by side, Stack or Grid`), trash, undo, redo, zoom-in (×1.25 at the canvas centre), zoom-out (×0.8), zoom-100, fit, lock, multi |
| L1591-L1606 | canvas context menu |
| L1724-L1758 | keyboard |
| L1761-L1784 | paste / drag-and-drop of files |
| L2338-L2398 | trash panel (`syncTrash`, `renderTrash`, `restoreFromTrash`, `toggleTrash`, empty trash with confirm) |
| index.html L68-L93 | left rail `.pc-rail` and top bar `.pc-top` |
| index.html L406-L413 | trash panel |

## States

Captured from pimg by `scripts/capture-canvas.mjs` at DPR 1 (`light-1200x800.png` left, `dark-800x1200.png` right, added
one after the other unless noted). 1440x900 uses the mouse, the two others touch.

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| canvas-empty | no pictures: dot grid, "Drop images here" card | `img/canvas-empty-1440x900.png` | `img/canvas-empty-390x844.png` | `img/canvas-empty-844x390.png` |
| canvas-added | both pictures added in one go: in a row, both selected (row layout, `Merged:` label) | `img/canvas-added-1440x900.png` | `img/canvas-added-390x844.png` | `img/canvas-added-844x390.png` |
| canvas-selected | dark picture selected: accent frame, 4 dots + 4 pills, `800 × 1200` pill | `img/canvas-selected-1440x900.png` | `img/canvas-selected-390x844.png` | `img/canvas-selected-844x390.png` |
| canvas-zoomed-in | two zoom steps in (buttons / pinch); handles keep their size | `img/canvas-zoomed-in-1440x900.png` | `img/canvas-zoomed-in-390x844.png` | `img/canvas-zoomed-in-844x390.png` |
| canvas-zoomed-out | four steps out; dots still visible (grid step re-doubles) | `img/canvas-zoomed-out-1440x900.png` | `img/canvas-zoomed-out-390x844.png` | `img/canvas-zoomed-out-844x390.png` |
| canvas-panning | mid-pan (mouse: hand tool; touch: one finger on empty canvas) | `img/canvas-panning-1440x900.png` | `img/canvas-panning-390x844.png` | `img/canvas-panning-844x390.png` |
| canvas-snap-move | dark picture dragged next to the light one: mint guide on the shared top edge | `img/canvas-snap-move-1440x900.png` | `img/canvas-snap-move-390x844.png` | `img/canvas-snap-move-844x390.png` |
| canvas-snap-resize | dark corner dragged to the light picture's height: `Same height 800` mint marks / guide | `img/canvas-snap-resize-1440x900.png` | `img/canvas-snap-resize-390x844.png` | `img/canvas-snap-resize-844x390.png` |
| canvas-marquee | mid-marquee from below the light picture (touch: multi-select on first) | `img/canvas-marquee-1440x900.png` | `img/canvas-marquee-390x844.png` | `img/canvas-marquee-844x390.png` |
| canvas-multi | multi-select toggle on, both pictures picked | `img/canvas-multi-1440x900.png` | `img/canvas-multi-390x844.png` | `img/canvas-multi-844x390.png` |
| canvas-menu | right-click / long-press on the empty canvas | `img/canvas-menu-1440x900.png` | `img/canvas-menu-390x844.png` | `img/canvas-menu-844x390.png` |
| canvas-trash | trash panel open with one deleted picture | `img/canvas-trash-1440x900.png` | `img/canvas-trash-390x844.png` | `img/canvas-trash-844x390.png` |

Deviation D1 applies: where pimg draws pink (selection frame `#FF5C8A`, handle strokes, marquee, multi toggle `is-on`,
lock `is-on` `#E23C6E` on `#FFE3EA`, trash badge, canvas tint `#FFF9F4` + pink/mint radial gradients, purple-grey dots)
the draft uses its brand blue / a blue-tinted background. Snap guides stay mint `#2BB894` (content colour, not brand).

## Controls

Tooltip = pimg `title` (pimg moves it to `data-tip` on load and shows it in `.pc-tip`). "≤ 720" = pimg phone layout
(`@media (max-width:720px)`, 390x844); 844x390 uses the wide layout.

| ID | Name | Where / order | Tooltip / text (exact) | Hidden at |
|---|---|---|---|---|
| CANVAS-40a | Select and move | rail 1st, `data-act="mode-select"`, `is-on` in select mode | `Select and move (V)` | ≤ 720 (`.pc-hide-s`) |
| CANVAS-40b | Pan the canvas | rail 2nd, `data-act="mode-hand"` | `Pan the canvas (H, or hold Space)` | ≤ 720 |
| CANVAS-40c | separator | rail 3rd | – | ≤ 720 (first separator) |
| CANVAS-40d | Add images | rail 4th, pink label with file input (`accept="image/*" multiple`) | `Add images` | – |
| CANVAS-40e | Paste image | rail 5th | `Paste image from clipboard (Ctrl+V)` | – |
| CANVAS-40f | Add sample pictures | rail 6th | `Add sample pictures` | – |
| CANVAS-40g | (AI, New board, Add text) | rail 7th-9th | see board / text / ai specs | – |
| CANVAS-40h | Select all images | rail, after a separator | `Select all images (Ctrl+A)` | rail hides ≤ 720 while something is selected |
| CANVAS-40i | Trash | rail last, badge `.pc-badge` with the count (hidden at 0) | `Trash: restore deleted images` | as above |
| CANVAS-41a | Undo / Redo | top bar 1st/2nd, disabled when nothing to undo/redo | `Undo (Ctrl+Z)`, `Redo (Ctrl+Shift+Z)` | – |
| CANVAS-41b | Zoom out | top bar, after a separator | `Zoom out` | ≤ 720 |
| CANVAS-41c | Zoom % | `.pc-zoom` button, text `NN%` | `Zoom to 100%` | – |
| CANVAS-41d | Zoom in | | `Zoom in` | ≤ 720 |
| CANVAS-41e | Fit all images | | `Fit all images (Shift+1)` | – |
| CANVAS-41f | Select several | `.pc-multi`, `is-on` when active (pink bg, white icon; D1 → blue) | `Select several: tap pictures one by one` | – |
| CANVAS-41g | Shortcuts | last | `Shortcuts` (aria `Keyboard shortcuts`) | ≤ 720 |
| CANVAS-42 | Keep proportions | size panel (`.pc-lock`, 34 × 34), `is-on` by default | `Keep proportions` | ≤ 720 until Settings |
| CANVAS-43 | Trash panel | `.pc-trash`: `Trash` + count `1 picture`/`{n} pictures`, close ×, `Deleted pictures wait here for 30 days, only in this browser.`, thumbnails with `{d} days left` + `Restore`, footer `Restore all`, `Empty trash` (2nd click `Click again to delete forever`) | – | – |
| CANVAS-44 | Canvas menu | right-click / long-press on empty canvas: head `Canvas · {n} images` (`Canvas · 1 image`, `Canvas` when empty); `Paste image` [Ctrl+V], `Add images…`, `Add sample pictures`, `New board`, `New carousel board (3 slides)`, `Add text`, —, `Select all` [Ctrl+A], `Fit all images` [⇧1], `Zoom to 100%`, —, `Remove all images` (danger). Select all / Fit / Remove disabled with no pictures | – | – |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| CANVAS-01 | add pictures via the file input | `Image added` / `{n} images added`; placed right of everything (80 px gap, 40 px between), become the selection, view fits all (≤ 100 %). Several at once: row layout once; pressing the empty canvas leaves **independent pictures** (REG-036: dragging one moves only it, pressing one selects only it) | L304-L348 |
| CANVAS-02 | Ctrl+V / ⌘V with an image on the clipboard (not while typing) | added like CANVAS-01 | L1761-L1772 |
| CANVAS-03 | drop image files on the canvas | `.is-drop` highlight while dragging over, added like CANVAS-01 | L1773-L1784 |
| CANVAS-04 | Add sample pictures | 4 sample pictures in a row, selected, toast (desktop/touch texts above); your own photos later replace them | L349-L357, L307 |
| CANVAS-05 | zoom buttons / `+` `-` keys | ×1.25 / ×0.8 around the canvas centre; label `Math.round(z·100)%` | L1394-L1395, L1752-L1753 |
| CANVAS-06 | press the zoom % | zoom to 100 % around the canvas centre | L1396 |
| CANVAS-07 | Ctrl/⌘ + wheel, trackpad pinch | zoom at the pointer (the point under the pointer stays); plain wheel scrolls the page (canvas zoom unchanged); Shift + wheel pans horizontally | L1285-L1296 |
| CANVAS-08 | two-finger pinch (touch) | zoom + pan around the fingers' midpoint (REG-035) | L1018-L1025, L1129-L1137 |
| CANVAS-09 | zoom limits | 2 % … 1600 % (buttons, keys, wheel, pinch); Fit never goes above 100 % | L289, L296 |
| CANVAS-10 | zoom with a picture selected | frame (2 px), dots (r 6.5), pills (26 × 10), size pill and hit tolerance are divided by the zoom → **constant on screen** (REG-049) | L828, L913-L951 |
| CANVAS-11 | hand tool (button / H) then drag | pans anywhere, also over pictures; cursor `grab` (inline from `hoverCursor`); a click (≤ 6 px move) on a picture selects it and switches to select mode; on empty canvas it clears the selection | L1047, L1225 |
| CANVAS-12 | hold Space + drag (desktop) | pans; cursor `grab` while Space is held (set inline, so it stays `grab` during the drag even though `.is-panning` would say `grabbing`); Space released → previous cursor | L1730, L1759 |
| CANVAS-13 | middle mouse drag | pans in any mode | L1047 |
| CANVAS-14 | touch: one finger on empty canvas | pans the view; a tap there clears the selection. With no pictures and no boards the finger scrolls the page (`touch-action: pan-y`) (REG-035) | L1045, L1116, L1225 |
| CANVAS-15 | canvas background | light warm-white `#FFF9F4` with two soft radial tints, dot grid of 2 × 2 px dots `rgba(122,94,160,.22)` every 28 world px, re-doubled/halved so the spacing stays 14…56 screen px → **dots visible at every zoom**; no checker (the checker is only behind a merged selection). **D1: blue-family tint and blue-grey dots in the draft** (REG-046, REG-071) | L813-L820, css `.pc` |
| CANVAS-16 | select any picture | identical look for every picture: 2 px accent frame, white dots/pills with 2.5 px accent stroke, ink `W × H` pill 16 px below (REG-023); accent = brand blue (D1, REG-071) | L868-L876 |
| CANVAS-17 | drag a corner handle | ratio kept (lock behaviour is the default; Shift frees it); side handles change one side and the other follows the ratio (Shift: only that side); min 4 px; opposite corner fixed. The panel lock (`Keep proportions`, on by default) governs typed W/H (REG-011) | L1186-L1199, L1479 |
| CANVAS-18 | mouse hover | handles: `nwse-resize` (nw/se), `nesw-resize` (ne/sw), `ns-resize` (n/s), `ew-resize` (e/w); picture `move`; empty canvas default; hand mode / Space: `grab` (CSS keyword, the system hand: REG-037) | L1272-L1284, css `.pc[data-mode=hand] .pc-cv` |
| CANVAS-19 | drag a picture near another | snaps (7 px on screen) its left/centre/right and top/middle/bottom to the other pictures' and boards'; mint 1.5 px guide extending 30 px past both; consistent on every drag (REG-039); Alt disables | L953-L970, L1150-L1157, L895-L899 |
| CANVAS-20 | resize near another picture | dragged edges snap to others' edges/centres (8 px, holds until 16 px), or the size to an equal width/height: mint guide or `Same height {n}` / `Same width {n}` marks + mint pill (REG-067) | L972-L1010, L881-L894 |
| CANVAS-21 | drag a lone picture | nothing to snap to: no guides (pimg has no canvas-centre target) | L956 |
| CANVAS-22 | mouse drag on empty canvas (select mode); touch only with multi-select on | marquee rectangle visible while dragging (accent fill 8 %, 1 px dashed accent stroke); every picture it touches is selected live; Shift keeps the earlier selection (REG-040) | L1117-L1119, L1140-L1145, L907-L911 |
| CANVAS-23 | Select several toggle | `is-on` state (pink bg → blue, D1), dashed outline on the canvas, toast; presses add/remove pictures without dropping earlier ones; a drag on empty space draws a marquee also on touch; Esc turns it off (REG-032) | L606-L611, L1076-L1081, css `.pc-multi.is-on`, `.pc.is-multi .pc-cv` |
| CANVAS-24 | Select all (rail) / Ctrl+A / menu | every picture selected; toast `Now pick Side by side, Stack or Grid` (button/menu only, ≥ 2 pictures) (REG-053) | L1384, L1733 |
| CANVAS-25 | arrows / Shift+arrows (selection) | nudge 1 / 10 world px; one undo step per key press | L1742-L1748 |
| CANVAS-26 | Delete / Backspace; Ctrl+Z; Ctrl+Shift+Z / Ctrl+Y | to the trash (toast); undo; redo | L1731-L1732, L1741, L494-L500 |
| CANVAS-27 | Ctrl+D / ⌘D | duplicates the selection +30/+30 world px, the copies are selected | L1735, L481-L487 |
| CANVAS-28 | Ctrl+C then Ctrl+V | PNG of the selection on the clipboard (toast `Copied W × H PNG. Paste it anywhere!`), paste adds it back | L1734, L785-L800 |
| CANVAS-29 | Esc | multi-select off → presets → resize dialog → crop → help → else clears the selection | L1737 |
| CANVAS-30 | Trash | deleted pictures kept 30 days in this browser; badge with the count (bump animation); panel lists thumbnails with `{d} days left` + `Restore`; restore selects them and fits (`Restored 1 picture` / `Restored {n} pictures`); Empty trash needs a 2nd click within 4 s | L2338-L2398 |
| CANVAS-31 | right-click / long-press (550 ms) on empty canvas | canvas menu (Controls CANVAS-44) at the pointer | L1267-L1271, L1591-L1606 |
| CANVAS-32 | any edit, then reload | saved to IndexedDB `pimg` (`state/canvas` + `blobs`) 700 ms after the last change; reload restores pictures, positions, selection, view and trash, toast `{n} images are back. They were kept in this browser.` (REG-061) | L160-L240 |
| CANVAS-33 | drag 9 selected pictures for 2 s | no long task > 200 ms (heavier REG-097; headless pimg logs 70-110 ms tasks at DPR 2) | – |

## Key CSS

From `t-combine-images.d337251b24f9.css` and computed styles (`out/canvas-css.json` from the capture script).

| Element | Values |
|---|---|
| `.pc` (canvas host) | `--bgc #FFF9F4`; background `radial-gradient(1200px 600px at 15% 0%, #FFEFF3 0, transparent 60%), radial-gradient(900px 600px at 100% 100%, #E8FBF4 0, transparent 55%), #FFF9F4` (D1: blue family); `touch-action:none` (`pan-y` when empty) |
| Dot grid | canvas-drawn 2 × 2 px squares `rgba(122,94,160,.22)`, spacing 28 world px kept within 14…56 screen px |
| Cursor | `.pc[data-mode=hand] .pc-cv{cursor:grab}`, `.pc.is-panning .pc-cv{cursor:grabbing}`, `.pc.is-pulling .pc-cv{cursor:copy}`; handles/picture set inline by `hoverCursor` |
| Selection | stroke 2 px `#FF5C8A`; dot r 6.5 white + 2.5 px stroke; pill 26 × 10 r 5; size pill ink `#2D2445`, white `700 12px Nunito`, height 22, 16 px below |
| Marquee | fill `rgba(255,92,138,.08)`, stroke 1 px `#FF5C8A` dashed 4/4 |
| Snap guides | `#2BB894` 1.5 px; size marks 2 px + pill `800 12px` white on mint, height 22 |
| Rail / top bar (`.pc-rail`, `.pc-top`) | `rgba(255,255,255,.92)` + blur 12, 1.5 px `#EDE5F3` border, radius 20, padding 6 (rail 3), gap 4; rail left 16 centred vertically; top bar right 16 top 16. ≤ 720: rail bottom 12 centred (row), top bar left 12 top 72, padding 4 |
| Button `.pc-b` | min 42 × 42 (≤ 720: 38 × 38), radius 14, `is-on`: ink bg, white icon |
| Zoom % `.pc-zoom` | min-width 48, height 32, radius 11, `#F6F0FA`, 800 12.5px tabular numbers |
| Multi toggle on | `.pc-multi.is-on{background:#FF5C8A;color:#fff}`; canvas outline `3px dashed rgba(255,92,138,.55)` inset (D1 → blue) |
| Lock `.pc-lock` | 34 × 34 radius 10 `#F6F0FA`; `is-on` `#FFE3EA` / `#E23C6E` (D1 → blue) |
| Trash badge | 18 px pill, `#FF5C8A`, white `900 11px` |
| Trash panel | left 84, centred, `min(340px, 100% - 100px)` wide, radius 22, padding 14; ≤ 720: left/right 10, bottom 140 |
| Canvas menu | see `spec/menu.md` (`.pc-menu`, head `800 12px` `#6B6283`, dashed divider) |

## Draft gaps seen while writing

Measured on production v34 (`https://switchbg.com/combine-images`).

| # | Item | Seen on the draft |
|---|---|---|
| 1 | CANVAS-01 | a newly added picture is **not selected** (no frame); adding pictures puts them in a document frame (`2048 × 1232 px` dashed outline + size pill) instead of plain pictures |
| 2 | CANVAS-01 / CANVAS-16 / landscape | the fitted view does not keep clear of the floating bars: at 1440 the selected right-hand picture ends under the 272 px settings panel, at 844x390 pictures sit under the top zoom bar (pimg fits inside `safeArea`, L273-L283). Several frame/handle tests fail on this first |
| 3 | CANVAS-04 | **Add sample pictures** adds 2 pictures with toast `2 images added` (pimg: 4 samples, `4 sample pictures added. Try Side by side, Stack or Grid!` / touch `Sample pictures added. Tap Add to use your own photos.`) |
| 4 | CANVAS-07 | Ctrl+wheel step is smaller (deltaY −200: 52 % → 59 %; pimg ×1.55) |
| 5 | CANVAS-09 | minimum zoom 5 % (pimg 2 %) |
| 6 | CANVAS-11 | in hand mode a click on a picture does not select it |
| 7 | CANVAS-12 | holding Space shows the default arrow, not `grab` |
| 8 | CANVAS-17 / REG-011 | the size-panel lock has no `Keep proportions` label/tooltip (a lock icon is there) |
| 9 | CANVAS-24 | Select all shows no `Now pick Side by side, Stack or Grid` toast |
| 10 | CANVAS-25 | one arrow press nudges 2 px at 100 % (pimg 1 px) |
| 11 | CANVAS-27 | Ctrl+D shows no copy offset 30 px down-right |
| 12 | CANVAS-28 | Ctrl+C shows no `Copied 800 × 1200 PNG. Paste it anywhere!` toast |
| 13 | CANVAS-31 | canvas menu head is `Canvas` without the picture count |
| 14 | CANVAS-33 | dragging 9 selected pictures does not move them with the pointer; one 519 ms long task seen in an earlier run |
| 15 | CANVAS-40 | paste tooltip `Paste image from clipboard ⌘V` (pimg `… (Ctrl+V)` off Mac); draft help/zoom ± stay visible ≤ 720 is not checked once the tooltip diff fails (soft) |
| 16 | Trash | the trash panel (`.cv-trashpanel`) is part of the page below the tool rather than a floating panel next to the rail |
