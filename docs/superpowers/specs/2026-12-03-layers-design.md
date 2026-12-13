> **Superseded** by 2026-12-04-free-canvas-design.md. Current behaviour: `docs/product.md`.

# Layers

Date: 2026-12-03. Status: waiting for approval.

**(my call)** marks a point that was not discussed. Check those first.

## Why
One column of text fields inside one envelope cannot make a composition. The user wants several
independently shaped pieces on one canvas. Angled and converging guides are the next, separate step.

## Decided in chat
- A layer is what the tool has today (text fields plus a 12-point envelope); there can be several.
- Each layer has its own color. No gap or cut-out between overlapping layers.
- After the build, the work goes to Opus 5.5 for review.

## Behaviour

### What belongs to a layer
Text fields (text, font, size, tracking, leading, alignment, kerning), anchor line, the Tracking,
Line height and Vertical stretch sliders, Font kerning, envelope points, Converging or Uniform,
Vertical trim and Cap height to baseline only, color, position, visibility.

Shared by the canvas: background, rulers, guides, Snapping, Move points vertically only, Manual
kerning mode, Points and Boxes buttons, zoom, default font, Bounds by frame.

### Layers list (new group between Font and Text) **(my call)**
- Top row is the front layer. A row has: color dot, name (the first text of the layer), show or hide,
  duplicate, delete. Rows are dragged to reorder. "+ layer" adds one above the selected layer.
- Clicking a row selects the layer. Text, Distortion and Text color act on the selected layer.
  Swap colors swaps the background with the selected layer's color.
- A new layer goes in front of the selected one in the list and appears under it on the canvas. It
  has one field with the text TEXT, the font, size and color of the selected layer and a straight
  envelope. A duplicate is offset by 40 canvas units down and right.
- The last layer cannot be deleted. A hidden layer is not drawn, hit or exported; selecting it in
  the list shows it again.
- A layer with no letters draws nothing; the other layers stay on the canvas, and it can still be
  selected in the list. The export file is named after the backmost visible layer.

### On the canvas
- Only the selected layer shows points, boxes, leading and size handles, and the kerning cursor.
- Pressing on the letters area (a field box) of any visible layer selects it; the front one wins.
  Dragging from there moves the layer. A plain click selects the field under the cursor, as today.
  Double-click starts typing. Dragging empty canvas pans, as today. **(my call: today dragging on
  text pans; it will move the layer instead)**
- While moving: Shift keeps one axis; with Snapping on, the frame corners and the layer's anchor
  stick to guides and to the ruler zero. Arrow keys move the selected layer by 1 px, Shift by 10,
  when no field or input has focus. **(my call)**
- Fit frames all visible layers.
- The ruler zero becomes a fixed canvas point (where the first layer is anchored) instead of
  following the text. Existing vertical guides may shift by a few pixels against the letters.

### Export
SVG and PNG hold every visible layer, back to front, each as its own path in its color, background
transparent. Bounds are the union of the frames, or of the outlines when Bounds by frame is off.

### Saved states, storage, reset
- A saved state holds all layers. Older settings and states open as one layer, looking as before.
- Create set mirrors the whole composition: each envelope is mirrored as today and layer positions
  are mirrored about the centre of the composition. Letters are placed as today, not reflected.
  The state icon shows all layer silhouettes. **(my call)**
- Reset all settings keeps layers, their text, fonts and positions; shapes and colors reset.
  Reset distortion acts on the selected layer.
- Fonts used by any layer, hidden ones included, count as in use and are parsed at startup.

### Undo
Moving, adding, duplicating, deleting and reordering a layer can be undone. Each step restores only
what it changed, so text typed afterwards in other layers is not rolled back. Undoing a point drag
or kerning selects the layer it happened in.

## Approaches
- **A (chosen, my call).** The selected layer is "checked out" into today's `S.lines`, `S.h`,
  `PREV` and `geo`, so existing tools keep working. Other layers are computed once and cached as
  finished paths. Cost: one place must reliably stow and open layers before saving or switching.
- **B.** Pass a layer to every function. Cleaner, but rewrites most files at once, with high risk of
  breaking tools that work today.

## How it is built
- A layer record: `{uid, x, y, visible, ink, lines, main, h, frame, mode, box, capBox, track,
  softLead, vscaleAll, kern}`. `S.layers` holds records back to front, `S.layer` the selected uid.
  `frame` is that layer's `PREV`. While a layer is selected, `S` and `PREV` are the truth for it and
  its record is stale; saving, snapshots and export stow it first.
- Position is applied inside the layout: the anchor line's baseline sits at `y`, the middle of the
  text column at `x`. All later coordinates are already canvas coordinates.
- The cache of finished layers is dropped when the default font, a variable default axis, a loaded
  font, a state or an undo changes what they would look like.
- New modules: `js/layers.js` (records, stow and open, structure changes, pure parts),
  `js/layers-view.js` (cache, drawing the other layers, selecting and moving on the canvas),
  `js/layers-panel.js` (list), `css/layers.css`.
- Stored format goes to `v: 11`. `migrateStateShape()` wraps a snapshot without `layers` into one
  layer and stays idempotent. The default envelope, colors and sliders of that layer are the old
  top-level values.

## Order of work
1. Layer records, migration, saving, fonts in use.
2. Drawing all layers, Fit, export.
3. Layers list.
4. Selecting and moving on the canvas.
5. Undo, saved states and mirrored sets, reset.
6. Checks, browser verification, review by Opus 5.5, fixes.

The app works after each step. Pure logic gets `node --test` checks first.

## Not in this step
Gap or cut-out between layers, angled or converging guides, rotating or scaling a layer as a whole,
opacity, blend modes, locking, grouping, renaming layers.

## Failure, even if everything technically works
Lost saved states or settings, an old composition that opens looking different, layers that jump
when another one is selected, a file that grows instead of splitting into modules.
