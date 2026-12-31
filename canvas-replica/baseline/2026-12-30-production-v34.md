# Baseline 2026-12-30 — production v34 (switchbg.com/combine-images)

174 passed · 197 failed · 61 skipped (test × project runs). Projects: D = desktop 1440 DPR2, P2 / P3 = phone 390 DPR2 / DPR3, L = landscape 844 DPR2.

## board — 22 of 29 tests fail somewhere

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

## console — 2 of 2 tests fail somewhere

| Test | Fails on | Reason (first failing project) |
|---|---|---|
| [REG-085] draft loads with zero console errors | D P2 P3 L | console errors on load |
| [REG-085][REG-097] add, select and drag images: zero console errors, no long tasks over 200 ms | D P2 P3 L | console errors during basic use |

