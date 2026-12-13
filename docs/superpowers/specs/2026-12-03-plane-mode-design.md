> **Superseded** by 2026-12-04-free-canvas-design.md (block bends and the flat editor). Current behaviour: `docs/product.md`.

# Type Warp: plane mode

Date: 2026-12-03. Status: waiting for approval. Builds on layers and angled guides.

**(my call)** marks a decision that was not discussed. Check those first.

## Intent

Setting guides and bending each layer to them is awkward when a composition has several layers.
Plane mode splits the work: arrange the composition flat, then bend it as one piece, while text and
positions stay editable. The model is a Figma component and a distorted instance of it.

Failure even if it works: a lost layer shape, a canvas that behaves differently with plane mode off,
a flat edit that does not show in the bent view, one large file.

## Approaches

Arrangement of the two views:

- One big view and a small live window: little work, only the big view is editable.
- **Split screen, both sides editable (chosen by the user).** Text on the left, points on the right,
  no switching. Costs more: every canvas tool assumes one canvas.
- Split screen with a preview on the right: still needs switching to drag points.

Inside the plane, layers are **strictly flat (chosen by the user)**: one set of 12 points around
everything.

How to run two canvases **(my call)**:

- **A (chosen).** Tools keep working on "the current canvas"; the pane under the pointer or the
  keyboard becomes current before its event is handled. Existing tools change little. Cost: one
  place must switch reliably.
- B. Pass a canvas to every function. Cleaner, rewrites most files at once.

## What the user gets

```
┌─ panel ─┬──────────── FLAT ────────────┬──────────── BENT ────────────┐
│ Layers  │                              ┃        ╱‾‾‾‾──────╮         │
│ Text    │          АЛЬФА               ┃       │  АЛЬФА     ╲        │
│ ...     │         торонто              ┃       │ торонто     │       │
│         │          САММИТ              ┃        ╲ САММИТ    ╱        │
│         │  boxes, typing, moving       ┃         ╰────___──╱         │
│         │              [− 100% + Fit]  ┃  12 points   [− 80% + Fit]  │
└─────────┴──────────────────────────────┴──────────────────────────────┘
```

### Switching

- A canvas button **Plane** next to Points, Boxes and Converge **(my call: place)**.
- On: the canvas splits, flat on the left, bent on the right, with a divider that can be dragged.
  On a window too narrow for two panes they stack, flat on top **(my call)**.
- Off: the single canvas of today, each layer with its own shape again.
- Nothing is lost either way: layer shapes are kept while the plane is on, the plane's shape is kept
  while it is off. The first time, the plane is straight.
- Text, fonts, sizes, colors and layer positions are the same in both. Moving a layer in the flat
  pane also moves it in the normal canvas.

### Flat pane

- Every visible layer drawn straight.
- Everything that edits text and layout works here as today: select and move layers, typing, size
  handles, leading, manual kerning, boxes.
- No envelope points.

### Bent pane

- The flat composition seen through one envelope, updating live while you type or move.
- 12 points, Converging or Uniform, Shift and vertical lock, whole-degree snapping, undo.
- No text editing and no layer selection here; dragging empty space pans **(my call)**.

### The plane's frame

- It is the box around all visible layers, as today's frame is the box around a layer's text
  **(my call; the alternative is a fixed artboard whose size you set)**.
- When layers move or text changes, the frame follows and the edge angles stay. So moving one outer
  layer can shift how the others sit on the curve.

### Guides

- Each pane has its own rulers, zero and guides **(my call)**. Guides you already have stay with the
  bent pane and the normal canvas; the flat pane starts with none.
- Angled guides and Converge work in both. In the bent pane the plane's points stick to its guides,
  and guides stick to letter points of the bent result.
- In the flat pane layers stick to its guides as they do today.

### Canvas buttons and keys

- Each pane has its own zoom, pan and Fit **(my call)**.
- Keys (zoom, Delete, arrows) and the Converge button act on the pane you used last, shown by a thin
  outline **(my call)**. Arrows nudge the selected layer in either pane. The Rulers switch shows or
  hides rulers in both.
- Points hides the plane's points; Boxes belongs to the flat pane.

### Panel

- Layers and Text act on layers as today.
- Distortion (mode, Reset distortion) acts on the plane while it is on. Vertical trim and Cap height
  to baseline stay per layer, because they decide each layer's box.

### Saving, states, export

- The plane (on or off, points, mode, flat guides) is saved with the settings. Old settings load
  with the plane off.
- A saved State holds the plane's switch, points and mode, not guides. An older state applies with
  the plane off.
- **Create set** with the plane on mirrors the plane's points and leaves the layers where they are
  **(my call)**.
- Export with the plane on gives the bent result, every layer in its color. Bounds by frame means the
  plane's frame.
- Undo covers plane points. Turning the plane on or off is not an undo step; undoing a plane step
  while the plane is off turns it on, so the change is visible **(my call)**.
- The divider's place is remembered with the settings **(my call)**.
- Reset all settings straightens the plane and keeps the switch as it is **(my call)**.

## Not in this step

Editing text in the bent pane, several planes, layer shapes inside a plane, a fixed artboard,
snapping from one pane to the other's guides, rotating a layer.

## How it is built

- A second `svg` and overlay in the stage. A pane record holds its elements, view and guides.
  `js/panes.js` owns the list, the current pane and the divider; the globals the tools read
  (`svg`, the overlay, `view`, guides, geometry) are set from the current pane.
- `js/plane.js` holds the plane's math: while the plane is on, a layer's own warp is the identity,
  and the bent pane maps every flat point through the plane's envelope. Stored layer points are not
  touched; they keep following their layer's frame as today.
- The plane's points are saved together with the frame they are fractions of, so a font or text
  change while the plane is off cannot bend it differently later.
- Dragging a plane point re-maps cached flat outlines and does not lay text out again.
- Every pure part gets tests first; with the plane off the existing tests pass unchanged.

## Order of work

Each step leaves the app working.

1. Plane math and saved format, no interface.
2. Plane switch on the single canvas: bent result and its 12 points, export.
3. Two panes: flat editor and bent view, switching the current pane.
4. Guides per pane, keys, buttons.
5. States, mirrored sets, reset, undo.
6. Browser pass.

## Left to the builder

File boundaries beyond the two new modules, divider limits, how the current pane is outlined.

## Change, approved after first use: closing the editor keeps the bend

Replaces "Off: the single canvas of today, each layer with its own shape again."

- **Plane** creates the plane the first time, then only opens and closes the flat editor.
- Closed: one canvas with the bent composition and its 12 points. Text, fonts, sizes and colors
  change through the panel; typing and moving on the canvas need the editor open.
- **Release plane**, a button under Distortion shown while a plane exists, removes the shared bend and
  returns each layer's own shape. The plane's points are kept for the next time **(my call)**.
- Whether the editor is open is a view setting: saved with the settings, not part of a State **(my call)**.
- Settings saved with the plane on open with the editor open.

Approaches: editing text through the bend on the single canvas was the alternative; much larger, not chosen.
