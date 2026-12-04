# Skew and 4-point distortion

## Intent

Distort the whole text with a straight skew, and keep distorting by points as well. The two are
separate layers of the shape: each can be changed or reset without losing the other. Editing by
12 points goes away; only the 4 corners remain.

The reference shows three looks, all straight parallelograms: stems leaning right about 20 degrees
on a flat baseline; upright stems on a baseline rising about 13 degrees; both at once.

## Goals

- Horizontal skew, vertical skew and both together, set in degrees.
- The 4-point distortion stays editable on top of any skew.
- Saved settings and States still open.

## Non-goals

- Curved edges. There is no way to bend an edge after this change.
- Rotation, scale, or skew by dragging on the canvas.
- Skewing a single member of the block.

## Decided by the user

- Only 4 points; 12-point editing is removed.
- Skew and point distortion are separate, and points stay editable after skewing.
- Skew should work in Plane mode too.
- Saved shapes with curved edges are **straightened on open**. The old numbers stay stored but unused.

## Proposed (please check)

- Skew exists per layer and for the plane.
- The controls are two sliders with number fields in Distortion.
- Converging and Uniform both stay.

## Approaches

1. **Points first, skew over them (chosen).** The 4 points shape the frame, then skew tilts the
   result. The points sit on the tilted frame. Straight edges stay straight, and the two numbers
   never touch the stored points.
2. **Skew first, points over it.** The points would be offsets in the unskewed frame. With
   perspective on, the reference angles would no longer come out as typed on the visible letters,
   and a point drag would feel unrelated to the tilted shape.
3. **Skew as a one-off move of the 4 points.** No new data, but skew and points are then one thing:
   resetting either loses the other. This contradicts the request.

## How it behaves

### Skew

- **Horizontal** is the lean of upright stems from vertical; positive leans right.
- **Vertical** is the rise of the baseline from horizontal; positive rises to the right.
- Both are what you see on an undistorted shape, including when combined: 20 and 13 give stems
  at 20 degrees on a baseline at 13 degrees. In canvas coordinates (y down), around the centre
  `(cx, cy)` of the flat frame:
  `x' = x - (y - cy) * tan(h)`, `y' = y - (x - cx) * tan(v)`.
- Range −44 to 44 degrees each, so the shape never collapses. Slider step is 1; the number field
  accepts one decimal.
- Skew is stored in degrees, so changing the text or the frame size keeps the angles.

### Points

- 4 corners. Edges are always straight.
- Converging is true perspective: baselines meet, letters shrink toward the narrow side. A
  non-convex shape falls back to Uniform, as today.
- Uniform spaces letters evenly along the edges.
- On a parallelogram the two look the same.
- Dragging works on what is visible: points follow the cursor on the skewed frame. Whole-degree
  snapping, the angle readout, guide snapping, Shift axis lock and "Move points vertically only"
  all refer to screen directions.

### Where it applies

- Plane off: Distortion edits the selected layer's points and skew.
- Plane on: Distortion edits the plane's points and skew. Layers lie flat; their own shape and
  skew are kept and return when the plane is released.
- Block members lie flat, so skew is disabled for them with the existing hint.
- Everything that follows the warp follows skew: typing caret and selection, boxes, leading,
  kerning cursor, letter points for guides, layer frames, SVG and PNG export, State icons.

### Panel

```
DISTORTION
[ Converging | Uniform ]
Skew horizontal   ──●──  [20]
Skew vertical     ──●──  [13]
[ ] Snapping
[ ] Move points vertically only
[x] Vertical trim
    [x] Cap height to baseline only
[ Reset skew ]
[ Reset distortion ]
```

- Reset skew zeroes the two angles only. Reset distortion returns the 4 corners only.
- Double-click on a corner resets that corner.
- Reset all settings clears both.
- One slider drag or number edit is one undo step. Undoing a skew step leaves the points alone,
  and undoing a point step leaves skew alone. As today, undoing a layer's shape step while the
  plane is on releases the plane, so the change can be seen.
- A new layer starts with no skew; a duplicate copies it.

### States

- A State saves the skew of every layer and of the plane.
- A State without skew applies as zero skew.
- Create set mirrors skew with the points: one mirror flips the sign of both angles, two mirrors
  leave them as they were.

## Saved data

- Saved state version becomes 12. The migration lives in `migrateStateShape()`, stays idempotent,
  and covers current settings, every layer, the plane, and every State and set.
- Each shape keeps its 4 corners. If any of its 8 edge points differed from straight, the original
  12 points are stored beside the shape and never read. They survive saving, State apply and
  duplication.
- Corners are not moved, so a shape with straight edges looks exactly as before.
- A message appears once when something was actually straightened: "Curved edges from the old
  editor were straightened." (my call)
- A missing skew means zero.

## Constraints

- Static site, classic scripts, no dependencies. Follow `CLAUDE.md`: new per-layer settings go in
  `LAYER_KEYS`; the plane's go through `envelope()`; bump `?v=` after CSS or JS edits.
- With the plane editor closed, text tools keep working through `shownPoint()` and
  `screenFlattener()`, with skew included.
- Nothing is pushed or published without the user's say-so.

## Done

- The three reference looks can be made from the panel.
- Skew and points each change and reset without losing the other.
- No edge points remain in the interface.
- Settings and States saved by version 11 open.
- `node --test tests/` passes, with new tests for the skew math, the migration and independence.
- Checked in the browser: normal canvas, plane open, plane closed with typing, SVG and PNG export.

## Left to the builder

Names of keys and functions, how skew is folded into the envelope mapping, tidying the geometry
that only curved edges needed, and where the shared math lives.
