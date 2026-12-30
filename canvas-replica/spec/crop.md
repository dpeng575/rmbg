# Crop / Rotate-to-Fit (CROP)

Crop **entry, exit and the ratio bar** copy pimg.app. The crop **tool itself** (rotate slider, zoom slider,
rotate-to-fit, reset, crop box limits, cursors) copies **imglarger.com/cn/features/crop-image**, per
`deviations.md` D3. imglarger's cropper is the Pintura editor. Tests: `tests/crop.spec.mjs` (helpers in
`tests/helpers/crop.mjs`). Screenshots: `node scripts/capture-crop.mjs`.

## Source

**pimg.app** (entry / exit / ratio bar). Engine `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js`,
sha256 `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` (line numbers: see `spec/README.md`).

| Lines | What |
|---|---|
| L627-637 | `startCrop()`: needs exactly one selected picture (text → opens text editing instead); ratio resets to Free; fits the **whole** picture into view (`fit(…, 4)`) |
| L643-654 | `applyCrop()`: one undo step; toast `Cropped to W × H` (or `<preset>: W × H`) |
| L655 | `cancelCrop()`: drops the crop, nothing changes |
| L656-672 | `setCropRatio(v)`: biggest rect of that ratio **centred on the current crop and inside the image**. It never grows past the image, so switching ratios can never multiply the size |
| L1299, L1353 | dock state `crop`: the bottom dock shows only the crop group; the phone sheet closes |
| L1364, L1394-1396 | dock actions `crop`, `crop-apply`, `crop-cancel`; ratio chips by `data-ratio` |
| L1528, L1544 | context menu while cropping: *Aspect ratio* submenu; image menu *Crop* (key `C`) |
| index.html L188-203 | crop dock group: `Ratio` hint (hidden on small widths, `pc-hide-s`), chips Free / 1:1 / 4:3 / 16:9 / 9:16 / 3:2 / 4:5, *Sizes* button, vertical separator, Cancel (Esc), green Apply pill |

**imglarger.com** (the tool). Loaded lazily after an image is chosen:

| File | sha256 |
|---|---|
| `https://imglarger.com/_next/static/chunks/3atk823gvjgmj.js` (Pintura editor) | `a8b8e4b0736ba5e5dc48e8aea3636a2aa7be807df6cb880a3fcd8b5188b09614` |
| `https://imglarger.com/_next/static/chunks/00nft3606o6cn.js` (crop page wrapper) | `7b13167a4048c7a05d5023e6e08917350a6d87a5f6cadbb4187eafbc4d0ef259` |
| `https://imglarger.com/_next/static/chunks/2-xv0efvqiwgy.css` (Pintura styles) | `cd8a8db91bbd3348a0f05a8da14f8ee3f4a84b61e4c543b0909c88669826b410` |

Uploading on imglarger stays in the browser (`blob:` URLs, no network upload). The capture and tests never press
Save, Download, or any AI / enhance button.

## States

pimg screenshots show entry; imglarger screenshots show the tool.

| State | What is on screen | 1440×900 | 390×844 | 844×390 |
|---|---|---|---|---|
| pimg-entered | pimg crop mode: whole picture fitted, crop box = picture, crop dock group | `crop-pimg-entered-1440x900.png` | `crop-pimg-entered-390x844.png` | `crop-pimg-entered-844x390.png` |
| entered | imglarger crop dialog right after the upload: crop box = image, Rotate tab active, value `0°` | `crop-entered-1440x900.png` | `crop-entered-390x844.png` | `crop-entered-844x390.png` |
| rotated-15deg | rotate slider at 15°: image turned about its centre and zoomed so the box has no empty corners | `crop-rotated-15deg-1440x900.png` | `crop-rotated-15deg-390x844.png` | `crop-rotated-15deg-844x390.png` |
| zoomed | Zoom tab, value above the rotation minimum | `crop-zoomed-1440x900.png` | `crop-zoomed-390x844.png` | `crop-zoomed-844x390.png` |
| zoom-limit | Zoom at its lower limit after a rotation: that side of the ruler is greyed | `crop-zoom-limit-1440x900.png` | `crop-zoom-limit-390x844.png` | — |
| ratio-1x1 | pimg ratio 1:1 | `crop-ratio-1x1-1440x900.png` | `crop-ratio-1x1-390x844.png` | — |
| dark-image | dark picture: guides, handles and ruler still read clearly | `crop-dark-image-1440x900.png` | `crop-dark-image-390x844.png` | — |

## Controls

Entry and the ratio bar come from pimg (P). Tool controls come from imglarger (IL), with English labels on our side (D5).

| ID | Control | Order | Title / label (reference) | Hidden at |
|---|---|---|---|---|
| CROP-C1 | Dock **Crop** button (one-image group) | in the image dock group | `Crop (C)` (P) | — |
| CROP-C2 | `Ratio` hint | 1st in the crop bar | `Ratio`, same size/weight as the other dock hints (P) | small widths (`pc-hide-s`) |
| CROP-C3 | Ratio chips | 2nd | Free, 1:1, 4:3, 16:9, 9:16, 3:2, 4:5. pimg has **no 3:4 chip** in the dock (P) | — |
| CROP-C4 | Sizes button | 3rd | `Sizes for social media, photos and print` (P) | — |
| CROP-C5 | Vertical separator | 4th | vertically centred on the chips (P) | — |
| CROP-C6 | Cancel | 5th | `Cancel (Esc)` (P) | — |
| CROP-C7 | Apply pill (green) | 6th | `Apply crop (Enter)` (draft title; pimg pill shows a check + "Done") | — |
| CROP-C8 | Reset (clock icon, top-left of the stage) | — | `Revert` (IL title 还原) — back to the original in one click | — |
| CROP-C9 | Undo / Redo | top centre | `Undo` / `Redo` (IL 撤销 / 重做) | — |
| CROP-C10 | Rotate left 90° / Flip horizontal | under undo/redo | `Rotate left` / `Flip horizontal` (IL 向左旋转 / 水平翻转) | — |
| CROP-C11 | **Rotate** ruler | under the crop box | value label `N°`, range −45…45, tab labelled `Rotate` (IL 旋转) | — |
| CROP-C12 | **Zoom** ruler | same place, second tab | value label `N%`, tab labelled `Zoom` (IL 缩放) | — |

## Interactions

| ID | Trigger | Expected | Ref |
|---|---|---|---|
| CROP-01 | select one picture → dock Crop (tap / click), or key `C` | crop mode; the whole picture is fitted into view; the **selected-image toolbar is hidden** while cropping | P L627-637, L1299 · REG-056 |
| CROP-02 | Cancel / Esc · Apply / Enter | Cancel changes nothing; Apply crops with one undo step and a toast | P L643-655 |
| CROP-03 | press ratio chips in any order | box = biggest rect of that ratio inside the image, centred on the current box; the size pill never grows past the image; choosing the same ratio again gives the same numbers | P L656-672 · REG-048 |
| CROP-04 | look at the crop bar | `Ratio` label styled like pimg's hint; no extra `W × H` number in the bar; separator centred on the chips | P index L188-203 · REG-048 |
| CROP-05 | ratio 1:1 | square box | P |
| CROP-06 | hover the box handles (mouse) | corners `nwse-resize` / `nesw-resize`, sides `ns-resize` / `ew-resize` (never `move`) | IL handle cursors · REG-022 |
| CROP-07 | drag a corner far outside the image | the box stops at the image edge, in every direction, at every zoom | IL · REG-095 |
| CROP-08 | drag on the canvas **outside** the box | the canvas pans (hand); no marquee appears; crop mode stays on | P (pan in crop) · REG-054 |
| CROP-09 | pan while cropping | box, size pill and rulers move with the picture | REG-087 |
| CROP-10 | look at the rulers (all widths) | both rulers visible, inside the viewport, **labelled** (Rotate / Zoom), never drawn on top of the image | IL tabs · REG-047, REG-082 |
| CROP-11 | drag the rotate ruler | the angle changes **smoothly**: whole degrees, about 2° per 10 px, monotonic, no jumps. The thumb stays under the pointer. dong peng accepted a thumb-follows-pointer ruler instead of Pintura's moving ruler (12-28), provided the thumb never leaves the track | IL (2°, 4°, 7°, 9°… per 10 px) · REG-073 |
| CROP-12 | drag either thumb past the ends | the thumb stops at the track ends (left end included); rotation clamps at ±45° | IL range · REG-093 |
| CROP-13 | rotate to 15° | the picture turns about its **centre** and zooms just enough that the box has **no empty corners** (rotate-to-fit: scale = `(w·|cos θ| + h·|sin θ|)/w` vs `(w·|sin θ| + h·|cos θ|)/h`, larger wins); no jitter | IL · REG-055, REG-074 |
| CROP-14 | after a rotation, open Zoom | the zoom value has risen with the rotation; the user can zoom further in and back down to that minimum but **not below it** (corners stay covered) | IL (45° → minimum 43%, can't go lower, max 100%) · REG-075, REG-082 |
| CROP-15 | zoom at a limit | that side of the ruler shows the disabled style | IL · REG-082 |
| CROP-16 | press Reset | rotation 0°, zoom back to its start, box = whole image, in one click | IL 还原 · REG-076 |
| CROP-17 | move the crop area, then zoom | zoom still keeps the box inside the picture; ratio kept | REG-094 |
| CROP-18 | dark picture | guide lines, handles and rulers contrast with the picture (IL draws black handles on a white-dimmed backdrop; our guides must adapt or use a dual stroke) | IL · REG-010, REG-086 |
| CROP-19 | phone / landscape | the crop bar is no taller than pimg's (88 px at 390×844), inside the screen, below the picture, with no horizontal scrollbar; the angle / zoom numbers are fully visible | P · REG-084, REG-096 |
| CROP-20 | crop tool buttons | legible 18–24 px icons with English titles | REG-083 |

## Key CSS

| Element | Reference value |
|---|---|
| pimg crop dock group | same dock styles as the image group; chips 34 px high, 13–14 px / 600, active chip = brand fill (blue on ours, D1) |
| pimg Apply pill | green `pc-pill--go`, 42 px high, 22 px check icon |
| pimg crop bar height | 88 px at 390×844 (chips wrap to two rows; the `Ratio` hint is hidden) |
| IL rotate/zoom value label | 12 px, weight 450, `rgba(0,0,0,.9)` |
| IL tab (Rotate / Zoom) | 16 px, 28 px high, fully rounded, active background `rgba(0,0,0,.15)` |
| IL ruler | 384 × 56 px under the box at 1440×900; dots every 10 px, larger dot every 5th; centre pin |
| IL crop handles | black 18 px discs at the corners; 1 px black box outline; outside the box the image is dimmed with white |

## Draft gaps seen while writing (production v34, 2026-12-30; not fixed here)

- At 390×844 the rotate ruler (`#cv-rotruler` x 387–707) and the tool row (`#cv-croptools` x 344–580) sit **outside the screen**.
- At 390×844 the crop bar is 225 px tall (pimg 88 px).
- The draft has a 3:4 ratio chip that pimg's crop bar does not have, and its `data-ratio` for Free is `0` (pimg `free`).
- The rotate thumb moves about half as far as the pointer, so it does not stay under the finger or mouse (REG-073).
- The rotate ruler is hard to see over a dark picture (REG-086).
