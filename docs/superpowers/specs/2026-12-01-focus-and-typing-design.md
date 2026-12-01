# Quieter canvas, one open text field, typing on the canvas

Date: 2026-12-01. Approved in chat ("Yes, go with A"). Small change: this file is also the plan.
Done in one session without subagents; each item starts with a failing test.

## Why
The canvas shows too many lines to work with, the Text panel does not show which setting belongs
to which field, and text can only be typed in the panel.

## Approaches
- Panel: **only the active field is open (picked)**, or every field as an open card (all values
  visible, but the panel gets long).
- Typing: **in the distorted letters (picked)**, or a flat input box over the text (simpler, but
  edits a straight copy of the layout).

## Requirements
1. **Boxes** replace Font lines: one warped outline per non-blank field, cap height of its first row
   to the baseline of its last. No x-height, ascender or descender lines, no measurements.
   The state key stays `S.guides`, so saved settings need no migration.
2. **Points** replaces Grid: only the 12 envelope points. No mesh, no lines from corners to points.
   Buttons are named Points and Boxes; Shift+G still hides and restores both.
3. **Panel:** one field is open; the others show only their text (a missing-font warning and a
   font error stay visible). Focusing or clicking a block opens it, and so does selecting the field
   on the canvas. Opening in the panel also selects the field on the canvas (my call: it shows
   which letters the settings belong to). A new field opens. Deselecting on canvas keeps it open.
4. **Typing on canvas:** double-click a field to start; the caret goes to the clicked place.
   Caret and selection follow the distortion. Click and drag inside the field move and select,
   double-click selects a word. Enter adds a new field (as in the panel) and typing moves there;
   Shift+Enter wraps. Up and Down move between rows of the field. Esc or a press elsewhere finishes.
   Zoom never changes while typing; the view only follows the centre of the composition, so it does
   not drift sideways. A field added by Enter and left empty is removed on finish.
   Copy, paste, input methods and undo of typing are the browser's own, through a hidden textarea.
   Off in Manual kerning. Double-click elsewhere still fits the view.

Not included: creating text by clicking empty canvas.

## Modules
`js/boxes.js` (field outlines), `js/caret.js` (pure cursor math), `js/typing.js` (editing session).

## Tasks
A. Items 1 and 2. B. Item 3. C. Cursor math. D. Typing session. E. Browser check, `CLAUDE.md`, `?v=13`.
