# Panel (right settings panel / phone bottom sheet)

Tests: `tests/panel.spec.mjs` (helpers `tests/helpers/panel.mjs`). Screenshots: `scripts/capture-panel.mjs`.
Merge-specific controls inside the panel (Gap, Border, Background …) are specced in [`merge.md`](merge.md); this file covers
the panel itself: tabs, header, sections, scroll, bottom action, sizes, phone sheet, the Edit tab and the Batch tab.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |
| `https://pimg.app/tc8i/23fb652dc553.css` | `1b4285bec137a4a477a42d898aea506c33cd57aebd1a1d62e23da108713f771a` |

Line ranges (engine; CSS rules are quoted by selector because the CSS file is one line):

| Lines | What |
|---|---|
| index.html L211-L215 | `<aside class="pc-panel" aria-label="Settings">`, `.pc-tabs[role=tablist]`: tab `data-tab=main` (label `data-k=tab1`), tab `data-tab=batch` (sliders icon + `Batch`) |
| index.html L216-L239 | section `data-for=one` (Edit tab for one picture) |
| index.html L240-L275 | section `data-for=multi` (merge settings, see merge.md) |
| index.html L342-L359 | section `data-for=out` (Export + Copy / Download) |
| index.html L360-L398 | section `data-for=batch` (Batch tab), `.pc-addmenu` with 7 step types, `.pc-run` |
| index.html L400-L414 | `.pc-res` "Done!" result popup of a batch run |
| L1298-L1304 | `state()` → `none / one / multi / text / board / crop` (drives `data-sel` and which sections show) |
| L1324 | tab 1 label: `Merge` in multi state, `Edit` otherwise |
| L1326, L1921-L1931 | `renderB()` refreshes the Batch tab (`Batch N pictures`, `Process N pictures`) |
| L1353 | the phone sheet (`.is-sheet`) closes when the selection becomes `none` or `crop` |
| L1411 | dock action `panel` toggles `.is-sheet` (opens / closes the phone sheet) |
| L1873-L1884 | `BSTEPS` (7 step types and their defaults), `RATIOS`, default `B.steps = [Resize longest 1080]`, saved in `localStorage['pimg-batch']` |
| L1895-L1920 | `stepHTML()` step card: number, title, ↑ / ↓ / × (`Move up` / `Move down` / `Remove step`), per-type fields; Crop step has **Adjust each picture** |
| L1932-L1951 | step field change / move / remove / Add step menu handler (one `join` step at most) |
| L2053-L2091 | `runBatch()` (local, free: canvas resize/crop/encode), then `showResults()` |
| L2092-L2108 | `showResults()`: `.pc-res` popup "Done!", list of files, Download ZIP / One by one / Put on canvas / Adjust framing |
| L2148-L2153 | tab click handler, Add step toggle (`m.hidden = !m.hidden`, menu scrolled into view) |
| L2180-L2230 | `framable()`, `framing()`: dialog **Adjust each picture**, one frame + zoom slider per selected picture |
| L2327-L2331, L3154 | `openBatch()` (dock **Batch**): switches to the Batch tab, opens the sheet below 720 px |
| css `.pc-panel{…}` | `position:absolute; right:16px; top:76px; width:272px; max-height:calc(100% - 172px); overflow:auto; padding:14px; background:rgba(255,255,255,.95); backdrop-filter:blur(12px); border:1.5px solid #EDE5F3; border-radius:22px; box-shadow:0 18px 40px -18px rgba(76,46,110,.35); scrollbar-width:thin` |
| css `.pc[data-sel=one] .pc-panel,.pc[data-sel=multi] .pc-panel{display:block}` | panel shows for one / multi (and board / text, see board.md / text.md) |
| css `@media (max-width:720px){.pc-panel{display:none!important;left:10px;right:10px;width:auto;top:auto;bottom:74px;max-height:58%}` | phone sheet geometry; shown only with `.pc.is-sheet` |
| css `.pc-tabs{…}`, `.pc-tabs button{…}`, `.pc-tabs button.is-on{…}` | tab strip |
| css `.pc-sec{padding-bottom:12px;margin-bottom:12px;border-bottom:1.5px dashed var(--line)}`, `.pc-sec--out{border:0;margin:0;padding:0}` | section divider (dashed line, no box) |
| css `.pc[data-tab=batch] .pc-panel .pc-sec{display:none!important}` … | Batch tab hides every other section |

## States

Captured from pimg by `scripts/capture-panel.mjs` at DPR 1 with `dark-800x1200` + `mid-900x900` selected (Side by side), unless noted.
1440x900 uses the mouse; the other two use touch. 390x844 is pimg's phone layout (≤ 720 px), so the panel is a bottom sheet
opened with the dock's **Merge settings** button; 844x390 is the wide layout (panel always open, only 218 px of it fits).

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| merge-tab | panel in merge state, Merge tab on | `img/panel-merge-tab-1440x900.png` | `img/panel-merge-tab-390x844.png` | `img/panel-merge-tab-844x390.png` |
| scrolled-end | same, panel scrolled to the end (Copy / Download at the bottom) | `img/panel-scrolled-end-1440x900.png` | `img/panel-scrolled-end-390x844.png` | `img/panel-scrolled-end-844x390.png` |
| batch-tab | Batch tab: recipes, default Resize step, Save as, Process 2 pictures | `img/panel-batch-tab-1440x900.png` | `img/panel-batch-tab-390x844.png` | `img/panel-batch-tab-844x390.png` |
| addstep-menu | **+ Add step** pressed: 7 step types | `img/panel-addstep-menu-1440x900.png` | `img/panel-addstep-menu-390x844.png` | `img/panel-addstep-menu-844x390.png` |
| adjust-each | Crop step → **Adjust each picture** dialog | `img/panel-adjust-each-1440x900.png` | `img/panel-adjust-each-390x844.png` | `img/panel-adjust-each-844x390.png` |
| process-popup | **Process 2 pictures** (local, free) → "Done!" popup | `img/panel-process-popup-1440x900.png` | `img/panel-process-popup-390x844.png` | `img/panel-process-popup-844x390.png` |
| edit-tab | one picture selected (dark): Edit tab | `img/panel-edit-tab-1440x900.png` | `img/panel-edit-tab-390x844.png` | `img/panel-edit-tab-844x390.png` |
| sheet-closed | phone only: merge state right after Side by side, sheet still closed, **Merge settings** at the dock's right end | – | `img/panel-sheet-closed-390x844.png` | – |

Deviation D1: pimg's pink active tab text (`#E23C6E`), pink slider thumbs (`#FF5C8A`), pink primary buttons
(`.pc-pill--go`, gradient `#DF3570 → #D42A63`) and pink active swatch ring are **blue** on the draft. Tests accept pink or blue.

## Controls

Tooltip = pimg `title` (pimg moves it to `data-tip`). "≤ 720" = 390x844.

| ID | Name | Where / order | Text / tooltip (exact) | Hidden at |
|---|---|---|---|---|
| PANEL-01 | Tab 1 | `.pc-tabs` 1st | `Merge` (2+ pictures) / `Edit` (one picture) (L1324) | text and board states (`.pc[data-sel=text] .pc-tabs`, `.pc[data-sel=board] .pc-tabs{display:none}`) |
| PANEL-01 | Tab 2 | `.pc-tabs` 2nd, 16 px sliders icon + label | `Batch` | as above |
| PANEL-03 | Header | the tab strip, first thing in the panel; nothing (hint, button, "Layout" panel) above it | – | – |
| PANEL-04 | Section divider | bottom of each `.pc-sec`: 1.5 px dashed `#EDE5F3`, 12 px padding + 12 px margin; the Export section has none | – | – |
| PANEL-06 | Copy | Export section, last row, left half (`.pc-acts .pc-pill`) | `Copy` | – |
| PANEL-06 | Download | Export section, last row, right half, primary (`.pc-pill--go`) | `Download` (≤ 720 the dock pill reads `Save`) | – |
| PANEL-08 | Merge settings (dock) | multi dock group, last (`.pc-show-s`) | title `Merge settings`, aria `Merge settings`; one picture: `Size and export settings` / aria `Settings` | > 720 |
| PANEL-10 | Image size | Edit tab: `Image size` heading, W input, lock button, H input | lock title `Keep proportions` | – |
| PANEL-10 | Size chips | `25%` `50%` `75%` `100%` `200%` | – | – |
| PANEL-10 | Original line | `.pc-meta` | `Original 800 × 1200` (+ ` · cropped W × H`) | – |
| PANEL-10 | Opacity | range 5–100, step 1, value 100, output `100%` | `Opacity` | – |
| PANEL-10 | Split into pieces | sub-heading + chips `2 across` `2 down` `2×2` `3×3` | titles `2 pieces side by side`, `2 pieces stacked`, `2 × 2 grid`, `3 × 3 grid` | – |
| PANEL-11 | Batch heading | `Batch` + span `N pictures` | – | – |
| PANEL-11 | Recipes | `1. Pick a recipe`, 7 cards (bold title + small line) | `Compress for the web` / `WebP, longest side 1920 px`; `Under 200 KB` / `JPG, at most 200 KB each`; `Instagram square` / `1080 × 1080, JPG`; `Same width` / `Every picture 1080 px wide`; `Convert to JPG` / `Any format to JPG`; `White border` / `40 px white frame`; `Trim transparent edges` / `For logos and cut-outs, PNG` | – |
| PANEL-11 | Steps | `2. Adjust the steps (optional)`, meta `Every selected picture goes through these steps, in order.`; default step `Resize` (Longest side 1080 px, `Also enlarge smaller pictures` unchecked) | – | – |
| PANEL-12 | + Add step | dashed full-width pill | `+ Add step` | – |
| PANEL-12 | Add step menu | 7 rows, icon + label, in this order | `Trim transparent edges`, `Crop to ratio or size`, `Resize`, `Rotate`, `Flip`, `Add border`, `Combine every few pictures` | – |
| PANEL-13 | Step card buttons | number badge, title, `↑` `↓` `×` | aria `Move up` (disabled on first), `Move down` (disabled on last), `Remove step` | – |
| PANEL-14 | Adjust each picture | inside a Crop step (only before a Combine step) | `Adjust each picture` | – |
| PANEL-11 | Save as | `3. Save as`, segmented `Same` `JPG` `WebP` `PNG`; `Quality` 30–100 (82); `Compress to at most` number + `KB` (placeholder `no limit`); `File name` (`[name]`), meta `Use [name], [n] (number), [w] and [h] (size).` | Quality / KB rows hidden when PNG | – |
| PANEL-15 | Process | full-width primary, 46 px | `Process N pictures` (`Process 1 picture`) | – |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| PANEL-01 | select 2+ pictures / one picture | tabs read `Merge` + `Batch` / `Edit` + `Batch`; no other tab, no hint or button above the tabs (REG-005) | L1324, index L212-L215 |
| PANEL-02 | press a tab (mouse / tap) | `data-tab` switches; Batch hides every other section, tab 1 shows them again; active tab: white background, accent text, shadow | L2149, css `.pc[data-tab=batch]…` |
| PANEL-03 | scroll the panel (wheel / swipe) | **REG-001 (dong peng override):** the tab strip stays pinned at the top with an opaque background and top padding, nothing of the scrolled content shows above or behind it. pimg itself has **no** sticky header: `.pc-tabs` scrolls away with the content (measured: tab top 227 px above the panel top after a 240 px scroll). dong peng asked for this 7 times and on 12-27 specified "keep pimg's tab design, only give the header area (top + tabs) a background so content never shows". The test asserts the regression, so it fails on pimg by design | css `.pc-tabs`; feedback 01a2b10c / 01a2b681 |
| PANEL-04 | look at the sections | sections separated only by the 1.5 px dashed divider line, no boxed borders (REG-002); non-clickable info rows (`.pc-meta`, `Output: …`, hints) have no border (REG-043) | css `.pc-sec`, `.pc-meta` |
| PANEL-05 | look at icons | every icon belongs to a labelled control (tab, lock, Copy, Download, menu rows, Process); no stray black icon (REG-044) | index L211-L398 |
| PANEL-06 | scroll the panel to the end | Copy / Download row is the last thing, fully visible, ≤ 30 px from the panel bottom (14 px padding), covering nothing (REG-014). pimg's button is not sticky (it scrolls with the content); a sticky button is allowed by dong peng only if it never covers content | css `.pc-acts` |
| PANEL-06b | any scroll position | no button is clipped (text overflow or outside the panel / viewport) (REG-092) | – |
| PANEL-07 | open at each width | ≥ 721 px: 272 × ≤ (editor − 172) px card, 16 px from the right, top 76 px. ≤ 720 px: sheet 10 px from both edges, bottom 74 px (above the dock), max height 58 % of the editor, 14 px inner padding (REG-006) | css `.pc-panel`, media 720 |
| PANEL-08 | phone: select pictures, press dock **Merge settings** | the sheet stays closed after selecting / picking a layout; opens only from the dock button; the same button closes it; deselecting closes it. ≥ 721 px the panel is always open and there is no such button | L1353, L1411, css `.pc-show-s` |
| PANEL-09 | swipe / wheel inside the panel (not at its end) | only the panel scrolls (page `scrollY` unchanged); section titles move exactly with their content, nothing inside the panel is sticky or fixed (REG-091). Note: pimg has no `overscroll-behavior`, so a desktop wheel **past the end** chains to the page (measured on pimg and on the draft); on the phone sheet a swipe never moved the page | css `.pc-panel` |
| PANEL-10 | select one picture | Edit tab with Image size / chips / original size / Opacity / Split into pieces / Export | index L216-L239 |
| PANEL-11 | Batch tab | content as in Controls; `Process N pictures` counts the selection | L1921-L1931 |
| PANEL-12 | press **+ Add step**, then a row | menu toggles open below the button (scrolled into view); picking a row appends that step with defaults and closes the menu; a second **Combine every few pictures** is ignored (REG-057: all 7 types, not only Resize) | L1945-L1951, L2153 |
| PANEL-13 | ↑ / ↓ / × on a step card | reorder / remove; ↑ disabled on the first card, ↓ on the last; no steps → meta `No steps yet: pictures are only converted / compressed.` | L1940-L1944, L1922 |
| PANEL-14 | Crop step → **Adjust each picture** | dialog `Adjust each picture`, text `Drag the frame to choose which part each picture keeps. Use the slider to zoom in.`, buttons `Keep the middle` / `Keep the top` / `Keep the bottom`, one frame + zoom slider (100–300) per selected picture, **Done** closes (REG-025) | L2181-L2230 |
| PANEL-15 | **Process N pictures** | runs locally (free; no upload), button disabled while running, then a centred popup "Done!" over the canvas with the file list and Download ZIP / One by one / Put on canvas, closed by ×, a click on the backdrop or **Close** — never a list appended inside the panel (REG-019). Tests press it only with Resize + Crop steps and close the popup | L2053-L2108, L2125-L2140 |

## Key CSS

Measured on pimg (computed style, DPR 1, `out/panel-css.json` from the capture script) and the source CSS.

| Element | Values |
|---|---|
| panel | 272 × max `calc(100% - 172px)` (728 px at 1440x900), right 16, top 76, padding 14 (computed borders: 1.5 px source → 1 px at DPR 1), bg `rgba(255,255,255,.95)` + blur 12, border 1.5 px `#EDE5F3`, radius 22, shadow `0 18px 40px -18px rgba(76,46,110,.35)` |
| phone sheet | left/right 10, bottom 74, `max-height:58%` (≈ 490 px at 390x844), same padding / border / radius |
| tabs | flex, gap 4, padding 3, margin `-2px 0 12px`, radius 14, bg `#F3ECF8`; button height 34, radius 11, font 900 13.5 px Nunito, icon 16 px; active: bg `#fff`, color `#E23C6E` (D1 → blue), shadow `0 2px 6px -2px rgba(76,46,110,.35)` |
| section | padding-bottom 12, margin-bottom 12, `border-bottom:1.5px dashed #EDE5F3`; heading `.pc-h` 15 px / 900, count span 13 px / 700 `#6B6283`; sub-heading 13 px, margin-top 14 |
| field label | `.pc-field>span` 13 px / 800, flex space-between, value `output` 700 `#6B6283`; field margin-top 12 |
| range | height 24, track 8 px `#F0E7F6` radius 8, thumb 22 px white with 3 px `#FF5C8A` ring (D1 → blue) |
| select | height 38, padding 0 10, border 1.5 `#EDE5F3`, radius 12, font 700 13 px |
| segmented | padding 3, radius 13, bg `#F3ECF8`, gap 3; button height 32, radius 10, 800 13 px; on: white, accent text |
| meta / info row | 12.5 px / 700 `#6B6283`, no border |
| Copy / Download | `.pc-acts` margin-top 12, two pills flex 1, height 42, radius 14, 800 14.5 px; Download = primary gradient (D1 → blue) |
| batch recipe | `.pc-rcp` card 118 × 79 (two per row), border 1.5 `#EDE5F3`, radius 12, padding `7px 10px`, bold title + small line; step card `.pc-bstep` border 1.5 `#EDE5F3`, radius 14, padding `8px 10px 10px`, number badge 22 px `#FFE3EA`/`#E23C6E`, buttons 24 px `#F6F0FA` |
| + Add step | full width, height 38, `border:1.5px dashed #E2D3EC`, white; menu: absolute under the button, padding 5, radius 14, rows 36 px 700 13.5 px, hover `#FFE3EA` |
| Process | `.pc-run` full width, height 46, margin-top 12 |

## Draft gaps seen while writing

Measured on production v34 (`https://switchbg.com/combine-images`), DPR 1:

- REG-001: the draft's tab strip (`.cv-tabshead`) is `position:static` like pimg's, so it scrolls away (tab top −111 px at 1440 after 200 px).
- Phone 390x844: the sheet spans the full width (x 0, width 390, top-only radius 16) instead of 10 px side margins and radius 22; it opens by itself on **Select all** (pimg opens it only from the dock button), and the dock button then closes it.
- The panel has no border (pimg: 1.5 px `#EDE5F3`), padding `12px 14px 14px 16px` instead of 14 px.
- Batch tab heading reads `Batch` without the `N pictures` count.
- Merge section has an extra **Border color** row (not in pimg; pimg's border takes the Background colour) — see merge.md.
- Desktop wheel past the end of the panel scrolls the page (same as pimg).
- Adjust each: the lock button title is `Lock width to height ratio` (pimg `Keep proportions`).
- Recipe rows: the ↑ button of the first step and the ↓ button of the last step are not disabled (pimg disables them).
- Phone: after a tap the `Add images (drag & drop or Ctrl+V works too)` tooltip can stay over the dock and cover its buttons.
