# Board ("New board" blank page)

Tests: `tests/board.spec.mjs` (helpers `tests/helpers/board.mjs`). Screenshots: `scripts/capture-board.mjs`.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |

Line ranges (engine):

| Lines | What |
|---|---|
| L75-L76 | `boards = []` (`{id,x,y,w,h,bg,slides?,mm?}`), `selBoard` |
| L73 | colours: `PINK #FF5C8A`, `INK #2D2445`, `MINT #2BB894` |
| L837, L890-L891 | draw order: `drawBoards` first (under pictures), `drawBoardGuides` + `drawBoardSelection` on top |
| L930-L939 | `dot()` (corner handle) and `pill()` (side handle) |
| L950-L965 | `sideHandles` (only when the short side is ≥ 70 css px on screen), `handles`, `hitHandle` (tolerance 10 px mouse / 18 px coarse pointer) |
| L966 | `CURS` cursor map |
| L969-L985 | `snapMove` (boards are snap targets; tolerance 7 css px) |
| L987-L1010 | `snapResize` (boards are snap targets) |
| L1045 | touch on an empty canvas scrolls the page (no boards, no items) |
| L1071-L1072 | pointerdown on a handle of the selected board → `bresize` |
| L1107-L1113 | pointerdown on a board (body or 24 px title band) → select board, `bmove` with its kids |
| L1117 | pointerdown on empty canvas → deselect |
| L1165-L1172 | `bmove`: 3 px dead zone, snapMove of board + kids, Alt disables snap |
| L1174-L1182 | `bresize`: min 16, Shift on a corner keeps ratio, free otherwise |
| L1261 | sync after bmove/bresize |
| L1272-L1284 | `hoverCursor` |
| L1298-L1304 | `state()` → `'board'` when a board is selected and no item |
| L1392, L1420-L1424 | actions `fit`, `board-new`, `board-del`, `board-dup` |
| L1506-L1521 | board context menu |
| L1595-L1596 | canvas context menu: New board / New carousel board |
| L1756 | Shift+1 fits all (items + boards) |
| L2402-L2436 | board kinds (carousel / paper), `drawBoardGuides` |
| L2889-L3075 | `boardById`, `curBoard`, `newBoard`, `deleteBoard`, `duplicateBoard`, `boardKids`, `setBoardSize`, `paintBg`, `drawBoards`, `drawBoardSelection`, `hitBoard`, `placeOnBoard`, `renderBoard`, `exportBoard`, `syncBoardPanel`, presets |
| L751, L786 | download / copy actions route to `exportBoard` in board state |
| index.html L76 | rail button `data-act="board-new"` |
| index.html L169-L177 | dock group `data-for="board"` |
| index.html L314-L340 | panel section `data-for="board"` |

## States

All captured from pimg by `scripts/capture-board.mjs` at DPR 1, dark reference picture `fixtures/dark-800x1200.png` on the canvas.
Mouse viewport = 1440x900; the two others use touch.

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| board-selected | right after **New board**: white 1080 × 1080 board, accent frame, 4 dots + 4 pills, accent title, board dock, Board settings panel (≥ 721 px) | `img/board-selected-1440x900.png` | `img/board-selected-390x844.png` | `img/board-selected-844x390.png` |
| board-empty | board on the canvas, not selected: grey title, no frame, no handles, no board dock | `img/board-empty-1440x900.png` | `img/board-empty-390x844.png` | `img/board-empty-844x390.png` |
| board-with-image | after **Add pictures to the board**: picture centred at ≤ 80 % (10 % margin), the picture is selected | `img/board-with-image-1440x900.png` | `img/board-with-image-390x844.png` | `img/board-with-image-844x390.png` |
| board-resizing | bottom-right dot dragged up-left, pointer still down (mouse: hover over a dot shows `nwse-resize` first) | `img/board-resizing-1440x900.png` | `img/board-resizing-390x844.png` | `img/board-resizing-844x390.png` |
| board-dock | bottom toolbar of a selected board (clip of the dock strip) | `img/board-dock-1440x900.png` | `img/board-dock-390x844.png` | `img/board-dock-844x390.png` |
| board-settings | phone only: Board settings sheet opened from the dock | – | `img/board-settings-390x844.png` | – |
| board-menu | right-click / long-press on the board: context menu | `img/board-menu-1440x900.png` | `img/board-menu-390x844.png` | `img/board-menu-844x390.png` |
| board-duplicated | **Duplicate board** on a board with a picture: copy to the right, selected, view fits everything | `img/board-duplicated-1440x900.png` | `img/board-duplicated-390x844.png` | `img/board-duplicated-844x390.png` |

Deviation D1 applies to every state: where pimg draws pink (`#FF5C8A` frame/handle stroke, `#E23C6E` selected title, pink
Download pill, pink active swatch ring), the draft uses its brand blue. Everything else (sizes, grey `#8A80A3` title,
white fill, mint `#2BB894` snap guides) is 1:1. Tests accept pink **or** blue as the accent (`isAccent`).

## Controls

Tooltip column = pimg `title` (pimg moves it to `data-tip` and shows it in `.pc-tip` on hover). Widths: "≤ 720" = pimg phone
layout (`@media (max-width:720px)`), i.e. 390x844; 844x390 uses the wide layout.

| ID | Name | Where / order | Tooltip / text (exact) | Hidden at |
|---|---|---|---|---|
| BOARD-01 | New board | left rail, after **Nano Banana 3 AI**, before **Add text**; `data-act="board-new"`, `aria-label="New board"`, 22 px icon | `New board: a blank page of any size` | ≤ 720 while a picture/board is selected (`.pc[data-sel=one\|multi\|crop\|board] .pc-rail{display:none}`); tap the empty canvas first |
| BOARD-18a | Add pictures to the board | dock group `data-for="board"`, 1st | `Add pictures to the board` | – |
| BOARD-18b | Duplicate board | dock, 2nd | `Duplicate board (Ctrl+D)` | – |
| BOARD-18c | Delete board | dock, 3rd | `Delete board (Del)` | – |
| BOARD-18d | separator | dock, 4th (`.pc-sep--v`, 2 × 26 px) | – | – |
| BOARD-18e | Copy board | dock, 5th | `Copy board (Ctrl+C)` | – |
| BOARD-18f | Download board | dock, 6th, primary pill (`.pc-pill--go`) | text `Download board`; ≤ 720: icon + small `Save` | – |
| BOARD-18g | Board settings | dock, 7th (`.pc-show-s`) | `Board settings` | > 720 (panel is always open there) |
| BOARD-20a | Board size W / H | panel section `data-for="board"`, heading `Board size`; number inputs min 16 | labels `W`, `H`, `×` between | ≤ 720 until **Board settings** |
| BOARD-20b | Size presets | `select[aria-label="Board size presets"]`, first option | `Choose a size…` | as above |
| BOARD-20c | Background mode | sub-heading `Background`, segmented | `Color` `Pattern` `Gradient` `None` | as above |
| BOARD-21 | Background swatches | 30 px round | `White` `Black` `Pink` `Mint` `Butter` `Sky` + `Custom color` picker | as above |
| BOARD-20d | Pattern chips (mode Pattern) | | `Dots` `Grid` `Stripes` `Checkerboard` `Hearts`; `Second color` field | as above |
| BOARD-25 | Board context menu | right-click (mouse) / long-press (touch) on a selected board | head `Board · 1080 × 1080`; items `Copy board` [Ctrl+C], `Download board`, —, `Add pictures to the board…`, `Add text`, `Duplicate board` [Ctrl+D], —, `Delete board` [Del] (danger); every item has an icon (L1506-L1521) | – |
| BOARD-04 | Board title | canvas text above the top-left corner, 6 px gap | `Board · {w} × {h}` (800 weight, 12 px at any zoom); `#E23C6E` when selected, `#8A80A3` otherwise (L2973-L2979) | – |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| BOARD-02 | press **New board** (mouse click / tap) | new 1080 × 1080 white board, placed 80 world px right of everything (top aligned), selected, view fits it (zoom ≤ 100 %), toast `New board 1080 × 1080. Drop, paste or add pictures onto it.`; panel W/H = 1080 | L2893-L2904 |
| BOARD-03 | board selected | 2 px accent frame; corner **dots** r 6.5 px white fill, 2.5 px accent stroke; side **pills** 26 × 10 px (vertical on e/w) — side pills only when the board's short side is ≥ 70 px on screen | L2982-L2985, L930-L939, L950 |
| BOARD-04 | press empty canvas | board deselected: no frame/handles, title turns grey, board dock replaced by the default dock | L1117, L2976 |
| BOARD-05 | mouse hover over a handle of the selected board | cursor `nwse-resize` (nw/se), `nesw-resize` (ne/sw), `ns-resize` (n/s), `ew-resize` (e/w); inside the selected board `move`; over an unselected board no cursor; hand mode `grab`. Hit tolerance 10 px (mouse) / 18 px (coarse) | L1272-L1284, L961-L966 |
| BOARD-06 | drag a corner dot | free resize (no ratio lock), opposite corner fixed, min 16 × 16, panel W/H and title update live | L1072, L1174-L1182 |
| BOARD-07 | Shift + corner drag (desktop) | ratio kept | L1177 |
| BOARD-08 | drag a side pill | only that dimension changes | L1176 |
| BOARD-09 | press-drag the board's empty area | selects and moves the board (3 px dead zone), **no marquee, no pan**; snaps to other objects (7 px, mint guides), Alt disables snapping | L1107-L1113, L1165-L1172 |
| BOARD-10 | press-drag the title band (24 px above the board) | same as BOARD-09: the title is part of the board's hit area | L2987-L2994 |
| BOARD-11 | move a board | every item whose **centre** lies on the board moves with it | L1111, L2920-L2922 |
| BOARD-12 | dock **Add pictures to the board** (file chooser) | one picture: centred, scaled to fit inside a 10 % (of short side) margin, never upscaled; several: grid with 5 % margins; the added picture becomes selected | L2996-L3009, L307 |
| BOARD-13 | drag a picture and drop it on a board | it is on the board from then on (its centre is inside) and moves with it | L2920-L2922 |
| BOARD-14 | move / resize a picture on a board | mint (`#2BB894`) snap guides against the board's edges and centre lines and the other pictures (boards are snap targets in `snapMove` and `snapResize`) | L969-L1010 |
| BOARD-15 | **Duplicate board** / Ctrl+D / menu | deep copy placed `b.w + 80` to the right with copies of its pictures/text, the copy is selected (board frame, board dock, accent title), view fits everything | L2912-L2919 |
| BOARD-16 | **Delete board** / Del / Backspace / menu | board removed, toast `Board removed (the pictures on it stay). Undo with Ctrl+Z`; Ctrl+Z / Undo restores it. **pimg keeps the pictures; REG-090 (dong peng, 12-27) asks for the pictures on it to be deleted too** — recorded as `deviations.md` D7, tests follow REG-090 | L2905-L2910, L1740 |
| BOARD-17 | keyboard (desktop): Ctrl+D, Del, Ctrl+Z | duplicate / delete / undo as above | L1740, L1756 |
| BOARD-19 | New board on an otherwise empty canvas | the board is selected and gets its dock (the dock is hidden only when there are no items **and** no boards) | css `.pc[data-empty="1"] .pc-dock{display:none}`, L1332 |
| BOARD-20 | Board settings (panel ≥ 721 px, sheet ≤ 720 via dock button) | Board size W/H, presets, Background (Color/Pattern/Gradient/None), swatches, pattern chips, second colour, then Export section | index.html L314-L340, L3041-L3075 |
| BOARD-21 | press a swatch | board fill changes immediately; mode stays Color | L3047, L2963-L2971 |
| BOARD-22 | type a width + Enter | board width changes, height kept | L2923-L2928 |
| BOARD-23 | **Download board** | PNG `pimg-board-1080x1080.png` (draft: its own prefix, size suffix `board-1080x1080.png`), toast `Saved 1080 × 1080 PNG` | L3026-L3040 |
| BOARD-24 | **Copy board** / Ctrl+C | PNG of the board on the clipboard; browsers without ClipboardItem: toast `This browser cannot copy images. Use Download instead.` | L3030-L3033, L786 |
| BOARD-25 | right-click / long-press the board | board context menu (see Controls); press outside closes it | L1506-L1521 |
| BOARD-26 | touch | one finger on the board moves it; on a handle resizes (18 px tolerance); long-press opens the menu; ≤ 720 the rail hides while the board is selected | L961, css ≤ 720 |
| REG-085 | open the editor | zero console errors / failed requests | – |
| REG-097 | drag a board with a picture | no freeze. Headless Chromium has no GPU, so pimg itself logs a 70-110 ms long task per redraw at DPR 2; the test compares against pimg doing the same drag | – |

## Key CSS

From `t-combine-images.d337251b24f9.css` and computed styles (`out/board-css.json` from the capture script).

| Element | Values |
|---|---|
| Canvas colours | frame/handle stroke `#FF5C8A` (PINK, D1 → blue), selected title `#E23C6E` (D1 → blue), unselected title `#8A80A3`, handle fill `#fff`, snap guides `#2BB894`, board shadow `rgba(45,36,69,.14)` blur 20 offset-y 6 |
| Board title | `800 12px Nunito, ui-rounded, system-ui, sans-serif`, constant on-screen size, baseline 6 px above the board |
| Handles | frame 2 px; dot radius 6.5 px, stroke 2.5 px; pill 26 × 10 px radius 5, stroke 2.5 px |
| Dock (`.pc-dock`) | bottom 18 px, centred, min-height 58 px, padding 6px 8px, gap 4 px, radius 20 px, `rgba(255,255,255,.92)` + blur 12 px, 1.5 px `var(--line)` border. ≤ 720: bottom 12 px, min-height 50, padding 4px 6px, gap 2 |
| Dock button (`.pc-b`) | 42 × 42 min, radius 14, padding 0 10px, 22 px icon; ≤ 720: 38 × 38, padding 0 8px |
| Download pill (`.pc-pill--go`) | height 42, radius 14, padding 0 16px (board group: 0 11px), 800 14.5px, `linear-gradient(180deg,#DF3570,#D42A63)` (D1 → blue), white text; ≤ 720: 38 px, label replaced by `Save` 10.5px under the icon |
| Separator | 2 × 26 px, margin 0 3px (dock 0 1px) |
| Toast (`.pc-toast`) | ink `#2D2445` bg, white 800 14px, padding 11px 18px, radius 16; desktop bottom 78 px |
| Panel heading `.pc-h` | 900 15px, margin 0 0 10px |
| Segmented `.pc-seg` | padding 3, radius 13, `#F3ECF8`, gap 3 |
| Swatch `.pc-swb` | 30 × 30 round, 2 px `#E3D8EC` border |
| Tooltip `.pc-tip` | ink bg, white 800 13px, padding 7px 11px, radius 12, max-width 260 |

## Draft gaps seen while writing
