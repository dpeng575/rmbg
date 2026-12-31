# AI (Nano Banana 3 panel and dialog, one-click cutout, command box, "New" badge)

Tests: `tests/ai.spec.mjs` (helpers `tests/helpers/ai.mjs`). Screenshots: `scripts/capture-ai.mjs`.

**No test and no capture ever presses Generate, Cut out (AI), Split into layers, Upscale, Go/Make the change, the
command box's Nano Banana fallback, or anything that spends credits, on any site.** Opening panels, switching modes,
typing without submitting, and running *local* command-box commands are fine. The one exception is the D2 local
cutout (in-browser model, free), which runs once, on the draft, on the desktop project only.

## Source

| File | sha256 |
|---|---|
| `https://pimg.app/tc8i/t-combine-images.b7bfdfd6ce06.js` | `a2c7d7caa9353d6027700a9c88d4a69a6c0f89902f1c598962dca5084d257143` |
| `https://pimg.app/tc8i/t-combine-images.d337251b24f9.css` | `9f42b152733d370be7ed8ef03f3962515e89987b4f4f27e57f72341f5e6a6577` |

Line ranges (engine; identical in the commented 12-29 build):

| Lines | What |
|---|---|
| L1407-L1408 | actions: `ai` (dock AI button) → `aiOpen('cutout')`; `ai-any` (rail AI button) → `aiAny()` |
| L1542, L3230-L3233 | image menu row **Nano Banana 3 AI** › `Cut out`, `Split into layers`, `Edit with words…`, `Upscale to 4K` → `aiOpen(mode)`; only for exactly one non-text picture |
| L3223-L3228 | `AI_MODES` (label, icon, button text, note) |
| L3229 | `aiReady()`: AI exists only when the site's AI bridge is loaded; otherwise `aiOpen` shows the toast `Nano Banana 3 works on pimg.app (online). Everything else works here too.` |
| L3246-L3257 | `aiErr()` error texts (free quota used, content blocked, sign in, out of credits, region, busy, bad input) |
| L3259-L3314 | `aiOpen(mode)`: the per-picture **AI dialog** (`dialog('Nano Banana 3 AI')` + `.pc-dlg-in--ai`): mode buttons, note, picture preview (max 560 × 300), `What to cut out` input (max 120) / `Describe the change` textarea (max 300), area drag for edit, privacy line, primary button, status line `Free uses left today: {n}` or `{c} credits`, share line |
| L3318-L3388 | `aiJob()`: background job card `.pc-ai-job` in `.pc-ai-jobs` (thumbnail 44 px with shine, title = button text, `Nano Banana 3 is working… {s} s · Keep working, the result will appear on the canvas.`), auto-retry 4/10/20 s on busy codes, `Done!` / error states, `Show`, `×`, `Try again`, `Sign in with Google`, `See plans` |
| L3390-L3415 | `aiPlace()`: results placed **to the right of the original** (`x = it.x + it.w + max(40, 8 % of it.w)`, same top), same on-screen width; layers in a row; view fits them only if the visitor did not touch the canvas meanwhile; toasts (≥ 720 px) |
| L3424-L3456 | discoverability: `aiAfterAdd`, `aiAny()` (rail: toggles the **panel** when AI is ready; without AI: newest/selected picture → dialog), empty-canvas AI row, **"New" badge** (`.pc-ai-b.is-new`, `data-new="New"`) until the first open, `localStorage['pimg-ai-seen']='1'` (`aiSeen()`) |
| L3613-L3790 | `GEN*`: the **Nano Banana 3 panel** (`genOpen`, `genClose`, `genBuild`, `genShow`, `genQuota`, `genRun`, `genArrive`) |
| L3786-L4048 | command box: `CMD_DOC`/`CMD_EDIT`/`cmdForgery`, `cmdNorm`, `CMD_RX`, `CMD_RATIOS`, `cmdNth`, `cmdParse`, `cmdLabel`, `cmdTargets`, `cmdPick`, `cmdRun`, box wiring (L4012-L4048) |
| index.html L75 | rail button `.pc-b.pc-ai-b.pc-ai-rail[data-act=ai-any]`, label `AI` |
| index.html L128-L133 | command box `.pc-cmd` |
| index.html L140 | dock button `.pc-b.pc-ai-b[data-act=ai]` (selected-picture group, 1st) |
| css rules 505-529, 544-577, 594-703 | AI button, dialog, badge, job cards, panel, yellow theme override, command box |

## States

Captured from pimg by `scripts/capture-ai.mjs` at DPR 1 with `fixtures/light-1200x800.png` (and the dark one for the
command box). Desktop uses the mouse, the two others touch.

| State | What | 1440x900 | 390x844 | 844x390 |
|---|---|---|---|---|
| ai-badge | rail AI button with the pulsing **New** badge (fresh browser, AI never opened) | `img/ai-badge-1440x900.png` | `img/ai-badge-390x844.png` | `img/ai-badge-844x390.png` |
| ai-panel | rail AI → Nano Banana 3 panel (right card ≥ 721 px, bottom sheet ≤ 720 px), mode *Make or edit* | `img/ai-panel-1440x900.png` | `img/ai-panel-390x844.png` | `img/ai-panel-844x390.png` |
| ai-panel-selected | picture selected → rail AI: panel with that picture as the one reference thumbnail (≤ 720 px the rail is hidden while a picture is selected, so there is no phone state; phones use ai-dialog) | `img/ai-panel-selected-1440x900.png` | – | `img/ai-panel-selected-844x390.png` |
| ai-panel-cutout | panel, mode *Cut out* (one photo, optional "what to cut out" field) | `img/ai-panel-cutout-1440x900.png` | `img/ai-panel-cutout-390x844.png` | – |
| ai-dialog | picture selected → dock **AI**: per-picture dialog, mode *Cut out*, the picture in the preview | `img/ai-dialog-1440x900.png` | `img/ai-dialog-390x844.png` | `img/ai-dialog-844x390.png` |
| ai-dialog-edit | dialog switched to *Edit with words* (textarea, area hint) | `img/ai-dialog-edit-1440x900.png` | `img/ai-dialog-edit-390x844.png` | – |
| ai-cmd-plan | command box with `stack` typed: the "what it understood" bubble above it | `img/ai-cmd-plan-1440x900.png` | `img/ai-cmd-plan-390x844.png` | `img/ai-cmd-plan-844x390.png` |
| ai-cmd-miss | command box with an unreadable line: grey bubble offering Nano Banana 3 (not submitted) | `img/ai-cmd-miss-1440x900.png` | `img/ai-cmd-miss-390x844.png` | – |
| ai-cmd-done | after Enter on `stack`: pictures stacked, green toast `Done: Stack. Ctrl+Z undoes it.` | `img/ai-cmd-done-1440x900.png` | `img/ai-cmd-done-390x844.png` | – |

The job card ("processing" overlay) and placed results cannot be captured without running a generation; they are
specced from source/CSS only (AI-20, AI-21).

D1 (blue instead of pink) applies only to brand-pink accents here (the dialog's active mode chip `#FFE3EA/#D92D66`,
the panel logo gradient's pink end in the base theme). The AI surfaces themselves use pimg's **yellow AI theme**
(`#FFD84D → #F5B301`, ink text), which is not the brand pink and is copied 1:1 (dong peng asked for the yellow AI
button explicitly, 12-27).

## Controls

Tooltip = pimg `title` (moved to `data-tip`). "≤ 720" = pimg phone layout.

| ID | Name | Where / order | Text (exact) | Hidden at |
|---|---|---|---|---|
| AI-01 | Rail AI button | left rail (≤ 720: bottom rail), after *Add sample pictures*, before *New board*; `aria-label="Nano Banana 3 AI"`; 42 × 42 (38 × 38 ≤ 720); yellow gradient, ink icon; label `AI` under the icon (10 px / 900) | tooltip `Nano Banana 3 AI: cut out, split into layers, edit with words, upscale` | ≤ 720 while a picture is selected (rail hidden) |
| AI-02 | Dock AI button | selected-picture dock group, **1st** in pimg; `aria-label="Nano Banana 3 AI"`, text colour `#B37400`, label `AI` (≤ 720: inline 12 px) | same tooltip | shown only with exactly one picture selected. **D2:** the draft puts *Remove background* before it (AI-30) |
| AI-03 | Image menu row | 4th row of the picture menu: `Nano Banana 3 AI` › `Cut out`, `Split into layers`, `Edit with words…`, `Upscale to 4K` | – | not for text or several pictures |
| AI-04 | "New" badge | `::after` on both `.pc-ai-b` buttons (rail + dock) | `New` | after the AI was opened once in this browser (AI-25) |
| AI-05 | Panel header | logo tile 44 px (38 ≤ 720), `Nano Banana 3` + `NEW` pill, sub `Google’s newest image model, built into Pimg.app` (ours: our site name), close `×` (`aria-label="Close"`) | – | – |
| AI-06 | Panel question + modes | `What do you want to make?`; 4 mode buttons **in one row** (grid 4 × 1fr): `Make or edit`, `Cut out`, `Split into layers`, `Upscale to 4K` (icon over label) | – | – |
| AI-07 | Panel photos | `Your photos` `optional, up to 8` (Make) / `Your photo` `one photo` (other modes); 64 px thumbs (56 ≤ 720) with `×` (`aria-label="Remove"`), add tile `Add photos`/`Add more` + `drop, paste or click` | – | – |
| AI-08 | Panel prompt | `Describe it` textarea (3 rows, max 1000); placeholder `e.g. a cosy reading nook by a rainy window, warm lamp light, film photo` (no photo) / `e.g. make the sofa navy blue · put it on a beach · turn it into a cartoon` (with photos); Cut out: `What to cut out (optional)`, 1 row, placeholder `the main subject (or e.g. the dog, the product)` | – | hidden for Layers / Upscale |
| AI-09 | Panel ideas | `Sticker`, `Product shot`, `Poster with text` (no photo) / `New background`, `Watercolor`, `Put together` (with photos); press fills the prompt | – | Make mode only |
| AI-10 | Panel shape + quality | `Shape`: `Auto` `1:1` `16:9` `9:16` `4:3` `3:4`; `Quality`: `Standard 1K` `HD 2K` | – | shape: Make with ≠ 1 photo; quality: Make only |
| AI-11 | Panel run + free hint | `.pc-gen-go`: run button (`Generate` / `Cut out` / `Split into layers` / `Upscale to 4K`) with the free hint to its right: `2 free tries a day, no sign-up` until the quota call answers, then `{n} free tries left today` or `{c} credits`; message line under it | – | never; ≤ 720 sticky at the bottom of the sheet |
| AI-12 | Panel privacy + skip | `🔒 Only the photos you add here and your words are sent to Nano Banana 3, when you press the button. Everything else stays in your browser.`; link button `Just open the canvas` (closes) | – | – |
| AI-13 | Dialog | title `Nano Banana 3 AI`, close `×`; modes `Cut out` `Split into layers` `Edit with words` `Upscale to 4K` (one row ≥ 561 px, 2 × 2 grid ≤ 560 px); note; preview; field; privacy `🔒 Only this picture is sent to Google’s Nano Banana 3, and only when you press the button. Everything else on Pimg.app stays on your device.`; full-width primary button (`Cut out` / `Split into layers` / `Make the change` / `Upscale`); status `Free uses left today: {n}`; `Enjoying it? Share it with a friend` | – | – |
| AI-14 | Command box | floating pill centred above the dock: sparkle icon, input, round `Do it` button (`title`/`aria-label` `Do it`, check icon) | placeholder `Tell Pimg.app what to do, e.g. side by side, under 300 KB` (ours: our site name), `aria-label="Tell Pimg.app what to do"`, `maxlength=300`, `enterkeyhint=go` | empty canvas (`data-empty=1`), crop mode, ≤ 720 while the panel is open |
| AI-15 | Command preview | bubble above the box (`.pc-cmd-plan`, `aria-live=polite`): steps as chips joined by ` → ` | see AI-16..AI-19 | when the input is empty |

## Interactions

| ID | Trigger | Expected | Source |
|---|---|---|---|
| AI-20 | job card ("processing" overlay) — source only | bottom-right column (`right:16px; bottom:92px`, width ≤ 340, gap 8; ≤ 720 full width 12 px insets; shifted left of the panel when it is open), one card per job, cards stack (several jobs run in parallel). Card: white, 2 px `#C4B5FD` border, radius 16, 44 px thumbnail with a moving shine while working, bold title = button text, small line `Nano Banana 3 is working… {s} s · Keep working, the result will appear on the canvas.` ticking every 0.5 s; done: green border `#34D399`, `Done!`, auto-hide 4 s (15 s with `Show` if the visitor kept working); error: pink border, message, `Try again` / `Sign in with Google` / `See plans`, `×`. The canvas stays usable while it runs | L3318-L3388, css 554-577 |
| AI-21 | AI result placement (D4) — source only | results are added as new pictures **to the right of the original** (gap `max(40, 8 %)` of its width, top aligned, same width); the original stays; layers side by side. (pimg's current build already does this, so D4 = pimg here.) Cannot be checked without generating: test skipped | L3390-L3415 |
| AI-22 | rail AI (mouse/tap), AI ready | toggles the panel: opens it (pressing again closes it); `has-gen` on the editor hides the right Edit/Export panel ≥ 721 px; the selected non-text pictures become the reference photos (max 8; 1 for Cut out/Layers/Upscale) | L3438-L3439, L3623-L3631, css 654 |
| AI-23 | dock AI / image menu › mode, one picture selected | opens the dialog for **that** picture (its cropped pixels in the preview), mode Cut out (dock) or the chosen one (menu). Esc, `×` or a press on the dim backdrop closes it | L1407, L3259-L3314, L2477-L2486 |
| AI-24 | panel/dialog mode buttons | switch mode, no network call: fields, button text, note and free hint update; active mode = white chip with shadow (panel) | L3280-L3289, L3675-L3703 |
| AI-25 | first open of the panel or dialog | `aiSeen()`: the **New** badge is removed from every AI button and `localStorage['pimg-ai-seen']='1'`; it never comes back in this browser (a new browser / cleared storage shows it again) | L3453-L3456 |
| AI-26 | panel size | ≥ 721: card `right:16px; top:84px; width:392px`, height = content, `max-height: calc(100% - 100px)` of the editor, inner scroll, `overscroll-behavior: contain`; ≤ 720: bottom sheet full width, `max-height: 82%` of the editor, radius 24 24 0 0, run row sticky at the bottom; never above the top toolbar (top 84 > top bar bottom 72 desktop; sheet top ≈ 152 > top bar bottom 120 at 390 × 844) | css 594, 647, 657-674 |
| AI-27 | scroll inside the panel (wheel / finger) | the panel scrolls, the page and the canvas do not (`pointerdown`/`wheel` stopped, `overscroll-behavior: contain`); at the end of the panel's scroll the page still does not move | L3664-L3665, css 594 |
| AI-28 | free hint | right of the run button, 12.5 px / 700, `var(--ink2)` `#6B6283`, no background in the current pimg build. dong peng asked twice for it to be more prominent and on 12-19 for "the reference site's green background" (REG-004); pimg's green is its success toast `#16775F`. Tests require: visible without scrolling, next to the run button, ≥ 12 px bold | L3650, L3717-L3725, css 640 |
| AI-29 | Esc / `×` / `Just open the canvas` | closes the panel; `sessionStorage['pimg-gen-closed']='1'` stops the auto-open on arrival | L3632-L3637 |

### One-click cutout (D2, draft only)

| ID | Trigger | Expected | Source |
|---|---|---|---|
| AI-30 | select one picture | first button of the selected-picture dock (and ≤ 720 the first of the phone dock): scissors icon + label `Remove background`, tooltip `Remove background — runs on your device, nothing is uploaded`; no New badge; hidden for several pictures / text | D2; REG-062 |
| AI-31 | press it | the local model (same as the home page tool) runs in a worker; no file picker, no step UI; the same job card as Nano Banana (AI-20) shows the progress | D2; REG-062 |
| AI-32 | during processing | canvas stays interactive: select, drag, zoom, undo work; no long freeze | REG-063 |
| AI-33 | done | the cut-out is a **new** picture placed **to the right of** the original at the same display size; the original stays unchanged; one Ctrl+Z removes the cut-out | D2; REG-068, REG-088 |

### Command box (Q2, 1:1)

The box reads the line **in the browser** with regexes (`cmdParse`, L3842-L3911) and runs it with the canvas's own
actions (`cmdRun`, L3953-L4010). Nothing is sent anywhere unless the line is not understood and the visitor presses
Enter, which opens the Nano Banana 3 panel with the words filled in (it still needs **Generate**).

| ID | Trigger | Expected | Source |
|---|---|---|---|
| AI-16 | type (120 ms debounce) | preview bubble shows the parsed steps as chips, e.g. `stack` → `Stack`; `side by side` → `Side by side`; `3x3 grid` → `Grid with 3 columns`; `white background` → `Background: White`; `under 300 KB` → `under 300 KB → Download`; `gap 20 and rounded corners` → `Gap 20 px → Rounded corners 32 px`; `remove the background` → `Cut out`; `make me a cartoon portrait` → `Make it with Nano Banana 3` | L4015-L4025, L3913-L3937 |
| AI-17 | forgery line (ID card / passport / licence … + change/replace/edit…, or a 15-18 digit number) | grey bubble `Pimg.app does not change names, numbers or other details on ID cards, passports or other official documents.`; Enter shows the same text as an error toast and does nothing | L3788-L3794, L4021, L4029 |
| AI-18 | unreadable line | grey bubble `Not sure how to do that with the canvas tools. Press Enter to ask Nano Banana 3 instead.`; Enter opens the panel in Make mode with the line as the prompt (no generation). Tests never press Enter here | L4022, L4030 |
| AI-19 | Enter / `Do it` on a parsed line | all steps run as **one undo step** (`push()` once), the selection fits in view, green toast `Done: {steps joined by ' · '}. Ctrl+Z undoes it.` (not for download/AI/gen/add steps); input cleared and blurred; Esc clears; keys typed in the box never reach canvas shortcuts (`stopPropagation`) | L3953-L4010, L4026-L4036 |

Supported command families (`CMD_RX`, L3803-L3838; each also matches zh / ja / ko / fr / de / es / hi words):
`overlay`, `row` (side by side), `col` (stack/vertical), `grid` (+ `NxM`, `九宫格` 3 × 3…), `combine` (merge / put
together / into one → row ≤ 3 pictures, else grid), `separate` (unmerge; with one picture + a count → split), `split`
(`split into 4` → 2 × 2, `NxM`, rows/cols), `smaller` / `bigger` (+ `left`/`right`/`top`/`bottom`/`last`/`2nd`, `%`,
half/twice), `file` + size (`250kb`, `0.5 mb`, `300k`; "smaller file" alone → 500 KB), `download` (save/export),
format `jpg`/`png`/`webp`/`pdf`, `cutout` (remove background → opens the AI dialog, Cut out), `upscale` (hd/4k →
AI dialog, Upscale), `layers` (→ AI dialog), `bg` + `white`/`black`/`transparent`/`#hex`, `gap`/`nogap` (+ number,
default 20), `border` (+ number, default 40; "white border" also sets a white background), `round` corners (default
32), `rotate` (+ left/ccw, 180), `flip` (+ vertical), `crop` + ratio (`1:1`/square, `16:9`, `9:16`/story, `4:3`,
`3:4`, `4:5`, `3:2`, `2:3`), `add` (photo → file picker), `gen` (create/draw/poster/cartoon… → Nano Banana 3 panel).

#### Cost per command

| Line | Model calls | Cost |
|---|---|---|
| Any parsed local command (layout, split, unmerge, bg, gap, border, corners, scale, ratio, rotate, flip, format, KB, download, add) | **0** — `cmdParse` is regex-only (L3842-L3911) and `cmdRun` calls local canvas functions (`setLayout`, `splitSel`, `unmerge`, `rotate`, `flip`, `download`, L3953-L4010) | free |
| `ai` steps (cut out / layers / upscale) | 0 when run; they only **open** the AI dialog (`aiOpen`, L3999-L4002). One generation if the visitor then presses its button | one image generation on our Kie backend (D6) per press |
| `gen` / unreadable line + Enter | 0 when run; opens the panel with the words (L4003, L4030). One generation if the visitor presses **Generate** | one Nano Banana generation on Kie |
| Forgery line | 0, refused locally | free |

So the command box itself never calls a model; Q2's note in `deviations.md` ("needs a model call per command") is
not what pimg does — only the opt-in fallback costs one generation.

## Key CSS

From `t-combine-images.d337251b24f9.css` (yellow AI theme overrides at rules 676-696 win over the purple base
rules) and computed styles on pimg.

| Element | Values |
|---|---|
| Rail AI button | 42 × 42, radius 14, `linear-gradient(180deg,#FFD84D,#F5B301)`, ink `#2D2445` icon, shadow `0 6px 14px -6px rgba(214,150,0,.75)`, `AI` label 10 px / 900 under the icon |
| Dock AI button | `.pc-b` 42 × 42 (38 ≤ 720), text `#B37400`, label 900 |
| New badge (`.pc-ai-b.is-new::after`) | `content: attr(data-new)` = `New`; `position:absolute; top:-7px; right:-6px`; padding 1px 5px; radius 999px; background **`#2D2445`**, text **`#FFD84D`**; `900 9.5px/1.4 Nunito`; letter-spacing .02em; ≈ 24 × 13 px; `pointer-events:none`; animation `pc-ai-pulse 1.6s ease-in-out infinite` (scale 1 → 1.12 → 1) |
| Panel `.pc-gen` | white, 1.5 px `var(--line)` border, radius 24, padding 18px 18px 14px, shadow `0 24px 60px -24px rgba(76,46,110,.45), 0 4px 14px -8px rgba(45,36,69,.2)`, z-index 6, flex column; open animation `pc-gen-in .22s` (≤ 720 `pc-gen-up`) |
| Panel name | 21 px / 900 (19 ≤ 720); `NEW` pill 10.5 px / 900 uppercase, `#F5B301` bg, ink text, padding 1px 7px |
| Mode row `.pc-gen-modes` | grid 4 × 1fr, gap 4, padding 4, radius 16, `#FFF6DA`; buttons 11.5 px / 800 (11 ≤ 720), `#6B5A2E`; active white + `#A86B00` + shadow |
| Run `.pc-gen-run` | 48 px high, padding 0 22px, radius 16, 16 px / 900, `linear-gradient(180deg,#FFD84D,#F5B301)`, ink text |
| Free hint `.pc-gen-free` | 12.5 px / 700, `#6B6283`, line-height 1.35 |
| Dialog `.pc-dlg` | fixed backdrop `rgba(30,22,45,.55)`, card `min(640px,100%)`, radius 22, padding 16px 18px, max-height `calc(100vh - 32px)`; mode chips 36 px, radius 12, 800; primary `.pc-ai-go` yellow gradient, ink |
| Job card | see AI-20 |
| Command box `.pc-cmd` | `position:absolute; left:50%; bottom:92px; width:min(520px, 100% - 24px)`; ≤ 720 `left/right:8px; bottom:84px`; padding 5px 5px 5px 12px; radius 999; white; 1.5 px `rgba(45,36,69,.1)` border; focus ring `#F5B301` + `0 0 0 3px rgba(245,179,1,.22)`; input 14.5 px / 600 (16 px ≤ 720); `Do it` 36 px circle `#efedf3`, yellow gradient once text is typed |
| Preview bubble | above the box (`bottom: calc(100% + 8px)`, 10 px insets), ink `#2D2445` bg, white 13 px / 700, radius 14, padding 8px 12px; miss/refusal `#5b5470`, 600; chips `rgba(255,255,255,.16)` radius 8 padding 1px 8px |
| Success toast | `.pc-toast.is-ok` background `#16775F` (green) |

## Draft gaps seen while writing

Measured on production v34 (`switchbg.com/combine-images`, engine `canvas-engine-8f19b2bf66`).

- Panel at ≥ 721 px spans the whole editor width (1416 px at 1440 × 900, 820 px at 844 × 390) instead of pimg's 392 px card at the right (`positionAiPanel` sets `width = app width`).
- Rail AI with a picture selected opens the per-picture dialog (cut out) instead of the panel with the picture as its reference photo (pimg `aiAny` with AI ready always toggles the panel).
- Panel opened from the rail after selecting shows no reference thumbnail (`Add photos` tile only).
- Rail AI button: no `AI` label (`#cv-airail .cv-lbl{display:none}`) and **no New badge**. The dock AI badge (`.cv-newbadge`) is blue `#1d4ed8`, 8.5 px, radius 6, inside the button (top 2 right 4), never pulses and is **never removed** (`badge0.hidden = false` on every selection change; no `localStorage` flag).
- No command box at all (no `Tell … what to do` input).
- Dialog primary button is a small `cv-btn` (≈ 65 × 30) plus a `Cancel` button; pimg has one full-width pill. The dialog status line is empty (pimg: `Free uses left today: {n}`).
- Free hint text `1 free try left today — no sign-up needed`, 11.5 px, `#8a5b00` (count is ours, D6); no green.
- Panel in Cut out mode keeps `Your photos` `optional, up to 8` (pimg: `Your photo` `one photo`).
- 844 × 390 (touch): image menu row *Nano Banana 3 AI* highlights but its submenu never opens, so the dialog cannot be reached from the menu there (same as baseline MENU-13).
- The local cutout (D2) works as specced on desktop: job card, canvas draggable during processing, result added to the right with the original kept (passed; one run timed out at *Loading the model…* after 200 s on the slow shared link).
- Phone panel is a 705 px sheet starting under the top toolbar (pimg: 82 % max, height = content).
