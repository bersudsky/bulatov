# Type Warp

Browser tool that sets text layers on a free canvas, warps their outlines with a 4-point envelope and
a skew over it (one per free layer or block), and exports SVG/PNG.
Static site, no build step. Live at https://bersudsky.github.io/bulatov/ (GitHub Pages, `main`, repo root).

## Where things live

Open only the file for the mechanic you are changing.

| File | What it does |
|---|---|
| `index.html` | Markup only. Load order of scripts matters. |
| `js/state.js` | Settings object `S`, defaults, canvas `view`. Loaded first. |
| `js/icons.js` | `icon(name, cls)`: Lucide symbols from the inline sprite in `index.html` (`tools/build-icons.py`). Converge, Group and the block alignment icons (`block-left`, `block-center`, `block-right`) are the owner's own drawings with their own `viewBox` in `tools/icons.json`; Group is a plain group, Block is auto layout. |
| `js/messages.js` | The message line above the island: `readout()` for drag values, `showMessage()` for notes and errors (storage notes echo there). |
| `js/popover.js` | One open menu or popover at a time (View, zoom, Export): open, close, a press outside closes it. |
| `js/util.js` | Pure helpers used everywhere: rectangles, polygons, Bezier point, path strings, `escHtml()`. |
| `js/color-math.js` | Hex, RGB, HSV, HSL, opacity (`opacityOf()`), WCAG contrast and the 4.5:1 boundary of the picker. Pure. |
| `js/colors.js` | Background and text colour rows (swatch, hex, opacity), `setColor()`, `setInkOpacity()`, picker targets, palette for canvas chrome (`chrome()`). |
| `js/color-picker.js` | The colour picker popover: square, hue, opacity, eyedropper, Hex/RGB/HSL fields; one undo step per gesture. |
| `js/layers.js` | Layer records, the working one checked out into `S`, structure changes, reset. |
| `js/undo.js` | The undo and redo stacks, every kind of snapshot and its counter, restoring a step, value steps. |
| `js/selection-math.js` | Toggling a selection, rectangle hits. Pure. |
| `js/escape.js` | `escapeAction()`: what one press of Escape leaves (menu, typing, Kern, tool, split view, guide, block, selection). Pure. |
| `js/selection.js` | What is selected (none, one, several items), the block stepped into, the focused layer. |
| `js/block-math.js` | Block arithmetic: places of members, bounds, nesting (chains, levels, `fixParents()`), list order of members, drag plan. Pure. |
| `js/block.js` | Block records: members, measuring, auto layout, group, ungroup, join, place, undo step. |
| `js/bend.js` | A block's bend: frame, mapping of members, screen mapping for tools, whose points are shown. |
| `js/editor.js` | The flat editor of one item: pane roles, what each pane draws, open, close, follow the selection. |
| `js/geometry.js` | Envelope math: four corners (bilinear, or homography in Converging mode), skew over them, `warpUV()`. |
| `js/font-library.js` | Registry of parsed fonts (`FONTS`), the library index (`LIB`), families and styles, metrics per font, `fontFor(line)`. |
| `js/metrics.js` | Cap height, x-height, ascender, descender; Vertical trim frame. |
| `js/layout.js` | Text fields and wrapped rows, Line height, Leading, kerning, glyph outlines (`charCommands`). |
| `js/curves.js` | Refits warped polylines into Bezier curves for display and export. |
| `js/render.js` | `recompute()`, `render()`, `refit()`, `fitView()`. Letters, kerning cursor, area outline, envelope points (`hPos()`). |
| `js/markers.js` | Canvas marker styles (bend points, size handles, readout pill), `HIT_RADIUS`, `pickMarker()`. Pure. |
| `js/overlay.js` | `#overlay` above the canvas: screen coordinates, layers, pointer tools by priority. |
| `js/tools.js` | Island tools Select V, Text T, Scale K, Hand H (`TOOL`, `setTool()`): the Text tool is how a layer is added (click empty canvas) or typed in. |
| `js/panes.js` | Flat and bent panes while the editor is open (headers Flat and Result, close button): current and active pane, markup, divider. |
| `js/rulers.js` | Rulers, their zero point, `fitViewBox()`. |
| `js/letter-points.js` | Nodes and curve tips of the warped letters that guides stick to. |
| `js/guide-math.js` | Every guide record as a line; angles, projection, crossings, snapping of points and shifts to any guide. Pure. |
| `js/guides.js` | Ordinary and angled guides: pulled from the rulers, drawn, selected, moved, turned by angle, deleted; sticking to letter points. |
| `js/guide-popup.js` | The window of a guide: its angle, adding and deleting lines. |
| `js/guide-sets.js` | Converging sets: guides through one point, markers, the Converge button. |
| `js/leading.js` | On-canvas leading: junction zones, indicator, dragging. |
| `js/resize.js` | The focused layer's field on the canvas: its box and outline, picking it by a click. No handles: scaling is the Scale tool's. |
| `js/boxes.js` | Boxes layer: one warped outline per text field. |
| `js/caret.js` | Cursor math for typing on the canvas (pure functions). |
| `js/typing.js` | Typing on the canvas: hidden textarea, caret and selection along the warp. |
| `js/layers-view.js` | Shapes of all visible layers (others cached), hit testing and moving the selection on the canvas. |
| `js/item-ops.js` | Move, copy, paste, duplicate, delete, select all, group keys, and their undo. |
| `js/marquee.js` | Selection rectangle, Space panning, outlines of selected items (an entered block dashed, its selected member solid). |
| `js/view-toggles.js` | Points (`S.mesh`) and Boxes (`S.guides`) rows of the View menu, Shift+G, the island's Canvas / Split switch. |
| `js/view-menu.js` | The island's View menu: Points, Boxes, Rulers, Snapping, Move points vertically only. |
| `js/viewport.js` | Zoom and each pane's zoom menu, pan, keyboard shortcuts (`onKey()`), Escape (`pressEscape()`), resize. |
| `js/handles.js` | Point dragging, snapping to whole degrees, manual kerning. |
| `js/scale-math.js` | The Scale frame in screen px: eight handles, which one a press takes, the point that stays, the factor of a drag. Pure. |
| `js/scale.js` | The Scale tool: a frame with handles around the selection, shown only while Scale is on; a handle scales sizes, places and gaps about the opposite corner or side (Option: the middle), one undo step. |
| `js/export.js` | SVG and PNG export of the selection, or of all visible layers; `exportScopeLabel()` says which. |
| `js/export-popover.js` | The right panel's Export button and its popover (scope, Bounds by frame, Download SVG, PNG ×2, Copy SVG). |
| `js/controls.js` | Number scrubbing, sliders, toggles, skew, Reset all, `syncUI()`. |
| `js/reorder.js` | Drag to reorder rows of the layers and text lists, on pointer events (no native drag and drop). |
| `js/lines-panel.js` | Field size helpers: cap height in px of a field and back to its scale. |
| `js/carry-over.js` | Saves of the version tagged `before-layers`: its Plane and single block become block records. Pure. |
| `js/storage.js` | Settings persistence and migrations: artifact `window.storage` or `localStorage`. Remember, Clear, failed loads. Keys `typewarp:*`. |
| `js/font-store.js` | Font bytes in IndexedDB (old storage as fallback), the library index, `ensureFont()`, legacy migration, startup. |
| `js/tabs.js` | Tabs of the left panel (Layers, States). |
| `js/layers-panel.js` | Layers list: select, show or hide, duplicate, delete, reorder; `addLayerBelow()` (used by the Text tool and Enter). |
| `js/inspector-model.js` | What the right inspector shows for a selection: mode, its sections, shared or Mixed values, title, the contextual bar's verbs. Pure. |
| `js/inspector.js` | Right inspector: header title (a member's block name selects the block), sections by mode, shared values, Mixed placeholders. |
| `js/context-bar.js` | The contextual bar above the island: Edit text, Kern, Select block, Group, Ungroup, Copy SVG by selection. |
| `js/multi-edit.js` | Editing the field of every selected layer at once, as one undo step. |
| `js/block-panel.js` | The Block section (auto layout, gap, alignment, ungroup), greyed-out parts. |
| `js/field-fonts.js` | Family and style pickers of a text field (one family row with Mixed for a block or several layers), shared list builders, file dialog, file drop. |
| `js/font-menu.js` | The searchable family dropdown of both font pickers (Library and Installed sections, remove from library), and the plus button's add menu. |
| `js/presets.js` | Saved states and sets of four mirrored variations; miniatures of their real letters (built aside with `withStateAside()`, cached per state, never stored); Place all puts a set's four variations on the canvas. |
| `js/font.js` | Adding font files (several at once) to the library. |
| `js/split-fields.js` | Migration: a layer saved with several fields becomes one layer per field in a block. Pure. |
| `js/fonts-panel.js` | Font group: default font pickers and the library list with removal. |
| `js/google-catalog.js` | Google Fonts catalog (`data/google-fonts.json`), filtering, file URLs, downloading a family. |
| `js/google-dialog.js` | Google Fonts dialog: search, filters, list, Add. |
| `js/local-fonts.js` | Installed fonts (Local Font Access API): permission, the list, reading a picked face. |
| `js/main.js` | Startup. Loaded last. |
| `css/tokens.css` | Design tokens: the only place for raw colours, sizes, spacing, radii. Loaded first. |
| `css/*.css` | Split by area, loaded in cascade order: tokens, base, panel, inspector, lines, layers, selection, fonts, controls, states, stage, panes, overlay, guides, picker. |

`tools/build-icons.py` rebuilds the icon sprite from `tools/icons.json`.
`tools/build-google-catalog.py` regenerates `data/google-fonts.json` (run when the list should be refreshed).

Checks: `node --test tests/` (no dependencies). Not needed to run the site. Tests that need the whole app
load `appFiles()` from `tests/load.js`, which reads the script list from `index.html`.

`docs/` holds dated design notes and reviews: history, not a description of the current code.

## How the code is wired

- Layers: `S.layers` holds records back to front. The working layer `S.layer` is always checked out
  into the `LAYER_KEYS` of `S` and into `PREV`, and its record is stale: read it through
  `layerLines()`, `stowLayer()` or `packState()`. `packState()` first fits every layer, hidden ones
  included, to its current frame (`settleLayers()`), because the frame is not saved. A new per-layer
  setting goes into `LAYER_KEYS`; anything saved goes through `packState()`; loading is followed by
  `adoptLayers()`. Touch another layer only inside `withLayer()`. Fields of all layers: `allLines()`.
- Selection (`selection.js`) is separate from the working layer, is not saved and is not an undo
  step. An item is a free layer or a block; inside a block (`entered()`) what stands right in it
  (layers and inner blocks) are items: `itemOf()` gives the item at that level. `stepInto()` (double
  click) and `stepOut()` (Escape) move one level; a selection outside the entered block steps out as far
  as needed. Layer tools (points, boxes, size, leading, typing, kerning, the inspector's Text group) act
  only when `layerFocused()`. Change it through `setSelection()` / `selectLayer()` / `selectBlock()`.
- Blocks: `S.blocks` records, a layer names its own (innermost) block in `blk` (`''` free), a block
  names the block it stands in by `parent` (`''` at the top; missing in old saves, loops and dangling
  parents go to the top through `fixParents()`). Members at any depth stand together in the list.
  `blockMembers(id)` is every layer inside at any depth, `directLayers(id)` and `childItems(id)` what
  stands right in it; `itemChain()`, `within()`, `itemAt()` walk the levels. With `auto` on,
  `recompute()` starts with `settleBlocks()`, deepest blocks first: each auto block places its shown
  layers (writes their `x,y`, not inside `withLayer()`, counted by `AWAY`) and moves each inner block
  as one box (`shiftItem()`). Move such an item through its block (`movingItem()`), never through its
  `x,y`. Moving or scaling a block takes every layer and inner block anchor inside it. Group makes a
  block around two or more items of one level (one block with layers: they join it); Ungroup frees one
  level. An older version reading a nested save sees only the inner blocks (layers' `blk`).
- Bends: a free layer keeps `h`, `skew`, `mode`; a block keeps its own on its record, and its members
  are flat (their own are set aside until Ungroup). With nesting the outermost bent block around a
  layer bends it (`bendOver(id)`, from an item's enclosing blocks); a block inside a bent block is flat
  too: its bend is kept but set aside (`bendAside()`, no points, `bendOwner()` null) until the block
  around it is straight or ungrouped. `settleBends(shapes)` fits each block's `h` to
  the union of its visible members' flat boxes (any depth) before anything is drawn or exported. Layer shapes are
  built flat for members (`ownWarpUV`); what a pane shows is `paneShapes()` / `paneShape()`. Code
  that edits a shape takes its target from `bendOwner()` / `envelope()`, never from `S.h` directly.
- Text and layout tools compute in the working layer's own space: points go to the screen through
  `shownPoint()` (the block's bend) and come back through `screenFlattener()`. `warpUV()` is straight
  on the flat pane.
- Layer position is applied inside the layout (`S.x`, `S.y`), so geometry is in canvas coordinates
  and the ruler zero is fixed.
- Letters and the area outline have `pointer-events: none`: a redraw during a press must not remove
  the pressed node, or the browser drops the double-click.
- The flat editor (`editor.js`) holds one item (a selected block of any depth, else the block stepped
  into, else the one item); whether it is open is not saved, `S.editor` keeps its guides and divider.
  `followSelection()` in `render()` retargets or closes it, but keeps a block while everything selected
  is inside it.
- Two canvases: `svg`, `overlayEl` and `view` point at the current pane. Listen with `canvasOn()`,
  never on `svg`; work on a given pane inside `withPane()`. `paneRole()` is `normal`, `flat` or
  `bent`. Nothing `packState()` saves may depend on the current pane. Typing runs in the main pane.
- Guides are read and written through `paneGuides()` / `setPaneGuides()`: the flat pane has its own
  list (`S.editor.guides`), the normal canvas and the bent pane share `S.rulerGuides`.
- Classic scripts with `defer`, sharing one global scope. No modules, so the page also opens from disk.
- A file may call functions from any other file inside event handlers. Code that runs at load time
  may only use what is defined in the same or an earlier file. Startup calls belong in `main.js`.
- After an edit call `settle()` or `render()`: the view stays put. `refit()` (recompute, fit, draw) is
  only for startup, applying a State and opening or closing the editor.
- Shape is `h` (4 corners) plus `skew` (`{x,y}` degrees) on a layer or on a block. `mapShape()`
  applies corners, then skew around the frame centre. A stored corner is not where it is seen: use
  `hPos()`, and go back with `unskewUV()` (see `pointTarget()`). Skew undo is its own step
  (`{op:'skew'}`); point snapshots never carry skew.
- Shapes saved with the old edge points are straightened by `straightenShape()`; the original 12
  points stay in `curved` beside the shape. Never read it, never drop it.
- Envelope handles are stored as fractions of the frame. `recompute()` rescales them when the frame
  size changes so edge angles stay put. Set `PREV = null` when replacing `S` wholesale (apply state, restore).
- An undo snapshot holds envelope points together with `PREV` (the frame they are fractions of).
  Restore both, or `recompute()` rescales the restored points a second time. It carries a spacing
  value only for the step that changed it (`undoSnapshot({li, prop})`), found again by `L.uid`.
- Fonts are never deleted automatically: the library (`typewarp:library`, metadata only) keeps every font
  until the user removes it or presses Clear. Only fonts that fields or the default need are parsed at
  startup; others are parsed by `ensureFont(id)` when picked. A failed read of the index is never
  overwritten.
- `S.rulerGuides` is one list with three shapes: `{id,axis,pos}`, angled `{id,x,y,angle}` and a set
  `{id,x,y,rays:[{id,angle,grip}]}`. Code that needs `axis` must filter for it; everything else goes
  through `guideLines()`. Angles: 0 flat, positive rises to the right.
- Nothing above the canvas is drawn by `render()` itself: add a layer with `overlayLayer()` and take
  pointer presses with `overlayTool()` (pass `'text'` for tools that the bent
  half of the split view does not have). Hovering must not call `recompute()`.
- While typing on the canvas, redraw with `redrawInPlace()`, never `refit()`: the zoom must not
  change under the cursor. A pointer tool that keeps typing going calls `ev.preventDefault()`.
- A layer has exactly one field (`S.lines.length === 1`); more text means more layers. Text is typed only on the
  canvas: Enter makes a new layer below (`typeNewField()` via `addLayerBelow()`, in the same block, same size, font,
  track and ink), Shift+Enter breaks a row inside the field. The inspector follows the selection; the field's font row is
  drawn by `syncFieldFont()`.
- `selectField()` keeps the canvas selection on the typed field.
- Drag readouts go to `readout()` / `clearReadout()`, notes and errors to `showMessage()` (messages.js); there is no HUD.
- Escape goes through `pressEscape()` (viewport.js): one press leaves one thing in `escapeAction()`'s order.
  Kern (`S.kernMode`, `setKernMode()`) is a mode: it ends when the selection changes and is off after loading.
- Pickers list `allFamilies()`: the library plus `INSTALLED`. A style value `local:<postscript name>`
  is an installed face not yet in the library; go through `resolveStyle()`, which copies its bytes there,
  so saved state never refers to anything but a library id. `queryLocalFonts()` needs a click until access
  is granted: call it with nothing awaited before it. Parse files with `parseFont()` (via `registerFont()`):
  it repairs cmap tables that opentype.js rejects.
- opentype.js is 2.0.0 (jsDelivr; cdnjs only has 1.3.4). Names come keyed by platform (`flatNames()`),
  and drawing a whole string can throw on contextual substitutions: draw letter by letter with
  `charCommands()`. A variable font's glyph keeps the advance of the last call, so always pass full
  coordinates (`effectiveCoords()`) when measuring or drawing it.
- Variable fonts: `L.axes` (field) and `DEFAULT_AXES` (stored beside the default pointer, not in `S`)
  hold coordinates; `L.font` is still only an id. Library entries carry `v: META_V`; older ones are
  re-read once at startup.
- Text colour is `ink` ('#rrggbb') plus `inkOpacity` (0..1, a layer key beside it, 1 when missing): read it
  with `layerOpacity(uid)`. Canvas and export write `fill-opacity` only below 1. The background has no opacity.
- Field fonts: state stores only `L.font` (an id). Use `fontFor(L)`, never the global `font`,
  for anything that depends on a field's glyphs or metrics.
- Saved state format version is in `storage.js` (`payload.v`, now 14); migrate old versions there,
  never drop data. `migrateStateShape()` must stay idempotent: it runs on settings and on every saved
  state. The version tagged `before-layers` saves under `typewarp:state` and `typewarp:presets`: those
  keys are only read (when the new ones are absent), never written, so a rollback finds its work.
- Saved work is never thrown away. A save that cannot be read is copied to `<key>.unreadable` before
  anything is written over it, and if it cannot be copied, nothing is written. Unticking Remember only
  stops writing (`typewarp:paused`); only Clear (two presses) removes data.
- Undo: push a step only once something really changed (`commitStep()` for drags). A step that
  restores structure ends with the selection checked out (`restoreSnapshot()`).
- While `gesturing()` is true (drags, kerning, typing without a pause) outlines are polylines and are
  not cached as final; whatever ends a gesture must `render()`. Built shapes are cached per layer and
  keyed by everything that changes their look except position; caches are pruned in `pruneCaches()`.
- After editing CSS or JS, bump `?v=` on the links in `index.html` so browsers fetch the new files.

## Rules

- Interface text is English. Never use the middle dot «·» anywhere in the UI.
- Spacing scale is `--s1..--s5` (4/8/12/16/24); vertical gaps are 8px.
- Type: Inter (variable, `@fontsource-variable/inter` from jsDelivr, system sans as fallback), 12px everywhere (`--fs`),
  weights 400 and 500 only. Section titles 12px/500 in sentence case; no uppercase, no tracked caps anywhere.
  Number fields use tabular figures. Side panels are 280px (`--panel-w`). One exception: ruler numbers are 9px/400.
- Colours come from tokens (`css/tokens.css`) or `chrome()`; no raw hex or `rgb()` in other stylesheets. Panels, island
  and popovers are dark (`--bg-panel`); fills and lines are white at low alpha over it. Blue only for selection, focus,
  checked and the one primary button; active tools, segments and list rows use the neutral `--bg-selected`.
- One control kit (`css/controls.css`): `.ctl` number field (24px, icon or short label left that scrubs, unit right,
  `.ctlgrid` puts two to a row), `.seg` segmented (words or icons), `.row` list row (28px), `.toggle` checkbox row,
  `.hbtn` icon button, `.btn` (primary, `ghost`, `danger`). Panel sections are `.sect` with an `h2.sect-h` 32px title row,
  icon actions on its right. Number fields are text inputs (`inputmode="decimal"`): decimals always with a dot.
