# Baseline 2026-12-31 — production v34 (switchbg.com/combine-images), batch 1 + batch 2

389 passed · 548 failed · 143 skipped (test × project runs). Projects: D = desktop 1440 DPR2, P2 / P3 = phone 390 DPR2 / DPR3, L = landscape 844 DPR2.

## board — 23 of 30 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [BOARD-02][REG-052] New board creates a selected 1080 × 1080 board with a toast | L | square frame 155×19.5 |
| [BOARD-03][REG-066] board selection shows a frame with 4 corner dots and 4 side pills | L | nw handle has a white centre (got 152,170,225) |
| [BOARD-04] board title: accent while selected, grey when not, constant small size; empty canvas deselects | D P2 P3 L | title glyph height 21px (12px font) |
| [BOARD-06][REG-052] dragging a corner handle resizes the board freely | P2 P3 L | frame after resizing |
| [BOARD-07] Shift + corner drag keeps the board ratio | D | still square: 474×584 |
| [BOARD-08] dragging a side pill changes only that dimension | P2 P3 L | expect(received).not.toBeNull() Received: null |
| [BOARD-09][REG-065] dragging a board by its empty area moves it; no marquee, no pan | D P2 P3 L | board frame during the drag |
| [BOARD-10] the title band above the board grabs the board | D P2 P3 L | pressing the title selects the board |
| [BOARD-11][REG-081] moving a board moves everything on it | P2 P3 L | expect(received).not.toBeNull() Received: null |
| [BOARD-12][REG-052] "Add pictures to the board" places the picture centred on the board, ≤ 80 % | D P2 P3 L | board was not resized |
| [BOARD-13][REG-059] dragging a picture onto a board attaches it to the board | D P2 P3 L | picture dropped on the board |
| [BOARD-14][REG-080] moving or resizing a picture inside a board shows snap guides | P2 P3 L | mint snap guide while resizing inside the board |
| [BOARD-15][REG-070] Duplicate board: the copy is a board with its contents, selected, to the right | L | board-shaped frame 139.5×166.5 |
| [BOARD-16] Delete board: board disappears, toast, undo brings it back | L | undo restores the board |
| [BOARD-16][REG-090] deleting a board deletes everything on it | D P2 P3 L | board gone |
| [BOARD-16][REG-090] deleting a board keeps the pictures that were on it | D P2 P3 L | board gone |
| [BOARD-18][REG-066] board toolbar (dock): buttons, order and tooltips as pimg | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 3 + Received  + 3 Array [ |
| [BOARD-19][REG-066] a board on an otherwise empty canvas still gets its toolbar | D P2 P3 L | expect(locator).toBeVisible() failed Locator:  locator('.pc-grp[data-for="board"], #cv-dock [data-for="board"]').first() Expected: visible Received: hidden |
| [BOARD-21] background swatch recolours the board | P2 P3 L | board fill is black |
| [BOARD-22] typing a width in the settings resizes the board | L | height unchanged |
| [BOARD-25] board context menu (right-click / long-press): head, items, order, shortcuts | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 2 + Received  + 2 Array [ |
| [BOARD-26] touch: one finger moves the board; on phones the rail hides while the board is selected | P2 P3 | still selected after the drag |
| [REG-085] the editor loads with zero console errors | D P2 P3 L | console errors |

## text — 24 of 30 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [TEXT-01] left toolbar T button: placed after New board, tooltip "Add text (T)" | D L | pimg shows the shortcut as a key chip: "Add text" + [T] |
| [TEXT-02][REG-051] text dock group: same buttons in the same order as pimg, separator before Copy | D P2 P3 L | draft: vertical separator between Delete and Copy |
| [TEXT-03][REG-051] text dock tooltips match pimg exactly | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 1 Array [ |
| [TEXT-05] text editor controls: same set and order as pimg, nothing extra | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 3 + Received  + 3 @@ -13,13 +13,13 @@ |
| [TEXT-07] size box: px value, 4–2000, typing a size + Enter resizes the text | P2 P3 | text roughly doubles in width |
| [TEXT-08] weight: Regular / Bold / Heavy segment, default (800) has none lit, click lights one | P2 P3 | control not visible: #cv-tk-weight button[data-v="400"] |
| [TEXT-09] italic toggle: 38×38 "I" button, on = ink fill with white glyph | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "rgb(45, 36, 69)" Received: "rgb(255, 255, 255)" |
| [TEXT-11] colour swatches: Ink, White, Pink, Mint, Blue, Orange + custom; Pink recolours the text | P2 P3 | text glyphs are pink (content colour, not brand: D1 does not apply) |
| [TEXT-12] line height / letter spacing / outline sliders: ranges, value labels, dragging letter spacing widens text | P2 P3 | expect(received).toBeGreaterThan(expected) Expected: > 10 Received:   3 |
| [TEXT-13] outline, Shadow and Label background: ticking Label background paints the label colour behind the text | P2 P3 | control not visible: #cv-tk-bg |
| [TEXT-14] T button adds "Your text" centred in the free canvas area, selected, editor open with the text selected | D P2 P3 L | draft: text box focused right away (pimg editText focus+select, L3152-3156) |
| [TEXT-16] typing in the text box redraws the canvas live; Enter adds a line | P2 P3 | TypeError: Cannot read properties of null (reading 'h') |
| [TEXT-17] double-click a text object opens editing: text box focused, all text selected (desktop) | D | expect(received).toEqual(expected) // deep equality - Expected  - 2 + Received  + 2 Object { |
| [TEXT-18] "Edit text" pill opens editing (phones: opens the sheet) with the text selected | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 2 + Received  + 2 Object { |
| [TEXT-19] Enter on a selected text object starts editing (desktop) | D | expect(received).toEqual(expected) // deep equality - Expected  - 2 + Received  + 2 Object { |
| [TEXT-21] Delete / Backspace: removes the text from the canvas, but only edits characters while typing (desktop) | D | expect(received).toBe(expected) // Object.is equality Expected: "Moved to the trash. Undo with Ctrl+Z" Received: "" |
| [TEXT-22] dock Delete button moves the text to the trash | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Moved to the trash. Undo with Ctrl+Z" Received: "" |
| [TEXT-23] corner drag scales the text proportionally and re-renders it at the new font size | D P2 P3 L | font size follows the corner (textResized, L3209) |
| [TEXT-25] text panel geometry: floating card (desktop right 16 / top 76 / 272 wide; phone sheet 10px from each side, above the dock) | D P2 P3 | timed out (inconclusive) |
| [TEXT-26][REG-051] text context menu (right-click / long-press): same head and items as pimg | D P2 P3 L | draft menu head |
| [TEXT-27] key CSS of the text editor (textarea, heading, segments); focus ring is the brand colour (D1: blue) | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 1 Object { |
| [TEXT-28] Duplicate in the dock adds a copy 30px down-right and selects it | D L | union grows by 30 (zoomed) in x |
| [TEXT-29] one undo step per typing session: Ctrl+Z after typing restores the previous text (desktop) | D | text still on canvas after one undo |
| [TEXT-30] phone: the text editor sheet scrolls inside itself and the export section is reachable | P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: true Received: false |

## crop — 10 of 20 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [CROP-01][REG-056] dock Crop enters crop mode; the selected-image toolbar is hidden while cropping | L | pimg sanity: in crop mode |
| [CROP-04][REG-048] crop bar: "Ratio" label as pimg, no extra size number, divider centred on the chips | D P2 P3 L | Ratio label text / size / weight as pimg |
| [CROP-08][REG-054] dragging outside the crop box pans the canvas; no marquee appears | L | image moved with the pointer (pan) |
| [CROP-09][REG-087] panning in crop mode keeps the crop box, pill and rulers attached to the image | D P2 P3 L | rotate ruler follows y |
| [CROP-10][REG-047][REG-082] rotate and zoom rulers are visible, inside the viewport and labelled | P2 P3 L | rotate ruler inside the 390×844 viewport: {"x":387,"y":440,"w":320,"h":44,"cx":547,"cy":462} |
| [CROP-11][REG-073] dragging the rotate thumb: thumb follows the pointer, angle changes smoothly | D P2 P3 L | thumb follows the pointer at step 2 |
| [CROP-13][REG-074][REG-055] rotating 15° auto-zooms around the centre: no empty corners in the crop box | L | corner tl covered by the image |
| [CROP-14][REG-082][REG-075] zoom follows rotation, can go back down to the rotation minimum, never below | L | can zoom in on top of the rotation |
| [CROP-18][REG-010][REG-086] dark image: guide lines and rulers stay clearly visible | D P2 P3 L | #cv-rotruler marks distinguishable from what is behind them |
| [CROP-19][REG-084][REG-096] phone: crop bar no taller than pimg, inside the screen, no scrollbar, numbers not clipped | P2 P3 L | crop bar height 224.75 vs pimg 88 |

## menu — 15 of 27 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [MENU-02][REG-058] image menu has pimg's items in pimg's order | D P2 P3 L | labels, order and separators as pimg L1536-1563 |
| [MENU-03] shortcut hints Ctrl+C, C, Ctrl+D, Del as plain text | D P2 P3 L | shortcut has no chip background |
| [MENU-04] every row has an 18px icon | D P2 P3 L | rows without an icon |
| [MENU-05][REG-060] Nano Banana 3 AI submenu has pimg's four items (not pressed) | L | Nano Banana 3 AI opens a submenu |
| [MENU-06] Flip submenu: Flip horizontally, Flip vertically | L | Flip opens a submenu |
| [MENU-07] Split into pieces submenu: six layouts | D P2 P3 L | row "Split into pieces" exists (pimg L1558; open question Q1) |
| [MENU-13] >720 px: Nano Banana 3 AI flies out beside the menu | L | submenu opens |
| [MENU-16] ≤720 px: long menu scrolls inside itself; Delete reachable with Nano expanded | P2 P3 | menu still open after scrolling |
| [MENU-17] Esc closes the menu | D | expect(received).toBe(expected) // Object.is equality Expected: false Received: true |
| [MENU-18] Shift+F10 opens the menu on the selection; arrows move focus; Esc closes | D | first row focused |
| [MENU-19][REG-089] Delete removes the picture | L | picture gone from the canvas |
| [MENU-19][REG-089] Duplicate adds a copy; Send to back / Bring to front close the menu | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Canvas · 2 images" Received: "Canvas" |
| [MENU-19][REG-089] Flip › Flip horizontally mirrors the picture | L | expect(received).not.toBeNull() Received: null |
| [MENU-19][REG-089] Rotate left rotates the picture (header shows 800 × 1200) | L | expect(received).toBe(expected) // Object.is equality Expected: "light-1200x800 · 800 × 1200" Received: "light-1200x800 · 1200 × 800" |
| [MENU-22] right-click / long-press on empty canvas opens the canvas menu | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Canvas · 1 image" Received: "Canvas" |

## dock — 10 of 14 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [DOCK-01][DOCK-02][DOCK-19] empty canvas: no dock · dock-none: tip + Select all (desktop) / hidden with the rail at the bottom (phone) · Select all → merge state | D L | toast after Select all |
| [DOCK-03][DOCK-08][DOCK-09][DOCK-10][DOCK-20][REG-028][REG-033][REG-020][REG-078][REG-030] dock-one: buttons, order, tooltips, sizes, AI button, download icon | D P2 P3 L | one dock: controls in order (tooltip text, or the label of a pill without tooltip) |
| [DOCK-04][REG-028][REG-033] dock-multi (merge state): buttons, order and tooltips as pimg; no extra tools | D P2 P3 L | multi dock: controls in order (tooltip text, or the label of a pill without tooltip) |
| [DOCK-05][REG-028][REG-033] dock-board: buttons, order and tooltips as pimg | D P2 P3 L | dock visible in the board state |
| [DOCK-06][REG-028][REG-033] dock-text: buttons, order and tooltips as pimg | D P2 P3 L | text dock: controls in order (tooltip text, or the label of a pill without tooltip) |
| [DOCK-12][DOCK-18][REG-079] phone: rail hides on selection; the dock Settings button opens and closes the image-edit sheet | P2 P3 | last dock button: Settings (title "Size and export settings") |
| [DOCK-13][REG-033] hovering a dock button shows the styled tooltip (text + key chip); pills without a title show none | D | tooltips that differ from pimg |
| [DOCK-14][DOCK-15][DOCK-16][REG-012][REG-033] top-right bar: controls, position, disabled undo/redo, zoom buttons, Help opens the shortcuts popup | D P2 P3 L | "Zoom out": 22 px icon, 42 px button |
| [DOCK-17][DOCK-11][REG-033][REG-078] left rail: tools, order, tooltips, placement; AI button yellow with no pink line | D P2 P3 L | rail controls in order |
| [DOCK-23][DOCK-25][REG-064] Download (and Copy) export only the selected image, not every picture on the canvas | D P2 P3 L | copy toast |

## panel — 6 of 17 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [PANEL-03][REG-001] header stays pinned while the panel scrolls: opaque, top padding, nothing shows behind it | D P2 P3 L | tabs pinned at the top of the panel after scrolling (tab top − panel top = -228px) |
| [PANEL-07][REG-006] panel geometry: 272 px card on the right ≥ 721 px; phone sheet 10 px from both edges with inner padding | P2 P3 | sheet 10 px from the left edge (0) |
| [PANEL-08] phone: the sheet opens only from the dock settings button and closes with it; ≥ 721 px the panel is always open | P2 P3 | sheet stays closed after Select all + Side by side |
| [PANEL-10] Edit tab for one picture: Image size, % chips, original size, Opacity, Split into pieces | D P2 P3 L | lock button titled "Keep proportions" |
| [PANEL-11] Batch tab: recipes, steps (default Resize), Save as, Quality, size limit, file name, Process N pictures | D P2 P3 L | expect(received).toMatch(expected) Expected pattern: /Batch\s*2 pictures/ Received string:  "Merge Batch· |
| [PANEL-13] step card buttons: ↑ disabled on the first, ↓ disabled on the last, × removes the step | D P2 P3 L | first step: Move up disabled |

## merge — 16 of 22 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [MERGE-01] selecting 2 pictures enters merge state: Merge tab, "Merge 2 images", layout buttons in pimg order | L | layout buttons in order |
| [MERGE-03] Side by side: equal heights (shrink to smallest), tops aligned, touching (Gap 0), output 1500 × 900 | D P2 P3 L | Output line |
| [MERGE-04] Stack: equal widths, one above the other, output 800 × 2000 | D P2 P3 L | Output line |
| [MERGE-05] Grid: Columns stepper (2) and 2×2…5×5 presets only in Grid; output 1600 × 1200 | D P2 P3 L | Output line |
| [MERGE-06] As placed hides Match sizes / Align / Gap, keeps Border / Rounded corners / Labels / Background | L | no visible button /^As placed$/i in #cv-dock |
| [MERGE-07] Unmerge spreads the pictures apart, drops the selection and says so | D L | expect(received).toContain(expected) // indexOf Expected substring: "Unmerged. Each picture can now be moved, cropped and saved on its own." Received string:    "Unmerged |
| [MERGE-08] Match sizes: the four pimg options; grow → 2000 × 1200, keep → unchanged, shrink → 1500 × 900 | D P2 P3 L | expect(received).toMatchObject(expected) Matcher error: received value must be a non-null object Received has value: null |
| [MERGE-10][REG-027] Gap slider drags smoothly (value label follows the thumb) and widens the merge | D P2 P3 L | Gap range 0–120, starts at 0 |
| [MERGE-11][REG-017] Border on 9 pictures: ONE outer border; 200 → output +400 and a clearly thick band | D P2 P3 L | output width grows by 2 × border (200) |
| [MERGE-14] Labels: the five pimg options; "1, 2, 3…" draws a label on every picture | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 2 + Received  + 2 Array [ |
| [MERGE-15] Overlay: tooltip as pimg; stacks the pictures centred on the biggest one | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Puts the selected pictures on top of each other, centered. Then select one to change its opacity or size" |
| [MERGE-16][REG-026] Background swatches change the merged picture background, not the canvas | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 1 @@ -2,8 +2,8 @@ |
| [MERGE-18] "Merged: W × H px" pill under the merged frame matches the Output size | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Merged: 1548 × 932 px" Received: "1548 × 932 px" |
| [MERGE-19][REG-045] transparent merge shows a visible checker at default zoom; border band is not black | D P2 P3 L | border band shows the checker too |
| [MERGE-20][REG-042] dragging the merged group by its empty area: no white / black box left behind, checker moves with it | D L | group moved by (-109, 30) → (0, 0) |
| [MERGE-21][REG-029] multi-selection style: solid accent frame on every picture, dashed accent frame around the merge | D P2 P3 L | dashed accent frame along the outer edge of the merge |

## ai — 16 of 26 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [AI-01] rail AI button: position, label "AI", tooltip, yellow | D P2 P3 L | visible "AI" label on the rail button |
| [AI-04][Q3] "New" badge on the rail AI button: text, colours, size, position, pulse | D P2 P3 L | badge text |
| [AI-14] command box: placement above the dock, placeholder, max length 300 | D P2 P3 L | command box input visible with pictures on the canvas |
| [AI-15][AI-16] "what it understood" preview for local commands | D P2 P3 L | command box present |
| [AI-17] forgery line is refused (preview and Enter), nothing changes | D P2 P3 L | command box present |
| [AI-18] unreadable line offers Nano Banana 3 in the preview (not submitted) | D P2 P3 L | command box present |
| [AI-19] "3x3 grid" + Enter: grid with 3 columns, one undo step | D P2 P3 L | command box present |
| [AI-19] "stack" + Enter stacks the pictures in one step; one undo restores | D P2 P3 L | command box present |
| [AI-19] "under 300 KB" + Enter downloads a file under 300 KB | D P2 P3 L | command box present |
| [AI-19] "white background" + Enter sets the merge background (toast) | D P2 P3 L | command box present |
| [AI-22][REG-031] picture selected → rail AI opens the panel with that picture as the reference | D L | the Nano Banana 3 panel opens (not the per-picture dialog) |
| [AI-23][AI-03][REG-031] image menu › Nano Banana 3 AI › Cut out opens the dialog for that picture | L | menu row Nano Banana 3 AI › Cut out found |
| [AI-24][AI-07][AI-08] switching the panel to Cut out updates labels and button, no AI request | D P2 P3 L | one photo label |
| [AI-25][Q3] "New" badge disappears after the first AI open and stays gone after reload | D P2 P3 L | badge shown in a fresh browser |
| [AI-26][REG-007] panel height fits content, bottom button visible, phone max = canvas height | D L | desktop: a card about 392 px wide, not the whole canvas |
| [AI-28][AI-11][REG-004] free-generation hint is prominent and next to the run button | D P2 P3 L | font-size ≥ 12 px |

## popup — 15 of 25 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [POPUP-01] Sizes chip opens "Crop to a size" with the search box on top | D P2 P3 L | title and search share one header row |
| [POPUP-03] presets search filters as you type; no match shows the hint | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 0 Array [ |
| [POPUP-04] choosing a preset closes the popup and the Sizes chip shows the size | D P2 P3 L | expect(locator).toContainText(expected) failed Locator: locator('[data-act="presets"]:visible, #cv-crop-sizes:visible').first() Expected pattern: /1080\s*×\s*1080/ Receiv |
| [POPUP-05] a preset larger than the picture warns that it will be enlarged; Enter picks the first match | D | Enter picks the first result and closes |
| [POPUP-06] presets popup closes with Esc, a press outside, or the Sizes chip again; crop mode stays | D P2 P3 L | press outside closes |
| [POPUP-07][REG-003] presets popup: placement above the dock, list scrolls under a pinned header | D P2 P3 L | the list itself scrolls |
| [POPUP-10] Process opens the "Done!" popup: summary, one row per picture, ZIP / One by one / Put on canvas | D P2 P3 L | card is a dialog |
| [POPUP-11][REG-024] Done popup is readable and roomy like pimg: font sizes, spacing, proper download button | D P2 P3 L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 1 Object { |
| [POPUP-13] Done popup downloads: ZIP, and one picture from its row | P3 | timed out (inconclusive) |
| [POPUP-14] Put on canvas closes the popup and adds the results to the canvas | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "2 images added" Received: "Processed pictures added to the canvas." |
| [POPUP-15] Done popup closes with ×, backdrop press and Esc | D P2 P3 | Esc closes |
| [POPUP-16][REG-003] long Done list scrolls inside the card; title and close stay pinned | D P2 P3 L | title and × did not move while the rows scrolled |
| [POPUP-22] Adjust each picture closes with Done, ×, backdrop press and Esc | D | Esc closes |
| [POPUP-34] Shortcuts popup look: 420 px card, backdrop tint, two-column list, keycaps | D L | expect(received).toEqual(expected) // deep equality - Expected  - 1 + Received  + 1 @@ -1,10 +1,10 @@ |
| [POPUP-40] phone/landscape: presets popup stays inside the screen and its list scrolls without moving the page | L | presets card inside the screen {"x":80,"y":-67.765625,"w":560,"h":234,"b":166.234375,"r":640} |

## dialogs — 22 of 22 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [DLG-01] Crop to a size: menu row enters crop and opens the "Crop to a size" popup with a search box | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-02] Crop to a size: 22 presets in 3 groups, in pimg order, each "name" + "w × h" | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-03] Crop to a size: search filters by name, keywords and numbers; empty result message | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-04] Crop to a size: picking a preset closes the popup, labels the chip "w×h" and warns about enlarging | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-05] Crop to a size: Apply sizes the picture to exactly the preset (1080 × 1080) with a toast | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-06] Crop to a size: Esc / pressing outside closes the popup and keeps crop mode; the Sizes chip reopens it | D P2 P3 L | image menu has a row "Crop to a size (Instagram, passport…)" (pimg L1545; deviations.md Q1: build it 1:1) |
| [DLG-07] Passport photo sheet: menu row hands the picture to the 4 × 6 template page | D P2 P3 L | image menu has a row "Passport photo sheet (4 × 6, A4)…" (pimg L1546; deviations.md Q1: build it 1:1) |
| [DLG-08] Passport photo sheet: controls, option lists and defaults as pimg | D P2 P3 L | image menu has a row "Passport photo sheet (4 × 6, A4)…" (pimg L1546; deviations.md Q1: build it 1:1) |
| [DLG-09] Passport photo sheet: A4 updates the pixel size; JPG download is a 300 dpi sheet named after size + paper | D P2 P3 L | image menu has a row "Passport photo sheet (4 × 6, A4)…" (pimg L1546; deviations.md Q1: build it 1:1) |
| [DLG-10] Straighten: dialog with title, help text, Find the edges / Whole picture, preview and "Result: w × h px" | D P2 P3 L | image menu has a row "Straighten (fix perspective)…" (pimg L1548; deviations.md Q1: build it 1:1) |
| [DLG-11] Straighten: dragging a corner updates the result size; Whole picture resets it | D P2 P3 L | image menu has a row "Straighten (fix perspective)…" (pimg L1548; deviations.md Q1: build it 1:1) |
| [DLG-12] Straighten: the Straighten button flattens the picture to the result size and closes | D P2 P3 L | image menu has a row "Straighten (fix perspective)…" (pimg L1548; deviations.md Q1: build it 1:1) |
| [DLG-13] Straighten: × , backdrop press and Esc close without changing the picture | D P2 P3 L | image menu has a row "Straighten (fix perspective)…" (pimg L1548; deviations.md Q1: build it 1:1) |
| [DLG-14] Straighten: dialog shell — fixed dark backdrop, card inside the screen, 18px/900 title, 36 px close | D P2 P3 L | image menu has a row "Straighten (fix perspective)…" (pimg L1548; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 2 × 2 grid: 4 pieces in 2 × 2, all selected, toast + "Download 4 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 2 side by side: 2 pieces in 2 × 1, all selected, toast + "Download 2 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 2 stacked: 2 pieces in 1 × 2, all selected, toast + "Download 2 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 3 × 3 grid: 9 pieces in 3 × 3, all selected, toast + "Download 9 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 3 side by side: 3 pieces in 3 × 1, all selected, toast + "Download 3 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-15] Split into pieces › 3 stacked: 3 pieces in 1 × 3, all selected, toast + "Download 3 pieces" | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-16][REG-013] Split 3 × 3: 9 pieces (count 9, not 10) separated by a visible gap that selection frames do not fill | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |
| [DLG-17] Split: Download pieces saves the 9 pieces numbered in grid order (ZIP <name>-9-pieces.zip) | D P2 P3 L | image menu has a row "Split into pieces" (pimg L1558; deviations.md Q1: build it 1:1) |

## canvas — 23 of 35 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [CANVAS-01] adding one picture (file input): toast "Image added", the picture is selected and fitted | D P2 P3 L | the added picture is selected (accent frame) |
| [CANVAS-01][REG-036] two pictures added together sit side by side and stay independent (not grouped) | D L | dark picture still visible |
| [CANVAS-04] Add sample pictures adds 4 pictures with pimg's toast | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "4 sample pictures added. Try Side by side, Stack or Grid!" Received: "2 images added" |
| [CANVAS-07] Ctrl+wheel zooms around the pointer; plain wheel does not zoom; Shift+wheel pans sideways | D | Ctrl+wheel up zooms in (52% → 59%) |
| [CANVAS-09] zoom range is 2 % … 1600 % | D P2 P3 L | minimum zoom |
| [CANVAS-10][REG-049] selection handles keep their on-screen size at every zoom | P2 P3 L | frame at zoom out ×3 |
| [CANVAS-11] hand tool: dragging anywhere pans; a click on a picture then selects it | D L | a click on a picture in hand mode selects it (pimg L1263) |
| [CANVAS-12][REG-037] Space + drag pans; cursor is the plain CSS grab hand | D | Space held: CSS grab cursor (system hand, not an image) |
| [CANVAS-14][REG-035] touch: one-finger drag on the empty canvas pans | L | TypeError: Cannot read properties of null (reading 'cx') |
| [CANVAS-15][CANVAS-16][REG-071] brand blue, never pink: selection frame, handle rings and canvas tint (D1) | L | selection frame is blue (got null) |
| [CANVAS-16][REG-023] every picture gets the same selection frame: accent line, white handles of one size | D L | dark picture selected |
| [CANVAS-17][REG-011] corner drag keeps the aspect ratio; the lock is on by default and toggles | D L | "Keep proportions" lock in the size panel |
| [CANVAS-20][REG-067] resizing a picture near another shows snap guides / same-size marks too | D L | dark picture selected |
| [CANVAS-22][REG-040] dragging on the empty canvas draws a visible marquee and selects what it touches | L | the touched picture is selected |
| [CANVAS-23][REG-032] multi-select toggle shows its active state; presses then add pictures to the selection | L | second press adds the dark picture; the first stays selected (outlines 2 → 2) |
| [CANVAS-24][REG-053] Select all (left toolbar, Ctrl+A) selects every picture | D P2 P3 L | both pictures outlined |
| [CANVAS-25] arrows nudge the selection 1 px, Shift+arrows 10 px | D | 10 × → moved 20px |
| [CANVAS-27] Ctrl+D duplicates the selection 30 px down-right and selects the copy | D | two overlapping copies, offset 30 world px (0 vs 15.649999999999999) |
| [CANVAS-28] Ctrl+C copies the selected picture as PNG; Ctrl+V pastes it back as a new picture | D | expect(received).toBe(expected) // Object.is equality Expected: "Copied 800 × 1200 PNG. Paste it anywhere!" Received: "" |
| [CANVAS-31] right-click / long-press on the empty canvas: "Canvas · 2 images" menu with pimg's rows | D P2 P3 L | expect(received).toBe(expected) // Object.is equality Expected: "Canvas · 2 images" Received: "Canvas" |
| [CANVAS-32][REG-061] every edit is saved locally: after a move, a reload restores the canvas | L | picture moved |
| [CANVAS-33][REG-097] dragging 9 selected pictures for 2 s: no long task over 200 ms | D P2 P3 | the selection moved with the pointer |
| [CANVAS-40][CANVAS-41][CANVAS-42] canvas controls: tooltips as pimg; ≤720 px hides select/hand/zoom ± /shortcuts | D P2 P3 L | tooltip texts |

## console — 2 of 2 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [REG-085] draft loads with zero console errors | D P2 P3 L | console errors on load |
| [REG-085][REG-097] add, select and drag images: zero console errors, no long tasks over 200 ms | D P2 P3 L | console errors during basic use |

## Notes on reading this baseline

- Target is production v34. No draft preview link was available on 12-31. Batch 1 files (board / text / crop / menu) were run on 12-30 and REG-090 re-run on 12-31. Batch 2 files (dock / panel / merge / ai / popup / dialogs / canvas) were run on 12-31.
- `[BOARD-16][REG-090]`: the draft does remove the board and keep its pictures (toast "Board removed (the pictures on it stay)"). The test still fails because the draft draws a dashed document frame around every picture (see `[CANVAS-01]` / REG-036), which the board-frame detector picks up. It passes on pimg.
- `[PANEL-03][REG-001]`: dong peng's REG-001 (header always pinned) overrides pimg here, so this test fails on pimg too by design. Same for `[REG-071]` (D1 blue) in the canvas file.
- REG-004: decided 12-31 to copy pimg (grey 12.5 px / 700, no background). This run used the earlier size/position check; the stricter test is in the PR.
- REG-024 page scroll lock: pimg itself does not lock the page; dong peng decided 12-31 to keep the lock (D8 in `spec/deviations.md`).
- `dialogs`: v34 has none of the four Q1 dialog rows, so all 22 dialog tests fail with "row not found" (they pass 22/22 on pimg at desktop and phone).
- `ai` AI-20 / AI-21 (several job cards, Nano Banana result placement) are specced from source only: checking them would require a paid generation.
- Several tests fail on 844×390 landscape because the draft fits pictures under its floating bars. Frames and handles there can only be judged after that is fixed.
- "timed out (inconclusive)" rows come from the slow network on the test machine, not from the draft.
