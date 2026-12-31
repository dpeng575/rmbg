# Regression list

Every item dong peng raised in the parent issue (DONG-62), split into one line each. Duplicates are merged into
the first occurrence: **×N** means it was raised N times, and every source is listed. This is the floor that
every future round must pass, and each line maps to at least one Playwright case (`grep -r "REG-012" tests/`).

- **Source**: thread root ID (first 8 chars) · date of the comment. Thread roots are on DONG-62.
- **Region**: `board` `text` `crop` `menu` (mobile long-press menu + mobile dock visibility) `dock` (bottom toolbar)
  `panel` (right panel scroll/layout) `merge` `batch` `ai` `popup` `canvas` (zoom, pan, snap, marquee, select, autosave) `export`.
- **Batch**: `1` = covered in the first delivery (board / text / crop / menu), `2` = later.
- Items that are pure scope decisions ("delete this page", pricing) are listed at the bottom, not tested.

| ID | Region | Steps | Expected | ×N | Source | Batch |
|---|---|---|---|---|---|---|
| REG-001 | panel | Open right panel, scroll its content | Header tabs stay pinned at top; nothing scrolls visibly behind/above the tabs; header area has opaque background and top padding | ×7 | 01a2748f · 12-14; 01a28dbf · 12-19; 01a28dbf · 12-19 (2nd); 01a28dbf · 12-20; 01a28dbf · 12-20 (2nd); 01a2b10c · 12-26; 01a2b681 · 12-27 | 2 |
| REG-002 | panel | Look at section blocks in right panel | No boxed borders around sections; sections separated by a divider line only | ×2 | 01a2748f · 12-14; 01a27f70 · 12-17 ("分割线有问题") | 2 |
| REG-003 | popup | Open a popup with long content, scroll | Title and close button stay pinned at top | ×1 | 01a2748f · 12-14 | 2 |
| REG-004 | ai | Open AI panel | "1 free generation per day" hint **as pimg**: right of the run button, 12.5 px / 700, grey `#6B6283`, no background (dong peng 12-31: 按pimg的做法) | ×2 | 01a2748f · 12-14; 01a27f70 · 12-19 | 2 |
| REG-005 | panel | Right panel tabs | Only the tabs pimg has (Merge / Batch; text editor has no tabs); no invented Layout panel or extra top hint/button | ×3 | 01a2748f · 12-14; 01a2748f · 12-15; 01a28dbf · 12-19 | 2 |
| REG-006 | panel | Right panel at 390×844 | Panel width matches pimg; content has inner padding; does not cover most of the canvas | ×1 | 01a2748f · 12-15 | 2 |
| REG-007 | ai | AI panel, model buttons | Model choices on one row; panel height fits content; bottom button visible on laptop and phone; max height = canvas height on phones | ×2 | 01a2748f · 12-15; 01a27a99 · 12-15 | 2 |
| REG-008 | menu | Phone 390×844, nothing selected | Only the toolbars pimg shows on phones (no Edit / Export panels by default) | ×3 | 01a27a99 · 12-15; 01a29eb5 · 12-22; 01a29eb5 · 12-22 (2nd) | 1 |
| REG-009 | menu | Phone, select an image | Edit toolbar/panel appears only after tapping the dock button that opens it, as on pimg | ×1 | 01a29eb5 · 12-22 | 1 |
| REG-010 | crop | Crop an image with a light colour | Crop guide lines visible on light and dark images (contrast-adaptive or dual stroke) | ×1 | 01a27a99 · 12-15 | 1 |
| REG-011 | canvas | Select image, drag a corner handle with lock on (default) | Aspect ratio kept while resizing; lock is on by default | ×3 | 01a27a99 · 12-15; 01a27f70 · 12-16; 01a27f70 · 12-17 | 2 |
| REG-012 | dock | Top-right toolbar | Help (?) icon at far right opens a keyboard-shortcuts popup like pimg | ×1 | 01a27a99 · 12-15 | 2 |
| REG-013 | canvas | Split an image 3×3 | Pieces are separated by a visible gap; default gap large enough that selection frames do not fill it; count shows 9, not 10 | ×3 | 01a27a99 · 12-15; 01a27a99 · 12-15 (count); 01a28dbf · 12-19 | 2 |
| REG-014 | panel | Scroll panel to bottom | Bottom action button is sticky at the very bottom and does not cover panel content; looks like pimg's | ×4 | 01a27a99 · 12-15; 01a27f70 · 12-16; 01a27f70 · 12-17; 01a27f70 · 12-17 (2nd) | 2 |
| REG-015 | export | Upload JPG, export as PNG | Downloaded file is PNG | ×1 | 01a27a99 · 12-15 | 2 |
| REG-016 | export | Export PDF | Button returns to idle after export; UI stays usable | ×1 | 01a27a99 · 12-15 | 2 |
| REG-017 | merge | Select 9 images, set Border | Border is one outer border around the merged image, not per image; large slider value → clearly large border | ×5 | 01a27a99 · 12-15; 01a27f70 · 12-17; 01a28dbf · 12-19; 01a28dbf · 12-19 (2nd); 01a28dbf · 12-20 | 2 |
| REG-018 | merge | Select 9 images, set Rounded corners | Applies to the selected merged image only, not all images on canvas | ×2 | 01a27a99 · 12-15; 01a28dbf · 12-20 | 2 |
| REG-019 | batch | Batch → Crop step | Batch crop step exists; "Process" opens a confirm popup (not a list at the bottom) | ×1 | 01a27a99 · 12-15 | 2 |
| REG-020 | dock | Toolbar icons and labels | Icon and font size match pimg (not smaller); spacing between items as pimg | ×5 | 01a27a99 · 12-15; 01a27f70 · 12-16; 01a27f70 · 12-16 (2nd); 01a27f70 · 12-17; 01a27f70 · 12-17 (2nd) | 2 |
| REG-021 | popup | Size-presets popup | Two-column layout with search at the top, like pimg | ×1 | 01a27f70 · 12-16 | 2 |
| REG-022 | crop | Crop mode, hover a crop handle | Cursor becomes a resize cursor (nwse/nesw/ns/ew), not move | ×2 | 01a27f70 · 12-16; 01a27f70 · 12-19 | 1 |
| REG-023 | canvas | Select different images | Selection frame style identical for every image (white handles) | ×1 | 01a27f70 · 12-16 | 2 |
| REG-024 | popup | Open export/download popup | Readable font size, enough spacing, proper download button; **page scroll locked while open** (dong peng 12-31: 按我的要求做, D8 in `spec/deviations.md`, pimg does not lock); rest as pimg | ×1 | 01a27f70 · 12-16 | 2 |
| REG-025 | batch | Batch → per-image adjustment | Per-image adjustment works | ×1 | 01a27f70 · 12-16 | 2 |
| REG-026 | merge | Merge selected, pick Background swatch | Changes the merged image's background, not the canvas | ×3 | 01a27f70 · 12-16; 01a27f70 · 12-19; 01a27f70 · 12-19 (2nd) | 2 |
| REG-027 | merge | Merge, drag Gap slider | Gap works; slider thumb drags smoothly (not click-only) | ×2 | 01a27f70 · 12-16; 01a27f70 · 12-17 | 2 |
| REG-028 | dock | Bottom dock as pimg | Dock buttons and logic exactly as pimg; no invented tools | ×2 | 01a27f70 · 12-16; 01a27f70 · 12-17 | 2 |
| REG-029 | merge | Row layout, select several images | Multi-selection style as pimg | ×1 | 01a27f70 · 12-17 | 2 |
| REG-030 | dock | Download icon | Clean download icon (pimg style) | ×1 | 01a27f70 · 12-17 | 2 |
| REG-031 | ai | Select image, click AI button | AI panel opens with that image pre-selected | ×2 | 01a27f70 · 12-17; 01a2b681 · 12-29 | 2 |
| REG-032 | canvas | Click the multi-select toggle, then click images | Toggle shows active state; clicking images adds to selection (does not drop earlier ones) | ×2 | 01a27f70 · 12-17; 01a27f70 · 12-19 | 2 |
| REG-033 | dock | Hover any toolbar button | Every button shows a title tooltip like pimg; no buttons pimg does not have | ×3 | 01a27f70 · 12-17; 01a28dbf · 12-19; 01a28dbf · 12-19 (2nd) | 2 |
| REG-034 | popup | Shortcuts popup | Only shortcuts that actually work; includes Space+drag to pan | ×2 | 01a27f70 · 12-17; 01a28dbf · 12-19 | 2 |
| REG-035 | canvas | Phone, one-finger drag on empty canvas | Canvas pans; two-finger pinch zooms | ×1 | 01a27f70 · 12-18 | 2 |
| REG-036 | canvas | Add images | Added images are independent, not auto-put into a merge group | ×1 | 01a27f70 · 12-18 | 2 |
| REG-037 | canvas | Hand cursor icon | Hand (pan) cursor looks like pimg's | ×1 | 01a27f70 · 12-19 | 2 |
| REG-038 | merge | Set Border without changing radius | Border has no default rounded corner | ×1 | 01a27f70 · 12-19 | 2 |
| REG-039 | canvas | Drag an image near another | Snap guide lines appear consistently while moving | ×1 | 01a27f70 · 12-19 | 2 |
| REG-040 | canvas | Drag on empty canvas | Marquee rectangle is visible while dragging and selects images | ×1 | 01a27f70 · 12-19 | 2 |
| REG-041 | canvas | Marquee-select several images | Selected images enter merge-edit state automatically | ×1 | 01a28dbf · 12-19 | 2 |
| REG-042 | merge | Merge, drag the merged group by its empty area | No black/white box left at the old position; checker background moves with the group | ×4 | 01a28dbf · 12-19; 01a28dbf · 12-19 (2nd); 01a28dbf · 12-20; 01a28dbf · 12-20 (2nd) | 2 |
| REG-043 | panel | Non-clickable info rows | No border that makes them look clickable | ×1 | 01a28dbf · 12-19 | 2 |
| REG-044 | panel | Unexplained black icon | No stray black icon in the panel | ×1 | 01a28dbf · 12-19 | 2 |
| REG-045 | merge | Merged image at default zoom | Checker background visible enough to tell merged image from canvas; border colour not black | ×1 | 01a28dbf · 12-19 | 2 |
| REG-046 | canvas | Canvas background | Light background with grey dots (not solid, not checker); dots stay at every zoom level | ×4 | 01a28dbf · 12-19; 01a28dbf · 12-20; 01a28dbf · 12-20 (2nd); 01a2b10c · 12-26 | 2 |
| REG-047 | crop | Crop toolbar | Rotate slider exists and behaves like imglarger | ×1 | 01a28dbf · 12-19 | 1 |
| REG-048 | crop | Crop, pick different ratios | Size under the image does not multiply; no "1331 × 998" number in the crop toolbar; divider vertically centred with ratio buttons; "Ratio" label styled like pimg | ×2 | 01a28dbf · 12-19; 01a28dbf · 12-20 | 1 |
| REG-049 | canvas | Zoom in | Selection handles keep constant screen size (do not scale with zoom); zoom feels like pimg | ×1 | 01a28dbf · 12-19 | 2 |
| REG-050 | text | Select a text object | Text editor: style controls on top, export settings below; no top tabs or batch in the text editor | ×1 | 01a28dbf · 12-19 | 1 |
| REG-051 | text | Text toolbar / text menu | Text toolbar and menu match pimg in style and function | ×4 | 01a28dbf · 12-20; 01a29eb5 · 12-22; 01a2a5fd · 12-24; 01a28dbf · 12-19 | 1 |
| REG-052 | board | Click "New board" | Board is a real board: selectable, resizable, has its own toolbar, images can be dropped onto it | ×2 | 01a28dbf · 12-19; 01a28dbf · 12-20 | 1 |
| REG-053 | canvas | Click "Select all" | All images selected | ×1 | 01a28dbf · 12-20 | 2 |
| REG-054 | crop | Crop mode, drag inside the canvas outside the crop box | Canvas pans (hand); no marquee appears | ×1 | 01a28dbf · 12-20 | 1 |
| REG-055 | crop | Drag the rotate slider | Rotation around image centre (not top-left); no jitter; control obviously labelled | ×1 | 01a28dbf · 12-20 | 1 |
| REG-056 | crop | Enter crop mode | The selected-image toolbar is hidden while cropping | ×1 | 01a28dbf · 12-20 | 1 |
| REG-057 | batch | Batch → Add step | All pimg step types offered, not only Resize | ×1 | 01a28dbf · 12-20 | 2 |
| REG-058 | menu | Right-click an image (desktop) | Context menu opens with pimg's items (only implemented ones) | ×1 | 01a28dbf · 12-20 | 1 |
| REG-059 | board | Drag an image onto a board | Image attaches to the board | ×1 | 01a28dbf · 12-20 | 1 |
| REG-060 | menu | Context menu → Nano Banana 3 | Submenu exists with pimg's items | ×1 | 01a28dbf · 12-20 | 1 |
| REG-061 | canvas | Edit, reload | Every change autosaved locally and restored on reload | ×1 | 01a28dbf · 12-20 | 2 |
| REG-062 | ai | Select image | First toolbar button is one-click cutout (local model), shows the same "processing" state as Nano Banana | ×2 | 01a28dbf · 12-20; 01a2b10c · 12-26 (restore after removal) | 2 |
| REG-063 | ai | Run one-click cutout | Canvas stays interactive during processing | ×1 | 01a29eb5 · 12-22 | 2 |
| REG-064 | export | Select some images, Merge & download | Only selected images are merged/downloaded | ×1 | 01a29eb5 · 12-22 | 2 |
| REG-065 | board | Drag a board by its empty area | Board moves; no marquee appears | ×3 | 01a29eb5 · 12-22; 01a2a5fd · 12-24; 01a28dbf · 12-20 | 1 |
| REG-066 | board | Select a board | Selection frame with resize handles; board-specific toolbar as pimg | ×4 | 01a29eb5 · 12-22; 01a2a5fd · 12-24; 01a2a5fd · 12-24 (2nd); 01a2a5fd · 12-24 (3rd) | 1 |
| REG-067 | canvas | Resize an image near another | Snap lines also appear while resizing | ×1 | 01a29eb5 · 12-22 | 2 |
| REG-068 | ai | AI result | Result placed next to (right of) the original, not on top | ×2 | 01a29eb5 · 12-23; 01a2b681 · 12-27 (cutout) | 2 |
| REG-069 | board | Hover a board resize handle | Resize cursor shown | ×1 | 01a2a5fd · 12-24 | 1 |
| REG-070 | board | Duplicate a board | Copy is a board (board toolbar, same selection frame), not an image | ×2 | 01a2a5fd · 12-24; 01a2b10c · 12-26 | 1 |
| REG-071 | canvas | Selection frame / canvas background colour | Our brand colour (blue), never pimg pink | ×1 | 01a2b10c · 12-26 | 2 |
| REG-072 | crop | Crop tool overall | Crop matches imglarger feature set (rotate, zoom, reset) | ×1 | 01a2b10c · 12-26 | 1 |
| REG-073 | crop | Drag rotate slider | Thumb follows the pointer; angle changes smoothly, no jumps | ×3 | 01a2b10c · 12-26; 01a2b681 · 12-27; 01a2b681 · 12-27 (2nd) | 1 |
| REG-074 | crop | Rotate | Image scales up with the angle so the crop box has no empty corners (rotate-to-fit) | ×1 | 01a2b10c · 12-26 | 1 |
| REG-075 | crop | Zoom slider while cropping | Zoom keeps working on top of the crop; can zoom further | ×1 | 01a2b10c · 12-26 | 1 |
| REG-076 | crop | Click reset (clock) button | Restores the original image state in one click | ×1 | 01a2b10c · 12-26 | 1 |
| REG-077 | ai | AI panel position | Not covered by the top toolbar on desktop or phone | ×1 | 01a2b681 · 12-27 | 2 |
| REG-078 | dock | Bottom dock | Always has the AI button; AI button yellow; no pink line on the left toolbar AI button | ×2 | 01a2b681 · 12-27; 01a2b681 · 12-27 (2nd) | 2 |
| REG-079 | dock | Select image | Dock has the button that opens the image-edit menu (as pimg) | ×1 | 01a2b681 · 12-27 | 2 |
| REG-080 | board | Move / scale an image inside a board | Snap lines appear against board edges and siblings | ×1 | 01a2b681 · 12-27 | 1 |
| REG-081 | board | Move a board | Contents move with it | ×1 | 01a2b681 · 12-27 | 1 |
| REG-082 | crop | Look at crop sliders | Both sliders have labels; zoom value follows rotation; zoom can go down again after rotation; one-sided limit shows disabled style | ×3 | 01a2b681 · 12-27; 01a2b681 · 12-27 (2nd); 01a2b681 · 12-27 (3rd) | 1 |
| REG-083 | crop | Crop icons | Icons legible (no scribbly icon) | ×1 | 01a2b681 · 12-27 | 1 |
| REG-084 | crop | Phone, crop mode | Crop toolbar not taller than pimg; does not cover the image | ×1 | 01a2b681 · 12-27 | 1 |
| REG-085 | canvas | Open preview | Preview loads with zero console errors | ×2 | 01a2b681 · 12-27; 01a2b681 · 12-28 | 1 |
| REG-086 | crop | Sliders over a dark image | Sliders clearly visible on dark images | ×1 | 01a2b681 · 12-27 | 1 |
| REG-087 | crop | Crop in progress, move the image | Crop box and sliders move with the image | ×1 | 01a2b681 · 12-27 | 1 |
| REG-088 | ai | Local cutout result | Original kept; result placed to its right | ×1 | 01a2b681 · 12-27 | 2 |
| REG-089 | menu | Tap a menu item that "does nothing" | Every visible menu item does something | ×1 | 01a2b681 · 12-27 | 1 |
| REG-090 | board | Delete a board that has a picture on it | Board deleted, **pictures on it stay** (1:1 with pimg). Changed on 12-31: dong peng first asked for the pictures to go too (12-27), then chose pimg's behaviour | ×1 | 01a2b681 · 12-27; DONG-62 · 12-31 | 1 |
| REG-091 | panel | Phone, scroll the panel | Section titles do not float over content after scrolling | ×1 | 01a2b681 · 12-27 | 2 |
| REG-092 | panel | Button fully visible | No clipped button | ×1 | 01a2b681 · 12-27 | 2 |
| REG-093 | crop | Drag slider thumb to the ends | Thumb never leaves the track (both ends, left end too) | ×2 | 01a2b681 · 12-28; 01a2b681 · 12-29 | 1 |
| REG-094 | crop | Drag the crop area | Image zoom logic stays correct after moving the crop area | ×1 | 01a2b681 · 12-28 | 1 |
| REG-095 | crop | Enlarge the crop box | Crop box cannot leave the image | ×1 | 01a2b681 · 12-28 | 1 |
| REG-096 | crop | Crop toolbar top number | Number fully visible; no scrollbar at the bottom | ×1 | 01a2b681 · 12-28 | 1 |
| REG-097 | canvas | Drag images | No jank (no long tasks), no console errors | ×1 | 01a2b681 · 12-28 | 1 |
| REG-098 | ai | Phone, scroll inside AI panel / popup | Page does not scroll behind it; popup never shown outside the canvas | ×1 | 01a2b681 · 12-29 | 2 |
| REG-099 | menu | Phone, select an image | Mobile-optimised menu popup opens; Nano Banana item expands a submenu in place; tap again collapses | ×1 | 01a2b681 · 12-29 | 1 |
| REG-100 | ai | Phone, select image → dock AI | Opens the AI popup for the selected image | ×1 | 01a2b681 · 12-29 | 2 |

## Scope decisions (not tested)

| Item | Decision | Source |
|---|---|---|
| Delete one entry and its page | done; removed | 01a27a99 · 12-15 |
| Primary colour | blue (see deviations) | 01a27f70 · 12-17 |
| HD 2K pricing | after top-up feature exists | 01a2748f · 12-15 |
| "Selected image floating toolbar" copies pimg; Batch can be built | decided | 01a2748f · 12-15 |
| Membership / Waffo payment | separate sub-issue | 01a2b32e · 12-26 |
| "发生产" requests | handled on the parent issue, not here | several |
