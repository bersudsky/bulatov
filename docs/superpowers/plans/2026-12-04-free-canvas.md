# Free Canvas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Selection of none/one/several on a free canvas, several blocks with an Auto layout switch,
a bend per item with a flat editor, with today's saved work opening the same and a way back.

**Architecture:** Layers stay a flat list in `S.layers`; blocks are records in `S.blocks`, a layer
names its block in `blk`. Selection is separate runtime state; `S.layer` stays the checked-out
working layer, and layer tools act only when exactly one layer is selected. The global plane becomes
a bend stored on each block; the split view edits one item.

**Tech Stack:** classic scripts, SVG, `node --test`. No dependencies, no build.

**Spec:** `docs/superpowers/specs/2026-12-04-free-canvas-design.md`

## Global Constraints

- Rules of `CLAUDE.md`; interface text English, no middle dot; spacing `--s1..--s5`; bump `?v=`.
- Today's storage keys `typewarp:state` and `typewarp:presets` are never written by the new version.
- `node --test tests/` passes after every task (360 tests today). Tests that describe replaced
  behaviour are rewritten in the task that replaces it, not deleted without a successor.
- Nothing saved depends on the current pane. `migrateStateShape()` stays idempotent.
- No subagents unless the user asks. Commit per task. Nothing is pushed.

## Review Focus

1. An old save with a Plane, a block, free layers, skew and a hidden layer: letters land exactly
   where they did (golden test, Task 1; checked again in Tasks 6 and 9).
2. Delete or paste while typing on the canvas: Backspace edits text, never removes the layer (Task 4).
3. Cmd+C / Cmd+V with focus in a panel field: the browser's own copy, no layer copied (Task 4).
4. Undo after the selected or entered thing is gone: selection is pruned, no crash (Task 3).
5. A layer with no letters inside a rectangle, a group or a bent block: no crash, never traps the
   selection (Tasks 3, 7).

---

### Task 1: Way back: tag, golden exports, new storage names

**Files:** Modify `js/storage.js`, `js/presets.js`. Create `tests/golden.test.js`,
`tests/fixtures/saves-v12.js`, `tests/fixtures/golden-v12.json`, `tests/storage-keys.test.js`.

**Interfaces — produces:** `K_STATE='typewarp:state2'`, `K_OLD_STATE='typewarp:state'`,
`K_PRESETS='typewarp:presets2'`, `K_OLD_PRESETS='typewarp:presets'`;
`readSaved(key, oldKey) -> Promise<{key,value}|null>` (old only when new is absent).
`fixtures/saves-v12.js` exports `SAVES = {plain, block, planeFree, planeBlock, planeMixed}`
(payloads `v:12`; `planeMixed` has skew, a bent corner, a hidden layer, a two-member block).

- [ ] `git tag before-layers 133c8b6`
- [ ] Write fixtures; generate `golden-v12.json` once from today's code (`svgString()` per save,
  `expFrame:false`); test `today's saves export as before` compares every path coordinate within 0.02.
- [ ] Failing tests: `new version reads today's save and writes only the new name`,
  `a new save wins over the old one`, `Clear removes both state copies and keeps states`,
  `states are copied on first change, the old list is untouched`.
- [ ] Implement `readSaved`; use it in `restore()` and `loadPresets()`; `forgetAll()` deletes both.
- [ ] `node --test tests/` PASS; commit.

### Task 2: The view stays put

**Files:** Modify `js/viewport.js` and every caller of `refit()`. Test `tests/view-stays.test.js`.

**Interfaces — produces:** `resizedView(view, fromW, fromH, toW, toH) -> view` (same centre, same
units per pixel), used on window resize and divider release.

- [ ] Failing tests: `a panel edit leaves the view alone` (change tracking, text, add layer);
  `resizing keeps centre and zoom`.
- [ ] Replace `refit()` with `render()` everywhere except: first font load, applying a State,
  opening or closing the flat editor. Commit.

### Task 3: Selection

**Files:** Create `js/selection-math.js`, `js/selection.js`, `css/selection.css`,
`tests/selection-math.test.js`, `tests/selection.test.js`. Modify `layers-view.js`, `layers-panel.js`,
`render.js`, `resize.js`, `leading.js`, `boxes.js`, `handles.js`, `controls.js`, `block-panel.js`,
`colors.js`, `index.html`, `tests/layers-setup.js` (setup selects the first layer).

**Interfaces — produces:**
- pure: `toggled(list,id)`, `rectOf(a,b) -> {x0,y0,x1,y1}`, `polyTouchesRect(poly,rect) -> bool`.
- `itemOf(uid)` (block id when the layer is in a block that is not entered, else uid; until Task 5
  the one block's id is `'block'`), `itemLayers(id) -> uid[]`.
- `selected() -> id[]`, `entered() -> blockId|''`, `setSelection(ids, inside)`, `selectLayer(uid)`
  (that layer alone, entering its block), `selectedUids() -> uid[]`, `focusLayer() -> uid|null`,
  `layerFocused() -> bool`, `stepOut() -> bool`, `pruneSelection()`.

- [ ] Failing tests, pure: toggle twice is identity; polygon inside rect, rect inside polygon,
  crossing edges, apart.
- [ ] Failing tests: `page starts with nothing selected`; `no handles, boxes or size markers without
  a focused layer`; `two selected layers give no focus`; `a block is one item until entered`;
  `Esc steps out field, layer, block, nothing`; `undo of an add prunes the selection`;
  `a layer with no letters can be selected from the list and left`.
- [ ] Implement; Text, Text color and Distortion groups get class `idle` with a hint when they have
  nothing to act on; list rows highlight by selection, Shift or Cmd click toggles. Commit.

### Task 4: Rectangle, panning, move, copy, delete

**Files:** Create `js/marquee.js`, `js/item-ops.js`, `tests/marquee.test.js`, `tests/item-ops.test.js`.
Modify `handles.js`, `layers-view.js`, `viewport.js`, `layers.js`, `layers-panel.js`.

**Interfaces — produces:**
- `itemsInRect(rect) -> id[]` (screen rect, current scope); `startMarquee(ev)`; `spaceHeld() -> bool`.
- `copyItems(ids) -> clip`, `pasteClip(clip, {dx,dy}) -> newIds`, `duplicateItems(ids) -> newIds`,
  `removeItems(ids) -> bool`; pure `pasteOffset(box, view) -> {dx,dy}` (40,40, else view centre).
- `selectionMover() -> {name, to(dx,dy), moved(), at()}`, `moveStep()` now
  `{op:'move', places:[{uid,x,y}], blocks:[{id,x,top,align}]}`;
  `{op:'added', uids, blocks, sel, inside}`, `{op:'removed', entries:[{record,index}], blocks, sel, inside}`.

- [ ] Failing tests: rectangle picks what it touches, Shift adds, empty click clears; space or middle
  button pans; drag moves all selected with one undo step; Shift keeps an axis; Option-drag moves a
  copy and one undo removes it, no copy without movement; paste offset in and out of view; copy of a
  block member joins below; deleting everything keeps the backmost layer; Backspace while typing and
  Cmd+C inside an input do nothing to layers; keys by `ev.code`.
- [ ] Implement; selection outline overlay for several items; keys Cmd/Ctrl C V D A, Delete,
  arrows. In today's right (bent) pane empty drag still pans. Commit.
- [ ] Browser check on a local preview, looking at the screen during drags.

### Task 5: Several blocks

**Files:** Modify `js/block.js`, `js/block-math.js`, `js/block-panel.js`, `js/layers.js`,
`js/layers-panel.js`, `js/state.js`, `js/storage.js`, `js/layers-view.js`, `js/presets.js`,
`js/selection.js`, `js/item-ops.js`, `index.html`, `css/layers.css`. Create `js/carry-over.js`,
`tests/blocks.test.js`, `tests/carry-over.test.js`. Rewrite `tests/block*.test.js`.

**Interfaces — produces:**
- State: `S.blocks = [{id, auto, gap, align, x, top}]`; layer key `blk` (`''` free) replaces
  `stack`; `S.block` and `S.stack` are gone; payload `v:13`.
- `blockById(id)`, `blockMembers(id)` (top first), `shownMembers(id)`, `blockBounds(id)`,
  `settleBlocks()`, `moveBlock(b, from, dx, dy)`, `canGroup(ids)`, `groupItems(ids) -> id|null`,
  `ungroup(id)`, `setAuto(id,on)`, `setBlockAlign(id,align)`, `joinBlock(uid,id)`,
  `leaveBlock(uid)`, `pruneBlocks()`, `blocksStep()` / `{op:'blocks'}` undo.
- pure in block-math: `gathered(list, id)` (members move up to the topmost one, order kept),
  `dragPlan(list, from, to) -> list` over `{uid,blk}` back to front.
- carry-over: `carryBlock(st)` — `stack` members become `{id:'b1', auto:true, gap, align, x, top}`.

- [ ] Failing tests: group keeps places and is auto off; auto on orders by height and keeps top and
  alignment edge; auto off keeps places; free-block move shifts members, member drag inside moves it
  alone; auto member drag moves the block; one block plus layers joins, two blocks cannot group;
  ungroup returns own shapes; empty block disappears; drag plan in, out and whole block; every step
  undoes; carry-over of `SAVES.block` is idempotent and golden `block` and `plain` still match.
- [ ] Implement; list shows block header rows with indented members, **Group** button, Block section
  (Auto layout switch, Gap, alignment, Ungroup); per-row Block button removed. Commit; browser check.

### Task 6: A bend on each block

**Files:** Create `js/bend.js`, `tests/bend.test.js`. Modify `plane.js`, `render.js`,
`layers-view.js`, `geometry.js`, `handles.js`, `controls.js`, `letter-points.js`, `export.js`,
`resize.js`, `typing.js`, `carry-over.js`, `storage.js`, `state.js`.

**Interfaces — produces:**
- block record gains `h, skew, mode, frame` (and `curved` kept).
- `blockFrame(id, shapes)`, `settleBends(shapes)`, `blockMapper(b, rect)`,
  `composeShapes(shapes, rough) -> shapes` (members mapped, boxes too; a straight bend returns the
  shape itself), `hostBlock() -> block|null`, `bendOwner() -> {h,skew,mode,box,block|null}|null`,
  `envelope()`, `shownPoint`, `screenFlattener`, `bendSnapshot()` / `{op:'bend', blk, h, frame}`.
- `ownWarpUV(u,v,box)` is what shapes are built with; `warpUV` is identity on the flat pane.
- carry-over: `carryPlane(st)` per the spec's "Saved work" table; produces `st.editor={split,guides}`,
  removes `st.plane`.

- [ ] Failing tests: selected block has 4 points on its frame; dragging one bends members only; frame
  change keeps edge angles; undo and Reset distortion act on the block, own layer shapes untouched;
  typing and handles inside a bent block map there and back (error < 0.5 px); export bends; all five
  golden saves match after carry-over; mixed save becomes one auto-off block, free layers between
  members end below, carry-over idempotent.
- [ ] Implement; remove global plane branches (`planeOn`, `flatMember`, **Release plane**). Commit.

### Task 7: The flat editor for one item

**Files:** Modify `plane.js`, `panes.js`, `selection.js`, `guides.js`, `view-toggles.js`,
`render.js`, `layers-view.js`, `marquee.js`, `index.html`, `css/panes.css`. Rewrite
`tests/plane*.test.js`, `tests/panes*.test.js` as `tests/editor*.test.js`.

**Interfaces — produces:** `editorTarget() -> id|null`, `canOpenEditor() -> id|null`,
`openEditor()`, `closeEditor()`, `toggleEditor()`, `followSelection()`,
`flatShape(shape) -> shape`; `paneRole()` is `'normal'` (closed), `'flat'` (left), `'bent'` (right);
`S.editor = {split, guides}`; whether it is open is not saved.

- [ ] Failing tests: Plane unavailable with none or several; for a member it opens the block; left
  pane draws only the target, flat; right pane draws everything with 4 points on the target; picking
  another item on the right retargets, picking nothing or several closes; flat guides belong to the
  editor; saved state is the same whichever pane is current; an empty-lettered target opens and
  closes without error.
- [ ] Implement. Commit. Browser check: split view, free layer and block, during drags.

### Task 8: States, mirrored sets, Reset, export of the selection

**Files:** Modify `presets.js`, `controls.js`, `layers.js`, `export.js`, `index.html`.
Test `tests/states-blocks.test.js`, `tests/export-selection.test.js`.

**Interfaces — produces:** `mirrorLayers(layers, rects, flipX, flipY, blocks)` (free layers as
today; each block mirrors `h` and `skew` and moves as one unit to the mirrored place),
`exportUids() -> uid[]`, `svgString(scale, uids)`.

- [ ] Failing tests: state round trip keeps blocks and bends; old state with a Plane applies as a
  block; applying a state without blocks clears them; mirror twice is identity; Reset all keeps
  blocks and auto settings, straightens; export of a selection, of a member inside a bent block, of
  nothing (all visible); button labels say `Download selection SVG` / `Download SVG`.
- [ ] Implement, including state icons with one silhouette per block. Commit.

### Task 9: Finish

- [ ] Update `CLAUDE.md` (file map, wiring rules), bump `?v=` to 31, `node --test tests/`.
- [ ] Local preview: seed the old keys from `SAVES.planeMixed`, reload, compare with golden, confirm
  old keys unchanged; walk the spec's selection table; look at the screen mid-drag; console clean.
- [ ] Read the whole diff once as a reviewer; fix; commit.
