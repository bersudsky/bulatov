> **Superseded** by 2026-12-04-free-canvas-design.md (blocks with auto layout). Current behaviour: `docs/product.md`.

# Auto layout: one block of layers

## Intent

Combine separate text layers into one block. Inside it the gaps between layers stay equal when
type size, text or font changes, and all layers align left, center or right together. Layers keep
their own fonts, sizes and colors.

## Goals

- One block; the user chooses which layers are in it. The others stay free.
- One gap for the whole block, in canvas px, measured between letter edges.
- One alignment for the whole block.
- Live: the block rearranges as soon as anything that changes a layer's size changes.
- The block is flat and bends only as a whole, through Plane.

## Non-goals

- Several blocks, nested blocks, horizontal rows.
- A different gap between particular layers.
- Fitting layer widths to each other (justifying by type size).
- Changing how fields inside one layer are spaced.

## Approaches

1. **The block writes positions into its layers (chosen).** Export, states, undo, guides and Plane
   see ordinary layer positions. A layer taken out stays where the block left it.
2. **The block adds an offset while drawing.** A layer taken out would jump back, but everything
   that reads positions would have to know the offset, and one layer's drawing would depend on
   measuring the others.
3. **One layer with a color per field.** Dropped: the layers would stop being separate in the list.

The user picked 1, one block with chosen layers, bent only as a whole.

## Behaviour

### Membership

- Each row of the Layers list gets a **Block** button, lit for members.
- Top row of the list is the top of the block. When a layer joins, it moves in the list to match
  its current vertical place among the members, so joining does not shuffle the picture
  (my call). Dragging rows afterwards reorders the block.
- The first layer to join sets where the block is: its alignment edge and its top. When the last
  member leaves, the block is gone and the next join starts it anew.
- A layer added while a member is selected joins the block right below it. A copy of a member
  joins right below the original (my call).
- A hidden member takes no space. A member with no letters takes no space and no gap; its cursor
  stands in its place in the block.
- A deleted member leaves no hole.

### Measuring

- Vertical: from the cap line of the layer's first non-empty row to the baseline of its last.
  Letters below the baseline and lowercase-only text do not change the measure.
- Horizontal: the outermost edges of the letter outlines.
- The gap is the distance from one member's bottom to the next member's top. Default 20,
  negative values allowed.

### Alignment

- Left, center or right lines up the members' horizontal edges or middles. Default center.
- Choosing it also gives the fields of every member the same alignment, and so does joining.
  A field's own alignment can still be changed afterwards (my call).
- The block's anchor is that alignment line and the block's top, so size changes grow it
  downward and away from the line without drift. Switching alignment does not move the block.

### Distortion

- A member's own distortion is set aside, as in Plane mode, and returns when it leaves.
- With Plane off the block is straight; a selected member shows no 12 points, and the Distortion
  section says the layer is in the block and that Plane bends it (my call).
- With Plane on, the block and the free layers bend together as now.

### Canvas

- Dragging or nudging any member moves the whole block. It snaps to guides and the ruler zero by
  the block's box (my call).
- Resizing a field by its corner marker and typing rearrange the block live, without refitting
  the zoom.

### Panel

Under the Layers list, shown while the block has a member: a **Block** row with **Gap** (number,
scrubbable) and the three alignment buttons.

## Saving, undo, states

- Membership belongs to the layer; gap, alignment and anchor belong to the composition. All are
  saved with settings and in States. Old settings and states open with no block.
- Joining, leaving and moving the block are undo steps; joining or leaving undoes positions, list
  order and field alignment together. Gap and alignment changes are not steps, like the other
  panel controls.
- Reset all keeps the block, its gap and its alignment, as it keeps layer places.
- Mirrored sets with Plane off move the block to the mirrored place as one unit; its order and
  alignment stay. With Plane on only the plane mirrors, as now.
- SVG and PNG export need no change of format.

## Constraints

- No build step, classic scripts, rules of CLAUDE.md. New logic in its own file; the arranging
  itself is a pure function with tests.
- Measuring must not slow dragging noticeably: measure unselected members once until they change.
- Nothing that is saved may depend on the current pane.

## Left to the builder

File and function names, where the rearrange is called from, caching, markup and styling.
