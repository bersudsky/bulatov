# Auto Layout Block Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One block of chosen layers with an equal gap between letter edges and a shared alignment.

**Architecture:** A pure function turns the members' measured boxes into positions. `recompute()` writes those
positions into the layers before it builds the selected one, so export, states, guides and Plane see ordinary
layer positions. Members are flat, like layers under Plane.

**Tech Stack:** classic `defer` scripts, no build; `node --test tests/`.

**Spec:** `docs/superpowers/specs/2026-12-03-auto-layout-design.md`

## Global Constraints

- Follow CLAUDE.md: one shared global scope, no modules; `L.font` is an id; interface text English, never «·»;
  spacing `--s1..--s5`, vertical gaps 8px; type 11/12/14, weights 400 and 600.
- Code comments in Russian, as in the codebase.
- Defaults: gap 20 (canvas px, negative allowed), alignment center.
- Vertical measure: cap line of the first non-blank row to baseline of the last. Horizontal: ink of the outlines.
- Nothing saved depends on the current pane.
- TDD for every task; `node --test tests/` green at every commit (276 tests before Task 1).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Do not push.

## Review Focus

- A member's font is not parsed yet at startup: the block settles again when it loads and its anchor does not creep. (Test in Task 2: repeated recompute and a default font change keep `S.block.x/top`.)
- All members blank or hidden: nothing throws, positions stay. (Task 1.)
- The selected layer is a member while another is exported or saved: the selected layer, `PREV` and `geo` are untouched. (Task 2.)
- Delete a member, undo: it returns to its slot. (Task 3.)
- A state saved before this feature, applied while a block exists: opens with no block. (Task 5.)

---

## Files

| File | Responsibility |
|---|---|
| `js/block-math.js` (new) | Pure: positions, bounds, anchor edge, list place of a joining layer. |
| `js/block.js` (new) | Members, measuring, settling, join, leave, align, move, block undo step. |
| `js/block-panel.js` (new) | Block buttons' actions, the Block row under the list, the Distortion hint. |
| `js/state.js`, `layers.js`, `layers-view.js`, `geometry.js`, `render.js`, `controls.js`, `presets.js`, `layers-panel.js` | Hooks. |
| `index.html`, `css/layers.css`, `CLAUDE.md`, `tests/layers-setup.js` | Markup, styles, map, harness. |

Script order: `block-math.js` and `block.js` after `layers.js`; `block-panel.js` after `layers-panel.js`.
`tests/layers-setup.js` FILES gets `js/block-math.js`, `js/block.js` after `js/layers.js`.

---

### Task 1: Block arithmetic

**Files:** Create `js/block-math.js`, `tests/block-math.test.js`.

**Interfaces — Produces:**
- A box is `{x0,x1,top,bottom}`.
- `arrangeBlock(items, block) -> {uid:{x,y}}`; `items` top to bottom, each `{uid, box, empty}`, `box` relative to the layer's own `x,y`; `block = {gap, align, x, top}`. An `empty` item (box `{x0:0,x1:0,top:-cap,bottom:0}`) is placed at the running cursor and advances nothing.
- `boxesUnion(boxes) -> box|null`
- `alignEdge(box, align) -> number` (left `x0`, center middle, right `x1`)
- `joinPlace(memberTops, top) -> number`: how many of the members (tops listed top to bottom) the joining layer goes under.

- [ ] **Step 1: Failing tests**

```js
const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/block-math.js']);
const item = (uid, w, h, extra) => Object.assign({uid, box:{x0:-w/2, x1:w/2, top:-h, bottom:0}}, extra);
const three = () => [item('a',100,70), item('b',40,35), item('c',100,70)];
const run = (items, align) => plain(c.arrangeBlock(items, {gap:20, align, x:10, top:-70}));

test('equal gaps between letter edges whatever the heights', () => {
  assert.deepEqual(run(three(), 'center'), {a:{x:10,y:0}, b:{x:10,y:55}, c:{x:10,y:145}});
});
test('left and right line up the edges on the anchor', () => {
  assert.deepEqual([run(three(),'left').a.x, run(three(),'left').b.x], [60,30]);
  assert.deepEqual([run(three(),'right').a.x, run(three(),'right').b.x], [-40,-10]);
});
test('a blank member takes no space and no gap, and stands in its slot', () => {
  const items = [item('a',100,70), {uid:'e', empty:true, box:{x0:0,x1:0,top:-35,bottom:0}}, item('c',100,70)];
  const p = run(items, 'center');
  assert.deepEqual([p.e, p.c.y], [{x:10,y:55}, 90]);
});
test('nothing but blanks, or nothing at all', () => {
  assert.deepEqual(run([], 'center'), {});
  assert.deepEqual(run([{uid:'e', empty:true, box:{x0:0,x1:0,top:-35,bottom:0}}], 'left').e, {x:10,y:-35});
  assert.equal(c.boxesUnion([]), null);
});
test('union, anchor edge and the place of a joining layer', () => {
  const u = c.boxesUnion([{x0:0,x1:10,top:0,bottom:5}, {x0:-4,x1:6,top:7,bottom:9}]);
  assert.deepEqual(plain(u), {x0:-4,x1:10,top:0,bottom:9});
  assert.deepEqual([c.alignEdge(u,'left'), c.alignEdge(u,'center'), c.alignEdge(u,'right')], [-4,3,10]);
  assert.deepEqual([c.joinPlace([0,100], -5), c.joinPlace([0,100], 50), c.joinPlace([0,100], 500), c.joinPlace([], 1)], [0,1,2,0]);
});
```

- [ ] **Step 2:** `node --test tests/block-math.test.js` fails (file missing).
- [ ] **Step 3:** Write `js/block-math.js` with the four functions.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit "Add the arithmetic of the block".

---

### Task 2: The block settles its layers

**Files:** Create `js/block.js`, `tests/block.test.js`. Modify `js/state.js` (`DEF.block`, `S.stack:false`), `js/layers.js` (`'stack'` in `LAYER_KEYS`; `adoptLayers()` makes every record's `stack` a boolean; `var AWAY = 0`), `js/layers-view.js` (`withLayer` counts `AWAY` around `fn`; `settleLayers` calls `settleBlock()` first), `js/render.js` (`recompute()` starts with `if(!AWAY) settleBlock()`), `js/geometry.js` (`warpUV` is identity when `S.stack`), `tests/layers-setup.js`.

**Interfaces — Consumes:** Task 1. **Produces:**
- `S.block = {gap:20, align:'center', x:0, top:0}`; per layer `S.stack`.
- `isMember(r) -> bool` (reads `S.stack` for the selected record)
- `blockMembers() -> records`, top of the list first, hidden ones included
- `measureLayer() -> {box, empty}` of the checked-out layer, relative to `S.x,S.y`; cached on a key of everything in `layerKey` except `x,y`
- `memberBox(uid) -> box` in canvas coordinates
- `blockBounds() -> box|null` over visible, non-blank members
- `settleBlock()`: writes positions of visible members; returns at once with no member; never re-enters

- [ ] **Step 1: Failing tests** (`tests/block.test.js`)

```js
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const make = () => two(setup(EXTRA));
/* оба слоя уже в блоке: A сверху, BBBBBB под ним */
function blocked(){
  const c = make();
  c.S.stack = true; c.layerRecord('b').stack = true;
  c.S.layers.reverse();                       /* верх списка — верх блока */
  c.S.block = {gap:20, align:'center', x:0, top:-70};
  c.recompute();
  return c;
}
const at = (c, uid) => uid === c.S.layer ? [c.S.x, c.S.y] : [c.layerRecord(uid).x, c.layerRecord(uid).y];

test('members are stacked with the gap between letter edges', () => {
  const c = blocked();
  assert.deepEqual(plain([at(c,'l1'), at(c,'b')]), [[0,0],[0,55]]);
});
test('a size change keeps the gap and the top of the block', () => {
  const c = blocked(); c.S.lines[0].scale = 200; c.recompute();
  assert.deepEqual(plain([at(c,'l1'), at(c,'b')]), [[0,70],[0,125]]);
});
test('a change in an unselected member settles too', () => {
  const c = blocked(); c.layerRecord('b').lines[0].scale = 100; c.openLayer('b'); c.recompute();
  c.openLayer('l1'); c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,90]);
});
test('a hidden member takes no space', () => {
  const c = blocked(); c.openLayer('b'); c.layerRecord('l1').visible = false; c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,-35]);
});
test('a member is flat and keeps its own points', () => {
  const c = make(); c.S.h.c10 = [1,-0.5]; c.S.stack = true; c.recompute();
  assert.deepEqual(plain([c.warpUV(1,0), c.S.h.c10[1] !== 0]), [[1,0],true]);
});
test('repeated settling and a new default font do not move the anchor', () => {
  const c = blocked(); c.recompute(); c.useWideFont(); c.recompute();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'l1')[1]]), [0,-70,0]);
});
test('saving and exporting leave the selected layer and its frame alone', () => {
  const c = blocked(); const before = JSON.stringify([c.S.layer, c.S.lines, c.PREV, c.geo.d]);
  c.packState(); c.svgString();
  assert.equal(JSON.stringify([c.S.layer, c.S.lines, c.PREV, c.geo.d]), before);
});
```

- [ ] **Step 2:** Run; fails on `settleBlock`/positions.
- [ ] **Step 3:** Implement. `measureLayer`: vertical from `lineLayout()` rows whose text is not blank (`r.y - r.capK*r.size*r.vs`, `r.y`), horizontal from min and max of `flatten(buildPath(), 2)` points; blank layer: cap of the main field. `settleBlock` measures other members inside `withLayer`.
- [ ] **Step 4:** `node --test tests/` green.
- [ ] **Step 5:** Commit "Settle block layers before drawing".

---

### Task 3: Joining, leaving, aligning, undo

**Files:** Modify `js/block.js`, `js/layers.js` (`addLayer`, `duplicateLayer`: a member's new layer goes at the source's index, which is below it in the list; `addLayer` gives its field `S.block.align`; `undoLayerStep` handles `op:'block'`), `js/controls.js` (`resetAllSettings` keeps `block`). Test: `tests/block.test.js`.

**Interfaces — Produces:**
- `joinBlock(uid)`, `leaveBlock(uid)`: change data and call `recompute()`; each pushes one undo step
- `setBlockAlign(align)`: anchor moves to that edge of `blockBounds()`, every member's fields get `align`; no undo step
- `blockStep() -> JSON` `{op:'block', block, order:[uid], layers:[{uid,x,y,stack,aligns:[]}]}`, restored by `restoreBlock(u)`

- [ ] **Step 1: Failing tests**

```js
const order = c => c.S.layers.map(r => r.uid);
function joined(){ const c = make(); c.joinBlock('l1'); c.joinBlock('b'); return c; }

test('the first member sets the block, the next one takes its place by height', () => {
  const c = joined();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, order(c), at(c,'l1'), at(c,'b')]), [0,-70,['b','l1'],[0,0],[0,55]]);
});
test('a layer that stood higher joins on top', () => {
  const c = make(); c.layerRecord('b').y = -500; c.joinBlock('l1'); c.joinBlock('b');
  assert.deepEqual(plain([order(c), at(c,'b'), at(c,'l1')]), [['l1','b'],[0,-35],[0,55]]);
});
test('alignment moves the layers, not the block, and reaches their fields', () => {
  const c = joined(); c.setBlockAlign('left');
  assert.deepEqual(plain([c.S.block.x, at(c,'l1')[0], at(c,'b')[0]]), [-75,-50,0]);
  assert.deepEqual(plain([c.S.lines[0].align, c.layerRecord('b').lines[0].align]), ['left','left']);
});
test('leaving keeps the place and brings back the shape', () => {
  const c = make(); c.layerRecord('b').h.c10 = [1,-0.5]; c.joinBlock('l1'); c.joinBlock('b');
  c.leaveBlock('b');
  assert.deepEqual(plain([c.layerRecord('b').stack, at(c,'b'), c.layerRecord('b').h.c10]), [false,[0,55],[1,-0.5]]);
});
test('undo of joining returns positions, order and field alignment', () => {
  const c = make(); c.joinBlock('l1'); c.setBlockAlign('left');
  c.joinBlock('b'); c.undo();
  assert.deepEqual(plain([c.layerRecord('b').stack, at(c,'b'), order(c), c.layerRecord('b').lines[0].align]),
                   [false,[300,200],['l1','b'],null]);
});
test('a new layer and a copy join right below a member', () => {
  const c = joined(); const n = c.addLayer(999); c.recompute();
  assert.deepEqual(plain([order(c), n.stack]), [['b',n.uid,'l1'],true]);
  const d = c.duplicateLayer('l1'); c.recompute();
  assert.deepEqual(plain(order(c)), ['b',n.uid,d.uid,'l1']);
});
test('a deleted member leaves no hole and returns on undo', () => {
  const c = joined(); c.deleteLayerAction('l1');
  assert.deepEqual(plain(at(c,'b')), [0,-35]);
  c.undo(); c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,55]);
});
test('after the last member leaves, the next one starts the block anew', () => {
  const c = make(); c.joinBlock('l1'); c.leaveBlock('l1'); c.joinBlock('b');
  assert.deepEqual(plain([c.S.block.x, c.S.block.top]), [300,165]);
});
test('Reset all keeps the block, its gap and alignment', () => {
  const c = joined(); c.S.block.gap = 40; c.setBlockAlign('right'); c.resetAllSettings();
  assert.deepEqual(plain([c.S.block.gap, c.S.block.align, c.S.stack]), [40,'right',true]);
});
```

- [ ] **Step 2:** Run; fails on `joinBlock`.
- [ ] **Step 3:** Implement. `block` steps go through the existing `u.op` branch of `restoreSnapshot` (then `refit`).
- [ ] **Step 4:** `node --test tests/` green.
- [ ] **Step 5:** Commit "Join, leave and align the block".

---

### Task 4: The canvas

**Files:** Modify `js/layers-view.js` (`moveSession`, `nudgeLayer`, `moveStep`, `layerCorners`, `layerSnapPoints`), `js/layers.js` (`move` undo restores `u.block`), `js/block.js`, `js/render.js` (`drawPane` draws no frame or points when `paneRole()==='normal' && S.stack`), `js/controls.js` (`resetDistortion` and `setDistortionMode` do nothing for that case). Test: `tests/block.test.js`.

**Interfaces — Produces:**
- `flatMember() -> bool`: `S.stack && !planeOn()`
- `moveBlock(from, dx, dy)`: `S.block.x/top = from.x+dx / from.top+dy`, no draw
- A member's move step is `{op:'move', uid, x, y, block:{x,top}}`
- A member's snap points: the four corners of `blockBounds()` and `{x:S.block.x, y:S.block.top}`

- [ ] **Step 1: Failing tests**

```js
test('nudging a member moves the whole block, and undo returns it', () => {
  const c = joined(); c.nudgeLayer('ArrowRight', true, false); c.recompute();
  assert.deepEqual(plain([at(c,'l1')[0], at(c,'b')[0]]), [10,10]);
  c.undo();
  assert.deepEqual(plain([at(c,'l1')[0], at(c,'b')[0]]), [0,0]);
});
test('dragging a member moves the block', () => {
  const c = joined(); c.S.snap = false;
  const ev = p => ({clientX:p.x, clientY:p.y, shiftKey:false});
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const s = c.moveSession('l1', ev({x:0,y:0})), u = c.unitsPerPx();
  s.move(ev({x:30/u, y:50/u})); c.recompute(); s.end();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'b')]), [30,-20,[30,105]]);
});
test('a member snaps by the box of the block', () => {
  const c = joined();
  assert.deepEqual(plain(c.layerSnapPoints()),
    [{x:-75,y:-70},{x:75,y:-70},{x:75,y:55},{x:-75,y:55},{x:0,y:-70}]);
});
test('with Plane off a member has no distortion to reset', () => {
  const c = make(); c.S.h.c10 = [1,-0.5]; c.joinBlock('l1');
  const kept = c.S.h.c10[1]; c.resetDistortion();
  assert.equal(c.S.h.c10[1], kept);
});
```

- [ ] **Step 2:** Run; fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `node --test tests/` green.
- [ ] **Step 5:** Commit "Move the block as one on the canvas".

---

### Task 5: Panel, states, documentation

**Files:** Create `js/block-panel.js`. Modify `js/layers-panel.js`, `js/presets.js`, `index.html`, `css/layers.css`, `CLAUDE.md`. Test: `tests/block-panel.test.js` (EXTRA as in Task 2 plus `js/block-panel.js` after `layers-panel.js`).

**Interfaces — Consumes:** Tasks 2 to 4. **Produces:**
- Row button: `<button type="button" class="lyrbtn lyrblk[ on]" data-act="block" title="Keep this layer in the block">Block</button>`
- `toggleBlockAction(uid)`: `finishTyping()`, join or leave, `syncUI(); refit()`
- `syncBlockUI()`, called from `buildLayerRows()`: `#blockRow` hidden with no member; `#blockGap` value; `#blockAlign` buttons `data-a`; `#blockHint` hidden unless `flatMember()`; `#mode` and `#resetHandles` disabled when `flatMember()`
- Markup under `#layerAdd`: `#blockRow` with heading text "Block", number `Gap` (`class="num" id="blockGap" step="1"`, no min), the same three-button `seg mini align` as `lines-panel.js` with `id="blockAlign"`. In Distortion: `<div class="hint" id="blockHint" hidden>This layer is in the block. Turn on Plane to bend it.</div>`

- [ ] **Step 1: Failing tests**

```js
test('the list offers Block and lights it for members', () => {
  const c = make(); assert.equal((c.layerRowsHTML().match(/data-act="block"/g)||[]).length, 2);
  c.toggleBlockAction('l1');
  assert.equal((c.layerRowsHTML().match(/lyrblk on/g)||[]).length, 1);
});
test('the Block row shows only while there is a member, the hint only with Plane off', () => {
  const c = make(), el = id => c.document.getElementById(id);
  c.syncBlockUI(); assert.equal(el('blockRow').hidden, true);
  c.toggleBlockAction('l1'); c.syncBlockUI();
  assert.deepEqual([el('blockRow').hidden, el('blockHint').hidden, el('resetHandles').disabled], [false,false,true]);
  c.togglePlane(); c.syncBlockUI();
  assert.deepEqual([el('blockHint').hidden, el('resetHandles').disabled], [true,false]);
});
test('a state holds the block; one saved before it opens with none', () => {
  const c = make(); c.toggleBlockAction('l1'); c.toggleBlockAction('b');
  const st = c.presetSnapshot(), old = JSON.parse(JSON.stringify(st));
  delete old.block; old.layers.forEach(r => delete r.stack);
  c.PRESETS = [{name:'old', state:old}, {name:'new', state:st}];
  c.applyPreset(0); assert.equal(c.blockMembers().length, 0);
  c.applyPreset(1); assert.equal(c.blockMembers().length, 2);
});
test('a mirrored set with Plane off moves the block as one unit', () => {
  const c = make(); c.layerRecord('b').stack = false;
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('b'))), {uid:'f', x:600}));
  c.toggleBlockAction('l1'); c.toggleBlockAction('b');
  const [orig, flipped] = c.mirrorItems();
  const m = st => st.layers.filter(r => r.stack);
  assert.equal(flipped.state.block.align, orig.state.block.align);
  assert.notEqual(flipped.state.block.x, orig.state.block.x);
  assert.deepEqual(plain(m(flipped.state).map(r => r.h)), plain(m(orig.state).map(r => r.h)));
});
```

- [ ] **Step 2:** Run; fails.
- [ ] **Step 3:** Implement. Mirroring with Plane off: members are left out of `mirrorLayers` flips; instead `block.x/top` and every member's `x/y` shift by twice the distance from the block's middle to the middle of all layer boxes on the flipped axis; `presetIcon` draws a member with `defaultHandles()`. CSS: `.lyrblk.on{background:var(--ink);color:var(--chip)}`, and `#blockRow[hidden]` stays hidden. Add the three files to `index.html` in the order above, bump every `?v=25` to `?v=26`, add rows to the CLAUDE.md table and a wiring rule: members' `x,y` are written by `settleBlock()` at the top of `recompute()`; move a member through `S.block`; members are flat like layers under the plane.
- [ ] **Step 4:** `node --test tests/` green.
- [ ] **Step 5:** Browser check through `preview_start`: join three layers; change a size and type on the canvas; switch alignment; drag the block; reorder rows; Plane on and off; reload; export SVG string; the layer row fits the panel without cutting the name to nothing; no console errors.
- [ ] **Step 6:** Commit "Add the Block controls and keep the block in states".
