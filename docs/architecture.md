# How the code is wired

Reference for `CLAUDE.md`: read the parts for the mechanic you change. Keep it true when the code changes.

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
- Bends: a layer keeps `h`, `skew`, `mode`, free or in a block, and its shape is always built with
  them (`ownWarpUV`). A block keeps its own on its record and it goes over its members' shapes. With
  nesting the outermost bent block around a layer bends it (`bendOver(id)`, from an item's enclosing
  blocks); a block inside a bent block has its bend set aside (`bendAside()`, no points, `bendOwner()`
  null) until the block around it is straight or ungrouped. A member has no points of its own
  (`bendOwner()`). Saves from before members showed their bends are marked by blocks without `keeps`:
  `setHiddenBends()` (storage.js) moves bends hidden under a bent block to the record's `aside`.
  `settleBends(shapes)` fits each block's `h` to
  the union of its visible members' frames (any depth) before anything is drawn or exported. What a pane shows is `paneShapes()` / `paneShape()`. Code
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
- A clean start has one layer with empty text (`S.lines` in `state.js`): `cleanCanvas()` hides it from the
  list and the first added layer takes its place.
- Tools: `startTyping()` puts the island back on Select if Text is on, so the Text tool only ever places
  the caret; typing does not depend on the tool.
- The stage's own cursor is the arrow. A hand comes from `.tool-hand`, `.spacing` or `.panning`; other
  cursors from the overlay tool under the pointer.
- The empty-canvas prompt lies straight on `S.bg`: `render()` takes `stageInk()` (color-math.js) and sets
  `--stage-ink`, `--stage-soft` and `--stage-fill` on `#empty`. New words drawn on the canvas itself use
  these, not fixed greys.
