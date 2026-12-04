# Free canvas: selection, several blocks, a bend per item

Date: 2026-12-04. Status: waiting for approval. Replaces the one block of
`2026-12-03-auto-layout-design.md` and the one plane of `2026-12-03-plane-mode-design.md`.

**(my call)** marks a point that was not discussed. Check those first.

## Intent

Work with layers as in a graphics editor: a free canvas where text layers are copied and moved
independently, selected by dragging an area, gathered into blocks, and bent one item at a time.

It is a large change, so it must be safe for the project as it stands and easy to roll back.

## Goals

- Select none, one or several items. Move, copy and delete what is selected.
- Several blocks. A block has an **Auto layout** switch.
- Each layer or block keeps its own bend. Plane is available only with one of them selected.
- Saved work and saved States open looking the same, with the one exception under "Saved work".
- Going back to the version published today loses nothing that was saved before the update.

## Non-goals

Blocks inside blocks, rotating or scaling as a whole, editing text or color of several layers at
once, locking, opacity, horizontal auto layout, an empty canvas with no layers.

## Failure, even if it works

Lost or changed saved work, letters that move when a saved composition opens, no way back,
today's typing, guides, kerning or export broken, one file that grows instead of new modules.

## Approaches

1. **Grow the current code (chosen).** Layers stay one list. Blocks are records beside it. Today's
   block and Plane code learns to work on a given block. Existing tools keep working; it lands in
   stages. Cost: the assumption that one layer is always selected must be handled with care.
2. Rebuild layers and blocks as one kind of nested object. Cleaner and ready for nesting, but it
   rewrites most files and carries the most risk to saved work.

The user asked for the safe way that can be rolled back, which is approach 1.

## Items and selection

An **item** is a free layer or a block. A block's members are not items until you step inside it.

| Selected | Canvas shows | Can do |
|---|---|---|
| Nothing | letters, guides | select, pan, zoom |
| A free layer | its 4 points, boxes, size and leading handles, as today | everything as today, Plane |
| A block | its outline and 4 points | move, copy, delete, bend, Plane |
| A layer inside a block | its boxes and handles, drawn through the block's bend | type and edit it |
| Several items | an outline around each | move, copy, delete, group |

- Click letters to select that item. Shift+click adds or removes it.
- Double-click a block to step inside it; double-click again to type. Esc steps back out: field,
  layer, block, nothing.
- Drag on empty canvas to draw a selection rectangle; items whose letter boxes it touches are
  selected **(my call: touching is enough)**. Shift adds. A click on empty canvas selects nothing.
- Move the view with a two-finger swipe or wheel (as now), Space+drag or the middle button.
- Dragging a selected item moves the whole selection. Shift keeps one axis. With Snapping on, a
  single free layer sticks to guides and the ruler zero as today, a block by its four points as
  seen, several items by the box around them **(my call)**. A member moved alone inside a bent
  block does not stick, as on today's bent canvas.
- Arrows move the selection by 1 px, with Shift by 10.
- The page opens with nothing selected **(my call: otherwise Export would save one layer by
  surprise)**.
- Selection is not saved and is not an undo step **(my call)**.
- Manual kerning works on one selected layer, as today.

## Copy, delete, add

- Option+drag moves a copy. Cmd+C and Cmd+V copy and paste, Cmd+D duplicates. Ctrl on other
  systems. Keys work in a Russian layout too.
- A copy of a block is a block with the same settings and bend. A copy of a layer inside a block
  joins that block below the original.
- A pasted or duplicated item sits 40 canvas units down and right of its source; if that is out of
  view, it lands in the middle of the view **(my call)**. The clipboard lives in this tab only
  **(my call)**.
- Delete or Backspace removes the selection (a selected guide goes first, as now). Cmd+A selects
  all items. The composition always keeps one layer, as today: deleting everything leaves the
  backmost one **(my call)**.
- **+ layer** adds above the selection, below its letters. Inside a block it joins that block. With
  nothing selected it goes to the middle of the view **(my call)**.
- Moving, copying, pasting, deleting, grouping, ungrouping, reordering and the Auto layout switch
  can be undone. A step restores only what it changed.

## Blocks

- **Group** (button above the list, or Cmd+G) gathers two or more selected layers. With one block
  and some free layers selected, they join that block. With two blocks selected Group is
  unavailable **(my call)**.
- **Ungroup** (button, or Cmd+Shift+G) frees the members where they are; each gets its own shape
  back and the block's bend is gone.
- Members are drawn flat inside the block and bend only with it. Their own shapes are kept.
- A new block has Auto layout **off** and a straight bend: nothing moves, except that members'
  own shapes are set aside **(my call: off)**.
- Switching Auto layout **on** orders members by their height on the canvas, then stacks them with
  one gap and one alignment, with today's measuring and defaults. The block's current top and
  alignment edge stay put. Switching it **off** leaves everything where it is.
- With Auto layout on, dragging a member inside the block moves the block, as today. With it off,
  a member moves alone **(my call)**.
- A block with no members left is gone. One member is allowed. Hide on a block's row hides all of
  it; its frame covers only visible members.
- The block's bend follows its frame as the Plane does today: edge angles stay, so with Auto
  layout off, moving one outer member can shift how the others sit on the curve.

## Panel

```
LAYERS                        [Group]  [+ layer]
 Block 1                         Hide  Copy  ×
    ALPHA                        Hide  Copy  ×
    beta                         Hide  Copy  ×
 GAMMA                           Hide  Copy  ×

BLOCK                          (a block or a member selected)
 Auto layout  [on]    Gap [20]    [left][center][right]
 [Ungroup]
```

- Top row is the front. A block's members are always together in the list. Rows are dragged to
  reorder; dragging a layer into or out of a block makes it join or leave **(my call)**. The
  **Block** button of each row is removed. Blocks are named Block 1, Block 2; no renaming.
- Gap and alignment show only with Auto layout on.
- **Text** and **Text color** act on one selected layer; otherwise they are greyed out with a hint.
- **Distortion** acts on the selected free layer or block. For a layer inside a block it is greyed
  out with a hint. Vertical trim and Cap height to baseline stay per layer.
- **Release plane** is removed: Reset distortion straightens, Ungroup returns own shapes.

## Plane: the flat editor

- The **Plane** button is available with one free layer or one block selected; for a layer inside
  a block it opens the block **(my call)**.
- It splits the canvas as today. Left: only that item, flat, with all text and layout tools; for a
  block, its members can be selected, moved and typed in there. Right: the whole canvas with every
  bend, the 4 points of the selected item, and selecting and moving items; no typing.
- Selecting another item on the right switches the left side to it. Selecting nothing or several
  items closes the editor **(my call)**.
- A single layer's bend is the 4 points and skew it already has; the editor only shows it flat
  beside the result.
- Closing the editor keeps the bend. Without it, one canvas: a selected block shows its points, and
  typing inside a bent block works on the bent letters, as today with a closed Plane.
- The flat editor keeps one list of its own guides for all items; canvas guides stay as they are
  **(my call)**. The divider's place is remembered. Whether the editor was open is not saved.

## The view

The view no longer re-fits itself after edits. It fits on opening the page, on the Fit button, the
0 key or a double-click on empty canvas, on applying a State, and on opening or closing the flat
editor. Resizing the window keeps the zoom and centre **(my call)**.

## Export, States, Reset

- Export saves the selection if there is one, otherwise all visible layers. The buttons say which.
  A selected layer inside a block exports with the block's bend applied to it.
- A State holds the whole composition with its blocks.
- **Create set** mirrors free layers as today. A block's bend is mirrored and the block moves to
  the mirrored place as one unit; what is inside stays.
- Reset all settings keeps layers, texts, fonts, places, blocks and their Auto layout settings;
  shapes and colors reset.

## Saved work

| Saved today | Opens as |
|---|---|
| Layers, no block, no Plane | the same layers |
| The block, no Plane | a block with Auto layout on, same gap and alignment |
| Plane, no block | one block of all layers, Auto layout off, bent as the Plane was |
| Plane, every layer in the block | that block, Auto layout on, bent as the Plane was |
| Plane, block and free layers | one block of all layers, Auto layout **off**, nothing moves |

- Saved States follow the same table.
- The exception, as decided: in the last row the former block no longer re-spaces itself.
- Where free layers sat between members in the list, they go below the block, since members must
  be together. Only overlapping letters of different colors could look different **(my call)**.
- Points of a Plane that was released are not carried over; they remain in the old save below.
- Old curved edges stay stored, as now.

## Safety and rolling back

- **Saved data.** The new version reads today's settings and States once and writes only under new
  names. Today's saves are never changed. Fonts are stored as before. Going back to today's version
  shows the work as it was at the moment of the update; work made after it is kept under the new
  names and returns with the new version. Changes made in the old version after going back do not
  carry forward again. **Clear** erases both.
- **Code.** The version published today is marked with the git tag `before-layers`. All work stays
  on this branch, one stage per set of commits. Nothing is published without the user's word;
  publishing is one merge, so one revert takes it back.
- **Testing** runs on a local preview, which has its own storage and cannot touch the live site's.

## Stages

Each leaves the app working, with `node --test tests/` passing and a browser check.

0. Tag, new storage names, tests that today's saves still open.
1. Free canvas: selection of none, one or several, rectangle, panning, move, copy, delete, view
   stays put.
2. Several blocks: model, Auto layout switch, list, Group and Ungroup, carry-over of the block.
3. Bend per block, the flat editor for one item, carry-over of the Plane.
4. States, mirrored sets, Reset, export of the selection, full browser pass including how the
   screen looks during drags.

## Constraints

No build step, classic scripts, rules of `CLAUDE.md`. New behaviour goes in new files; pure logic
(selection, rectangle hits, block records, carry-over) gets `node --test` checks first. Dragging
must stay as quick as now: unchanged items are drawn from cache. Nothing saved may depend on the
current pane. `?v=` in `index.html` is bumped.

## Left to the builder

File and function names, how the selected layer stays checked out when nothing is selected,
undo step formats, caching, markup and styling.
