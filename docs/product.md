# Type Warp: what the product is today

The current description of the service: what the user can do, how the mechanics behave, how the interface
is laid out and what it must look like. Keep it true: a change that alters behaviour the user sees updates
this file in the same commit. How the code does it is in `docs/architecture.md`; dated notes in
`docs/superpowers/` are history.

Live: https://bersudsky.github.io/bulatov/ (GitHub Pages from `main`). Desktop browsers; Chromium is the
main target (installed fonts need it). Static site, nothing is sent to a server: work and fonts stay in
the browser.

## What it is for

A lettering tool for a designer. Set lines of type in any font, bend the letters as outlines (not as
an image), arrange several pieces of type on one canvas, keep variants, and export clean vector SVG or
PNG for use in other tools.

## The pieces

| Piece | What it is |
|---|---|
| **Layer** | One text field: one font, size, colour, alignment; Shift+Enter breaks a row inside it. Enter while typing makes a new layer below. |
| **Block** | Two or more items (layers or blocks) held together. Blocks nest. |
| **Group / auto layout** | A block is either a plain group (members stay where they are) or has **auto layout** on: members stack with one gap and one alignment (left, centre, right). |
| **Bend** (Distortion) | Four corner points plus a skew (horizontal and vertical lean, degrees) over the outlines. A free layer bends on its own; a block bends as one piece and its members are flat inside it (their own bend is kept aside and comes back on Ungroup, which bakes the block's bend into them). |
| **Mode** | Uniform: edges stay evenly divided. Converging: edges run to vanishing points (perspective). |
| **State** | A saved snapshot of the work, with a miniature of its real letters. |
| **Mirrored set** | Four mirrored variations of a state; Place all puts all four on the canvas. |
| **Guide** | Horizontal, vertical or angled line pulled from the rulers; a converging set is several guides through one point. Points and letter nodes snap to guides. |

## Screen

```
┌ Layers | States ┐                                       ┌ Selection name      [Export] ┐
│ list of layers  │                                       │ Text                         │
│ and blocks      │                canvas                 │ Fill                         │
│ (indented by    │                                       │ Block                        │
│  nesting)       │        [ contextual bar ]             │ Distortion                   │
│                 │   [ V T K H  Converge  View  Canvas|Split ]                  62%    │
└─────────────────┘                                       └──────────────────────────────┘
```

- **Left panel.** Layers tab: rows for layers and blocks (block rows show their alignment icon with auto
  layout on, a group icon otherwise), show/hide, rename, drag to reorder, duplicate, delete. States tab:
  name, Save, Mirrored set, the list of states with miniatures.
- **Island** (bottom of the canvas, never changes with the selection): tools Select `V`, Text `T`,
  Scale `K`, Hand `H`; Converge (adds a guide set); View menu (Points, Boxes, Rulers, Snapping, Move
  points vertically only); Canvas / Split switch.
- **Contextual bar** above the island, verbs for the selection: Edit text, Kern, Select block, Group,
  Ungroup, Reset, Copy SVG.
- **Message line** above the island: drag readouts, notes ("SVG copied"), storage and font errors.
- **Zoom** in the bottom-right corner of each pane.
- **Right panel** follows the selection. Header: what is selected ("Block 1 / Layer 2", the block name
  selects the block) and Export.
  - Layer or member: Text, Fill, Distortion (a member's says "Bent with its block" with Select block).
  - Block: Text, Fill, Block (auto layout, gap, alignment, ungroup), Distortion.
  - Several items: Text and Fill, with "Mixed" where values differ; a change applies to all.
  - Nothing selected: Default font, Canvas (background colour), Storage (Remember, Clear, Reset all).
- **Text section:** font family and style (library and installed fonts in one searchable list; plus
  button adds a file or opens Google Fonts), variable font axes, cap height (px), tracking (% of size),
  leading (% of size), vertical stretch (%), alignment, font kerning and Clear manual kerning,
  Vertical trim, Cap to baseline.
- **Fill:** text colour and opacity, "Swap with background". The colour picker: square, hue, opacity,
  eyedropper, Hex / RGB / HSL, contrast hint against the background (can be switched off).
- **Split view** (`P`): two panes, Flat (the item unbent, for editing text and layout) and Result
  (bent). Each has its own guides list and zoom. Escape closes it.
- **Export popover:** what will be exported in words (the selection, or all visible layers), Bounds by
  frame, Download SVG, Download PNG x2, Copy SVG (Shift+Cmd+C).

## How things behave

- **Adding text.** The Text tool is the one way to add a layer: click empty canvas to create one and
  type; click a layer to type in it. When typing ends the tool is Select again. With no font loaded the
  canvas offers Add a font and Google Fonts.
- **Selecting.** Click picks the top item at its level; a marquee picks several; Shift adds. Double
  click steps into a block, Escape steps out. Select block on a member selects its block.
- **Moving and copying.** Drag (Shift keeps it to one axis; snaps to guides when Snapping and Rulers
  are on), arrow keys (Shift: bigger step). Option-drag copies, Shift+Option-drag copies along one axis.
  Cmd+C / Cmd+V / Cmd+D, Delete.
- **Scale tool.** A frame with corner and side handles around the selection, shown only while Scale is
  on. A handle scales sizes, places and gaps about the opposite corner or side; with Option about the
  middle. Smooth while dragging, one undo step.
- **Bending.** Drag the four points (Points visible); edge angles snap to whole degrees, Shift keeps a
  point on one axis, and Move points vertically only is a View option. Skew fields in Distortion.
  Reset in the contextual bar removes every distortion (corners and skew).
- **Kerning.** Kern is a mode for one layer: drag between letters. It ends when the selection changes
  and is off after reload. Leading can also be dragged on the canvas between wrapped rows.
- **Tracking** keeps the edge the layer's alignment holds (left, right or middle).
- **Escape** leaves one thing per press, in order: open menu, typing, Kern, Scale or Hand, split view,
  guide, step out of a block, deselect.
- **Undo** (Cmd+Z, redo Shift+Cmd+Z or Cmd+Y) covers every change of the document: typing (one step per
  typing session), values (one step per drag), colours, fonts, structure. View choices are not undo
  steps.
- **Fonts.** Files (TTF, OTF, WOFF, several at once, or dropped on the page), Google Fonts catalog with
  search and filters (each row shows the text typed in Preview text, or the family name, in that family;
  a long text fades out on the right; the preview size, 12 to 96 px, is set beside it), installed fonts (Chrome/Edge: the browser asks once). Fonts are kept in a library
  until the user removes them; a font picked from the installed list is copied into it.
- **Saving.** Work is saved in the browser automatically while Remember is on. Unticking Remember only
  stops writing; only Clear (two presses) removes data. A save that cannot be read is kept aside, never
  overwritten. Old saves are migrated, never dropped.

## Keyboard

| Key | Action |
|---|---|
| V, T, K, H | Select, Text, Scale, Hand |
| Space (hold) | Pan |
| Escape | Leave one thing (see above) |
| Cmd+G / Shift+Cmd+G | Group / Ungroup |
| Shift+A | Auto layout on or off for the selected block |
| Cmd+A, Cmd+C, Cmd+V, Cmd+D, Delete | Select all, copy, paste, duplicate, delete |
| Arrows, Shift+arrows | Nudge |
| Cmd+Z, Shift+Cmd+Z, Cmd+Y | Undo, redo |
| Shift+Cmd+C | Copy SVG |
| P | Split view |
| Shift+G | Points and boxes on or off |
| Shift+R | Rulers |
| + / - / 0 / 1 | Zoom in, out, fit, 100% |

Letter keys are matched by physical key, so they work in any keyboard layout.

## Look

Dark neutral panels (`#1b1b1d`), white fills and hairlines at low alpha, Inter 12px at weights 400 and
500, sentence-case section titles, tabular figures, 280px side panels, Lucide icons at stroke 1.25 plus
the owner's own drawings for Converge, Group and block alignment. Blue only for selection, focus,
checked and the one primary button. The canvas background is the user's own colour. The binding rules
are in `CLAUDE.md`, the tokens in `css/tokens.css`. References the owner likes: wonder.design,
linear.app, interfere.com.

## Not in the product (decided)

Command menu, theme switch, light panels, X/Y fields, mobile layout, other export formats.

## Not yet checked by anyone

Safari and Firefox; real downloads; the installed-fonts permission prompt in a real Chrome; opening
the owner's old saved work on the live site.
