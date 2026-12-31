# Text tool (TEXT)

The text tool covers the left-toolbar **T** button, text objects on the canvas (`it.text`), the text dock group
(`data-sel="text"`), the right-panel text editor (style controls on top, export settings below), and how text is edited,
resized and deleted with mouse, keyboard and touch. Tests: `tests/text.spec.mjs` (helpers in `tests/helpers/text.mjs`).
Screenshots: `node scripts/capture-text.mjs`.

## Source

Engine: `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js`, sha256
`a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143`. Styles: `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css`
(sha256 `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577`). Line numbers refer to the engine file (see `spec/README.md`).

| Lines | What |
|---|---|
| L3080-3087 | `FONTS`: rounded / sans / serif / poster / hand / mono, each with a font stack |
| L3088-3089 | `TDEF` defaults: size 96, weight 800, colour `#2D2445`, align center, lh 1.25, ls 0, stroke 0 / `#ffffff`, shadow off, bg off / `#FFE3EA`; `TQ = 2` (text is drawn at 2× scale) |
| L3091-3119 | `renderText`: draws the text to an offscreen canvas (letter spacing per character, label background as a rounded rectangle with radius `size*0.3` and padding `size*0.35`, outline drawn as `lineWidth = stroke*2`, shadow `rgba(45,36,69,.38)`) |
| L3121-3133 | `refreshText(it, keep)`: redraws, keeps the left / right / centre point of the box fixed depending on alignment |
| L3134-3150 | `newText()`: "Your text"; size = `max(24, board.w*0.08)` on a board, else `max(24, 56/zoom)`, shrunk to 85% of the safe area on phones; centred on the board or on the free canvas area; selected; then `editText()` |
| L3151 | `curText()`: exactly one selected item that is text |
| L3152-3157 | `editText()`: on widths < 720 opens the sheet (`is-sheet`), fills the textarea, then focus + select-all after 30 ms |
| L3158-3174 | `syncTextPanel()`: panel reflects the object; does not overwrite a focused textarea / size box / slider |
| L3175-3207 | control wiring, one undo step per editing session (`begin()` / `push()`), `fitOnBoard()` shrinks text that grows past 92% of its board |
| L3209-3218 | `textResized()`: after a corner drag the font size (and outline width) is multiplied by the scale and the text is redrawn sharp |
| L1075 | mouse double-click (two presses < 380 ms on the same item, not touch) on text → `editText()` |
| L1244 | touch double-tap path (selection on a board) → `editText()` for text |
| L1260 | end of a resize drag on text → `textResized()` |
| L1302, L1328 | selection state `text` (one text item); `sync()` calls `syncTextPanel()` |
| L1411, L1421-1422 | dock actions `panel` (toggles the phone sheet), `text` (new text), `text-edit` |
| L1494-1507 | context menu model for a text object (head `Text · W × H`) |
| L1724-1725 | `typing()` guard: keys inside textarea / select / text inputs never reach the canvas |
| L1739, L1741 | `Enter` on a selected text → `editText()`; `Delete` / `Backspace` → `removeSel()` (toast L499) |
| L1752 | `T` key → `newText()` |
| L629 | "crop" on a text object opens text editing instead |
| index.html L77, L178-187, L276-313 | rail T button, text dock group, text section of the panel |

## States

| State | What is on screen | 1440×900 | 390×844 | 844×390 |
|---|---|---|---|---|
| text-new | Right after pressing T: "Your text" centred, selected (pink frame + size pill), panel open with the textarea focused and all text selected; phones show the panel as a sheet | ![](img/text-new-1440x900.png) | ![](img/text-new-390x844.png) | ![](img/text-new-844x390.png) |
| text-editing | Typing in the textarea ("Hi⏎there"); canvas redraws live, focus stays in the textarea | ![](img/text-editing-1440x900.png) | ![](img/text-editing-390x844.png) | ![](img/text-editing-844x390.png) |
| text-selected | Text deselected, then selected with one click/tap: dock shows the text group; desktop panel open; phones show only the dock (rail hidden) until "Text settings" | ![](img/text-selected-1440x900.png) | ![](img/text-selected-390x844.png) | ![](img/text-selected-844x390.png) |
| text-panel | The text editor open on this width (desktop: floating card; phones: bottom sheet opened with "Text settings") | ![](img/text-panel-1440x900.png) | ![](img/text-panel-390x844.png) | ![](img/text-panel-844x390.png) |

## Controls

Order is DOM order. "Hidden at" uses pimg's `pc-hide-s` / `pc-show-s` classes (breakpoint 720 px wide).

| ID | Control | Order | Title / tooltip / label (exact) | Hidden at |
|---|---|---|---|---|
| TEXT-01 | Left toolbar T button | after *New board*, followed by a separator | `title="Add text (T)"`, `aria-label="Add text"`; hover tip shows "Add text" + key chip `T` | rail is hidden on phones while something is selected |
| TEXT-02 | Text dock group | Edit text (pill) · Duplicate · Bring to front · Delete · │ · Copy image · Download (pill, "Save" caption on phones) · Text settings | see TEXT-03 | *Bring to front* hidden < 720; *Text settings* shown only < 720 |
| TEXT-03 | Dock tooltips | — | `Duplicate (Ctrl+D)`, `Bring to front`, `Delete (Del)`, `Copy image to clipboard (Ctrl+C)`, `Text settings`; pills: "Edit text", "Download"/"Save" | — |
| TEXT-04 | Text editor panel | `Text` section (heading "Text") first, then the `Export` section (PNG/JPG/WebP/PDF, Quality, File size, Copy / Download). **No top tabs, no batch** (`.pc[data-sel=text] .pc-tabs{display:none}`) | — | phones: closed until Edit text / Text settings |
| TEXT-05 | Text section controls, in order | Text (textarea) · Font · Font size · Regular · Bold · Heavy · Italic · Align left · Center · Align right · Ink · White · Pink · Mint · Blue · Orange · Custom color · Line height · Letter spacing · Outline width · Outline color · Shadow · Label background · Label color | aria-labels as listed | — |
| TEXT-06 | Font select | 1st in row 2 | options `Rounded`, `Sans`, `Serif`, `Poster`, `Handwritten`, `Mono` (each option rendered in its own font), default Rounded | — |
| TEXT-07 | Font size box | after Font | number 4–2000 step 1, unit "px"; applied on `change` and clamped (L3196) | — |
| TEXT-08 | Weight segment | row 3 | Regular (400) · Bold (700) · Heavy (900); default weight 800 lights none | — |
| TEXT-09 | Italic toggle | after weight | `title="Italic"`, glyph *I* in Georgia italic 900 17px, 38×38; on = ink background, white glyph | — |
| TEXT-10 | Alignment segment | row 4 | `Align left`, `Center`, `Align right`; default Center | — |
| TEXT-11 | Colour swatches | "Color" field | Ink `#2D2445`, White `#ffffff`, Pink `#FF5C8A`, Mint `#2BB894`, Blue `#3B82F6`, Orange `#F59E0B`, Custom color (native picker). These are content colours, **D1 does not apply** | — |
| TEXT-12 | Sliders | after colour | Line height 0.8–2.5 step 0.05 (label `1.25`), Letter spacing −10–60 px (label `0 px`), Outline 0–30 px (label `0 px`) | — |
| TEXT-13 | Outline colour, Shadow, Label background, Label color | last rows | Outline color default `#ffffff` (picking a colour with width 0 sets width 4, L3203); Shadow checkbox; Label background checkbox; Label color default `#FFE3EA` (picking it ticks Label background, L3206) | — |

## Interactions

| ID | Trigger | Expected behaviour | Source |
|---|---|---|---|
| TEXT-14 | Click / tap the T button | Adds "Your text" centred in the free canvas area (or on the current board), selected, panel open (phones: sheet), textarea focused with all 9 characters selected | L3134-3156 |
| TEXT-15 | Key `T` (desktop, nothing focused) | Same as TEXT-14 | L1752 |
| TEXT-16 | Typing in the textarea | Canvas redraws on every input; Enter inserts a new line (text grows taller); focus stays in the textarea; empty text is drawn as a single space | L3184 |
| TEXT-17 | Mouse double-click on a text object | Selects it and opens editing (textarea focused, all selected). On touch a double-tap on free text does **not** edit (`!touch`, L1075) — touch uses the Edit text pill | L1075 |
| TEXT-18 | Edit text pill (dock) | Opens editing; on phones also opens the sheet; textarea focused + select-all | L1422, L3152 |
| TEXT-19 | `Enter` with a text selected (focus on canvas) | Opens editing | L1739 |
| TEXT-20 | `Esc` | Inside the textarea: ignored by the canvas, selection stays (L1724). On the canvas: deselects, dock text group hides | L1724, L1737 |
| TEXT-21 | `Delete` / `Backspace` | While typing: edits characters only. On the canvas: removes the text, toast `Moved to the trash. Undo with Ctrl+Z` | L1724, L1741, L499 |
| TEXT-22 | Dock Delete button | Same as TEXT-21 canvas delete | L1402 |
| TEXT-23 | Corner-handle drag (mouse or finger) | Proportional scale; cursor `nwse-resize` on the bottom-right corner; on release the font size is multiplied by the scale (rounded to 0.1) and the text is redrawn sharp, top-left stays | L1260, L3209-3218 |
| TEXT-24 | Selecting text at each width | Desktop (≥ 720): rail + dock group + panel visible. Phones: rail hidden, dock group visible, panel closed; *Text settings* toggles the sheet open/closed | L1302, L1411 |
| TEXT-25 | Panel geometry | Desktop: floating card right 16, top 76, width 272, max-height `calc(100% - 172px)`, scrolls inside. Phones (< 720): sheet left 10 / right 10, bottom 74 (above the dock), max-height 58% | CSS `.pc-panel` |
| TEXT-26 | Right-click (desktop) / long-press (touch) on a text | Context menu head `Text · W × H`; items Edit text (Enter) · Copy image (Ctrl+C) · Download as PNG · — · Duplicate (Ctrl+D) · Bring to front · Send to back · — · Delete (Del, red) | L1494-1507 |
| TEXT-27 | Key CSS / focus | Textarea focus border is pimg pink; **draft uses its blue brand colour (deviations.md D1)** | CSS `.pc-ta:focus` |
| TEXT-28 | Dock Duplicate | Copy offset 30 px right and down (world units), copy selected | L481-485 |
| TEXT-29 | Ctrl+Z after an editing session | One undo step per session (`begin()` pushes once while the same text stays being edited) | L3179-3183 |
| TEXT-30 | Touch scroll in the phone sheet | Sheet scrolls inside itself (`overflow:auto`), Export section reachable, the page does not scroll | CSS `.pc-panel` |
| — | Alignment change | `set('align', v, 'center')`: the box centre stays put while the text re-flows | L3198 |
| — | Typing on a board | Text that grows past 92% of the board width shrinks its font size to fit and is clamped inside the board | L3186-3194 |
| — | Size box | Value applied on change (Enter / blur), clamped to 4–2000; non-number → 4 | L3196 |

Regression rows: **REG-050** (text editor: style controls on top, export below, no tabs/batch) → TEXT-04.
**REG-051** (text toolbar and menu match pimg) → TEXT-02, TEXT-03, TEXT-26.

## Key CSS

Computed on pimg at 1440×900 (`out/text-css.json` from the capture script).

| Element | Values |
|---|---|
| Panel (desktop) | 272 × up to `100% - 172px`, right 16, top 76, padding 14, radius 22, bg `rgba(255,255,255,.95)` + `backdrop-filter: blur(12px)`, border 1.5px `#EDE5F3`, shadow `0 18px 40px -18px rgba(76,46,110,.35)` |
| Panel (phone sheet, < 720) | `left:10px; right:10px; bottom:74px; top:auto; width:auto; max-height:58%` |
| Heading "Text" | 900 15px, margin-bottom 10 |
| Textarea | min-height 72, padding 10/12, border 1.5px `#EDE5F3`, radius 12, font 700 15px/21px Nunito, focus border `--pink` (draft: blue, D1) |
| Font select | 38 high, radius 12, 700 13px |
| Size box | 34 high, radius 10, input 800 14px, "px" 800 12px `#6B6283` |
| Segments (weight / align) | track bg `#F3ECF8`, padding 3, radius 13, gap 3; buttons 32 high, radius 10, 800 13px; on = white bg, shadow `0 2px 6px -2px rgba(76,46,110,.35)`, text `#E23C6E` (draft: blue, D1) |
| Italic toggle | 38×38, border 1.5px, radius 12, italic 900 17px Georgia; on = bg `#2D2445`, colour white |
| Swatches | 30×30 circles, border 2px `#E3D8EC` |
| Field labels | 800 13px; checkbox labels 700 12.5px `#6B6283` |
| Small colour inputs | 38×32, radius 10 |
| Dock (desktop) | bg `rgba(255,255,255,.92)`, radius 20, padding 6/8; Edit text pill 42 high, bg `#F3ECF8`, radius 14; icon buttons 42×42; separator 2×26 `#EDE5F3` |
| Dock (phone) | padding 4/6; pill 38 high; icon buttons 38×38 |

## Draft gaps seen while writing

Draft = `https://switchbg.com/combine-images` (v34, fabric.js). See the test run summary at the bottom.

<!-- GAPS -->
