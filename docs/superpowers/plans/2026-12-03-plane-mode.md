# Plane Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A split canvas where a composition of layers is edited flat on one side and bent as one piece through a single 12-point envelope on the other.

**Architecture:** While the plane is on, a layer's own warp is the identity and stored layer points are untouched. The plane is a second envelope applied to the flat outlines. The 12-point tools reach their target through `envelope()`, guides through `paneGuides()`; only `svg`, `overlayEl` and `view` are switched between panes, never anything that is saved.

**Tech Stack:** classic `defer` scripts with one global scope, SVG, `node --test tests/` (no dependencies).

**Spec:** `docs/superpowers/specs/2026-12-03-plane-mode-design.md`

## Global Constraints

- Follow `CLAUDE.md`: no build step, no modules, load-time code uses only earlier files; interface text English, no middle dot; spacing `--s1..--s5`; type 11/600, 12, 14, weights 400 and 600.
- With the plane off, behaviour is today's: all 236 existing tests keep passing unchanged (load lists may gain new files).
- Inside the plane layers are strictly flat; stored layer points (`r.h`, `r.frame`) are never changed by turning the plane on or off.
- Never swap anything that `packState()` saves in order to change pane.
- Saved format stays `v: 11`; `migrateStateShape()` stays idempotent.
- One responsibility per file; new behaviour goes into `js/plane.js`, `js/panes.js`, `css/panes.css`.
- Test fixture: `two(setup(EXTRA))` from `tests/layers-setup.js`, `EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js']`. Layer `l1` box is `{x:-25,y:-70,w:50,h:70}`, the union with layer `b` is `{x:-25,y:-70,w:400,h:270}`.

## Review Focus

1. Plane on, layers moved and retyped, plane off: every layer comes back with its own shape and edge angles (Task 1).
2. Saving or exporting while the bent pane is current writes no plane value into a layer and no guide into the other pane's list (Tasks 2, 3).
3. Typing continues after the bent pane was scrolled or zoomed: caret, text and view follow stay in the flat pane (Task 3).
4. All text erased or no letters left with the plane on: no error, bent side empty, plane points kept (Task 1).
5. The default font changes while the plane is off, then reload: the plane keeps its edge angles (Task 1).

## State

`S.plane = {on:false, h:defaultHandles(), mode:'persp', frame:null, guides:[], split:0.5}`, in `DEF` too.
`frame` is `{w,h}` of the box the points are fractions of, and it is saved. Existing `S.rulerGuides` belong to the normal canvas and the bent pane; `S.plane.guides` to the flat pane.

---

### Task 1: Plane math and data

**Files:**
- Create: `js/plane.js` (load after `js/layers.js`, before `js/metrics.js`; add to `index.html` and `tests/layers-setup.js` `FILES`, and to any other test load list that fails without it)
- Modify: `js/state.js`, `js/geometry.js`, `js/render.js` (`recompute`), `js/curves.js`, `js/layers-view.js` (`currentShape`, `layerKey`, `settleLayers`)
- Test: `tests/plane.test.js`

**Interfaces (produces):**
- `envelopeMatrix(h, mode) -> matrix|null`, `mapEnvelope(h, M, u, v) -> [u,v]` (geometry.js). `warpUV(u,v)` returns `[u,v]` while `planeOn()`.
- `refitHandles(h, prev, box) -> h`: the angle-keeping rescale now inline in `recompute()`.
- `planeOn() -> bool`
- `planeBox(shapes) -> rect|null`: union of `shape.bb`.
- `planeRecompute(shapes) -> rect|null`: sets the current box, refits `S.plane.h` from `S.plane.frame`, stores the new frame. With no shapes returns null and changes nothing.
- `planePoint([x,y]) -> [x,y]`, `planeBounds() -> rect|null`, `planeCurrentBox() -> rect|null`
- `bendShape(shape) -> {uid, ink, subs, warped, d}`
- `curveFrom(subs, warped, tol) -> string` (curves.js); `curvePathData` uses it. `currentShape()` also returns `subs`.

- [ ] **Step 1: Write the failing tests**

```js
const view = () => two(setup(EXTRA));
const compute = c => c.planeRecompute(c.visibleShapes());
const angle = c => { const b = c.planeCurrentBox(), h = c.S.plane.h;
  return Math.atan2((h.c10[1]-h.c00[1])*b.h, (h.c10[0]-h.c00[0])*b.w); };

test('with the plane on every layer is flat and its stored points are untouched', () => {
  const c = view(); c.S.h.c10 = [1,-0.5]; c.recompute();
  const keep = JSON.stringify(c.packState().layers);
  c.S.plane.on = true; c.recompute();
  assert.deepEqual(plain(c.frameBounds()), {x:-25,y:-70,w:50,h:70});
  c.S.plane.on = false; c.recompute();
  assert.equal(JSON.stringify(c.packState().layers), keep);
});
test('layers moved and retyped in the plane keep their own edge angles', () => {
  const c = view(); c.S.h.c10 = [1,-0.5]; c.recompute(); const before = c.cornerAngle();
  c.S.plane.on = true; c.S.x = 40; c.S.lines[0].text = 'AAAA'; c.recompute(); c.packState();
  c.S.plane.on = false; c.recompute();
  assert.ok(Math.abs(c.cornerAngle() - before) < 1e-9);
});
test('the plane box is the union of the visible layers', () => {
  const c = view(); c.S.plane.on = true; c.recompute();
  assert.deepEqual(plain(compute(c)), {x:-25,y:-70,w:400,h:270});
  c.setLayerVisible('b', false);
  assert.deepEqual(plain(compute(c)), {x:-25,y:-70,w:50,h:70});
});
test('a straight plane moves nothing, a raised corner bends the composition', () => {
  const c = view(); c.S.plane.on = true; c.S.plane.mode = 'mesh'; c.recompute(); compute(c);
  assert.deepEqual(plain(c.planePoint([375,200])), [375,200]);
  c.S.plane.h.c10 = [1,-0.5]; compute(c);
  assert.deepEqual(plain([c.planePoint([-25,-70]), c.planePoint([375,-70])]), [[-25,-70],[375,-205]]);
});
test('the plane keeps its edge angles when its box changes size', () => {
  const c = view(); c.S.plane.on = true; c.recompute(); compute(c);
  c.S.plane.h.c10 = [1,-0.5]; const before = angle(c);
  c.layerRecord('b').x += 200; compute(c);
  assert.ok(Math.abs(angle(c) - before) < 1e-9);
});
test('a font change while the plane is off does not bend it differently after a reload', () => {
  const c = view(); c.S.plane.on = true; c.recompute(); compute(c);
  c.S.plane.h.c10 = [1,-0.5]; const before = angle(c);
  c.S.plane.on = false; c.useWideFont(); c.recompute();
  const saved = JSON.parse(JSON.stringify(c.packState()));
  Object.assign(c.S, saved); c.adoptLayers(); c.PREV = null; c.S.plane.on = true; c.recompute(); compute(c);
  assert.ok(Math.abs(angle(c) - before) < 1e-9);
});
test('with no letters left the plane keeps its points', () => {
  const c = view(); c.S.plane.on = true; c.recompute(); compute(c); c.S.plane.h.c10 = [1,-0.5];
  const keep = JSON.stringify(c.S.plane);
  c.setLayerVisible('b', false); c.S.lines[0].text = ''; c.recompute();
  assert.equal(compute(c), null);
  assert.equal(JSON.stringify(c.S.plane), keep);
});
```

- [ ] **Step 2: Run** `node --test tests/plane.test.js`. Expected: FAIL, `planeRecompute is not a function`.
- [ ] **Step 3: Implement the interfaces.** `layerKey` gains `S.plane.on`. `settleLayers()` also refits a plane that has a `frame`, so `packState()` saves points that match the current boxes.
- [ ] **Step 4: Run** `node --test tests/`. Expected: all pass.
- [ ] **Step 5: Commit** `Add the plane envelope and flat layers`.

---

### Task 2: Plane on the single canvas

**Files:**
- Modify: `js/plane.js`, `js/handles.js`, `js/render.js`, `js/export.js`, `js/controls.js`, `js/view-toggles.js`, `index.html` (nav button `#btnPlane`, title "Edit flat, bend the whole composition")
- Test: `tests/plane-edit.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces: `paneRole() -> 'normal'|'flat'|'bent'` (here: `'bent'` when the plane is on, else `'normal'`); `envelope() -> {h, box, mode, warp(u,v)}`, the plane in the bent role, the selected layer otherwise; `planeSnapshot() -> string` (`{op:'plane', h, frame}`); `setPlane(on)`; `setDistortionMode(m)`; `resetDistortion()`.
- `hPos`, `cornerAngles`, `snapCorner`, `guidedPoint`, point dragging, point double-click, `framePath` and the handle drawing read and write `envelope()`. `frameBounds()` stays the selected layer's.

- [ ] **Step 1: Write the failing tests**

```js
const on = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; c.setPlane(true); return c; };
test('the 12 points belong to the plane while it is on', () => {
  const c = on();
  assert.deepEqual(plain(c.envelope().box), {x:-25,y:-70,w:400,h:270});
  assert.deepEqual(plain(c.hPos('c11')), [375,200]);
});
test('undoing a plane point leaves the layers alone', () => {
  const c = on(), layers = JSON.stringify(c.packState().layers);
  c.pushUndo(c.planeSnapshot()); c.envelope().h.c10 = [1,-0.5]; c.undo();
  assert.deepEqual(plain(c.S.plane.h.c10), [1,0]);
  assert.equal(JSON.stringify(c.packState().layers), layers);
});
test('undoing a plane step turns the plane back on', () => {
  const c = on(); c.pushUndo(c.planeSnapshot()); c.S.plane.h.c10 = [1,-0.5]; c.setPlane(false); c.undo();
  assert.equal(c.S.plane.on, true);
});
test('Reset distortion and the mode buttons act on the plane', () => {
  const c = on(), own = c.S.mode; c.S.plane.h.c10 = [1,-0.5];
  c.setDistortionMode('persp'); c.resetDistortion();
  assert.deepEqual(plain([c.S.plane.mode, c.S.plane.h.c10, c.S.mode]), ['persp',[1,0],own]);
});
test('saving with a bent plane writes nothing of it into the layers', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  assert.deepEqual(plain(c.packState().layers[0].h.c10), [1,0]);
});
test('export bends every layer and takes the plane as bounds', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.S.expFrame = true;
  const svg = c.svgString(), b = c.planeBounds();
  assert.equal((svg.match(/<path /g)||[]).length, 2);
  assert.ok(svg.includes('viewBox="'+[b.x,b.y,b.w,b.h].map(v => v.toFixed(2)).join(' ')+'"'));
  assert.equal(Math.round(b.y), -205);
});
```

- [ ] **Step 2: Run** `node --test tests/plane-edit.test.js`. Expected: FAIL, `setPlane is not a function`.
- [ ] **Step 3: Implement.** With the plane on the canvas draws the bent layers and the plane's frame and points; text tools, kerning cursor, layer moving and typing are inactive in the bent role (`setPlane` calls `finishTyping()` and `resetSelection()`, then `refit()`). A plane point drag redraws from cached flat shapes. Undo handles `op:'plane'`. The Distortion group shows and changes the plane's mode. `fitView` frames bent outlines and plane points.
- [ ] **Step 4: Run** `node --test tests/`. Expected: all pass.
- [ ] **Step 5: Commit** `Bend the whole composition through the plane`.

---

### Task 3: Two panes

**Files:**
- Create: `js/panes.js` (after `js/overlay.js`), `css/panes.css`
- Modify: `js/state.js`, `js/overlay.js`, `js/viewport.js`, `js/handles.js`, `js/guide-popup.js`, `js/render.js`, `js/typing.js`, `js/leading.js`, `js/resize.js`, `js/boxes.js`, `js/layers-view.js`, `js/plane.js`, `index.html`, `css/stage.css`, `css/overlay.css`
- Test: `tests/panes.test.js`

**Interfaces:**
- Consumes: Tasks 1, 2.
- Produces: `canvasOn(type, fn, opts)` in state.js, replacing every `svg.addEventListener`; `attachCanvas(el)` adds all of them to another canvas. `currentPane() -> 'main'|'bent'`, `activePane() -> same` (last pressed or scrolled), `usePane(id)`, `withPane(id, fn)`. `paneRole()` is now `'normal'` when off, `'flat'` on `main`, `'bent'` on `bent`. `overlayLayer(order, draw, where)`, `overlayTool(priority, hit, where)`: `where:'text'` is skipped in the bent role. `dividerSplit(pos, size) -> 0.25..0.75`, `panesStacked(width) -> width < 700`.

Markup: `#paneMain` wraps `#svg` and `#overlay`; `#paneBent` holds `#svgBent` and `#overlayBent`; `#paneDivider` between. Each pane gets its own zoom group when split (`#zoomOut/#zoomVal/#zoomIn/#fit` for main, the same ids with `Bent` for the other); Plane, Points, Boxes, Converge stay top right. The active pane has a 1px accent outline.

- [ ] **Step 1: Write the failing tests** (`EXTRA` plus `js/panes.js` loaded through `FILES`)

```js
test('each pane keeps its own view', () => {
  const c = on(); const main = JSON.stringify(c.view);
  c.withPane('bent', () => { c.view = {x:1,y:2,w:3,h:4}; });
  assert.equal(JSON.stringify(c.view), main);
  assert.equal(c.withPane('bent', () => c.view.w), 3);
});
test('the left pane is flat, the right one bent, and only the left has text tools', () => {
  const c = on();
  const hit = id => c.withPane(id, () => { const p = c.canvasToScreen(0,-35); const h = c.overlayHit(p); return h && h.key; });
  assert.deepEqual(plain([c.withPane('main', c.paneRole), c.withPane('bent', c.paneRole)]), ['flat','bent']);
  assert.equal(hit('main'), 'move-l1');
  assert.equal(hit('bent'), null);
});
test('typing stays in the flat pane after the bent pane was used', () => {
  const c = on(); c.startTyping(c.S.lines[0]);
  const bent = c.withPane('bent', () => JSON.stringify(c.view));
  c.usePane('bent'); c.typeProxy.value = 'AAAAAA'; c.typingInput();
  assert.equal(c.S.lines[0].text, 'AAAAAA');
  assert.equal(c.withPane('bent', () => JSON.stringify(c.view)), bent);
});
test('what is saved does not depend on the current pane', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  const a = JSON.stringify(c.packState());
  assert.equal(c.withPane('bent', () => JSON.stringify(c.packState())), a);
});
test('the divider stays within limits and a narrow stage stacks', () => {
  const c = on();
  assert.deepEqual(plain([c.dividerSplit(10,1000), c.dividerSplit(900,1000), c.dividerSplit(400,1000)]), [0.25,0.75,0.4]);
  assert.deepEqual(plain([c.panesStacked(699), c.panesStacked(700)]), [true,false]);
});
```

- [ ] **Step 2: Run** `node --test tests/panes.test.js`. Expected: FAIL, `withPane is not a function`.
- [ ] **Step 3: Implement.** A capture listener on each pane makes it current before the canvas listeners run and, on press or wheel, active; after the event the current pane is the active one. `render()` draws every visible pane inside `withPane`, computing layer shapes once. The typing `input` handler becomes `typingInput()`; every typing handler and redraw runs inside `withPane('main', …)`. Window resize and divider release refit both panes. `S.plane.split` holds the divider.
- [ ] **Step 4: Run** `node --test tests/`. Expected: all pass.
- [ ] **Step 5: Browser check:** split opens and closes, both panes zoom and pan separately, typing on the left updates the right, dragging a point on the right leaves the left still, console clean.
- [ ] **Step 6: Commit** `Split the canvas into a flat and a bent pane`.

---

### Task 4: Guides, keys and buttons per pane

**Files:**
- Modify: `js/guides.js`, `js/guide-sets.js`, `js/guide-popup.js`, `js/layers-view.js`, `js/handles.js`, `js/viewport.js`, `js/panes.js`, `js/letter-points.js`, `js/view-toggles.js`
- Test: `tests/panes-guides.test.js`

**Interfaces:**
- Produces: `paneGuides() -> array`, `setPaneGuides(list)` (flat role: `S.plane.guides`; otherwise `S.rulerGuides`); every read or write of `S.rulerGuides` in canvas code goes through them. `guideRole` records the role the guide selection belongs to; highlight, pruning, Delete and the guide window use it. `guideSnapshot()` carries `role`; undo restores that list. `stickOutlines() -> {subs, warped}`: the selected layer's outlines, in the bent role all bent layers together. `layerCorners()` gives straight box corners while the plane is on.

- [ ] **Step 1: Write the failing tests**

```js
const line = (id, pos) => ({id, axis:'y', pos});
test('each pane has its own guides', () => {
  const c = on(); c.S.rulerGuides = [line(1,10)]; c.S.plane.guides = [line(1,20)];
  assert.equal(c.withPane('main', () => c.paneGuides()[0].pos), 20);
  assert.equal(c.withPane('bent', () => c.paneGuides()[0].pos), 10);
});
test('undoing a guide step restores the pane it was made in', () => {
  const c = on(); c.withPane('main', () => { c.pushUndo(c.guideSnapshot()); c.setPaneGuides([line(1,5)]); });
  c.usePane('bent'); c.S.rulerGuides = [line(7,7)]; c.undo();
  assert.deepEqual(plain([c.S.plane.guides, c.S.rulerGuides.length]), [[],1]);
});
test('drawing the other pane keeps the selection, Delete removes in the selected one', () => {
  const c = on(); c.S.rulers = true; c.S.plane.guides = [line(1,20)]; c.S.rulerGuides = [];
  c.withPane('main', () => c.selectGuide(1, null));
  c.withPane('bent', () => c.drawOverlay()); c.usePane('bent');
  assert.equal(c.deleteSelectedGuide(), true);
  assert.equal(c.S.plane.guides.length, 0);
});
test('a plane point sticks to a guide of the bent pane', () => {
  const c = on(); c.S.rulers = true; c.S.rulerGuides = [line(1,-100)];
  const out = c.withPane('bent', () => c.guidedPoint({x:375,y:-100.5}, [1,0], [1,0], ''));
  assert.ok(Math.abs(out[1] - (-30/270)) < 1e-9);
});
test('a layer in the flat pane snaps by its straight corners', () => {
  const c = on(); c.S.h.c10 = [1,-0.5]; c.recompute();
  const pts = c.withPane('main', () => c.layerSnapPoints());
  assert.deepEqual(plain(pts.slice(0,4)), [{x:-25,y:-70},{x:25,y:-70},{x:25,y:0},{x:-25,y:0}]);
});
test('guides in the bent pane see the letters of every layer, bent', () => {
  const c = on(); c.S.plane.mode = 'mesh'; c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  const o = c.withPane('bent', c.stickOutlines);
  assert.equal(o.subs.length, 7);
  assert.ok(Math.min(...o.warped.flat().map(p => p[1])) < -100);
});
```

- [ ] **Step 2: Run** `node --test tests/panes-guides.test.js`. Expected: FAIL, `paneGuides is not a function`.
- [ ] **Step 3: Implement.** `selectGuide(id, ray)` sets selection and role together. Keys: zoom, `0`, `1`, Delete and Escape act on the active pane or the selection's pane; arrows nudge the selected layer from either pane. Converge adds to the active pane. Rulers switches both. Points belongs to the plane's points, Boxes to the flat pane. The guide window is placed relative to the stage with the pane's offset.
- [ ] **Step 4: Run** `node --test tests/`. Expected: all pass.
- [ ] **Step 5: Commit** `Give each pane its own guides and keys`.

---

### Task 5: States, sets, reset

**Files:**
- Modify: `js/plane.js`, `js/presets.js`, `js/layers.js` (`undoLayerStep` op `state`), `js/controls.js`
- Test: `tests/plane-states.test.js`

**Interfaces:**
- Produces: `assignPlane(p|undefined)`: takes `on`, `h`, `mode`, `frame` from a state, keeps `guides` and `split`; with no `p` only turns the plane off. `presetSnapshot().plane` has no `guides` or `split`. Applying a state and undoing it both use `assignPlane`.

- [ ] **Step 1: Write the failing tests**

```js
test('a saved state holds the plane but not its guides', () => {
  const c = on(); c.S.plane.guides = [{id:1,axis:'y',pos:1}];
  const p = c.presetSnapshot().plane;
  assert.deepEqual(plain([p.on, 'guides' in p, 'split' in p]), [true,false,false]);
});
test('an older state applies with the plane off and keeps its stored shape and guides', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.S.plane.guides = [{id:1,axis:'y',pos:1}];
  const old = c.presetSnapshot(); delete old.plane; c.PRESETS = [{name:'o', state:old}]; c.applyPreset(0);
  assert.deepEqual(plain([c.S.plane.on, c.S.plane.h.c10, c.S.plane.guides.length]), [false,[1,-0.5],1]);
  c.undo();
  assert.equal(c.S.plane.on, true);
});
test('Create set with the plane on mirrors the plane and leaves the layers', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  const [a, b] = c.mirrorItems();
  assert.deepEqual(plain(b.state.plane.h.c00), [0,-0.5]);
  assert.deepEqual(plain(b.state.layers), plain(a.state.layers));
});
test('Reset all straightens the plane and keeps the switch, guides and divider', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.S.plane.split = 0.3; c.S.plane.guides = [{id:1,axis:'y',pos:1}];
  c.resetAllSettings();
  assert.deepEqual(plain([c.S.plane.on, c.S.plane.h.c10, c.S.plane.split, c.S.plane.guides.length]), [true,[1,0],0.3,1]);
});
```

- [ ] **Step 2: Run** `node --test tests/plane-states.test.js`. Expected: FAIL on the first assertion.
- [ ] **Step 3: Implement.** The confirmed branch of the Reset button becomes `resetAllSettings()`. A state icon with the plane on shows the plane's outline.
- [ ] **Step 4: Run** `node --test tests/`. Expected: all pass.
- [ ] **Step 5: Commit** `Keep the plane in states, sets, undo and reset`.

---

### Task 6: Docs and browser pass

**Files:** `CLAUDE.md` (module rows for `plane.js`, `panes.js`, `panes.css`; wiring rules for `envelope()`, `paneGuides()`, `canvasOn()`, `withPane()`), `index.html` (next `?v=` on every link)

- [ ] **Step 1:** Update the docs and versions. Run `node --test tests/`. Expected: all pass.
- [ ] **Step 2: Browser pass:** the user's three layers; Plane on; drag points on the right, Converge on the right and stick a point to it; guides on the left and snap a layer; type and Manual kerning on the left; leading and size handles; undo chain across both panes; divider drag; narrow window; Create set and apply; reload; export checked by rendering `svgString()` in the page (no downloads); Plane off returns every layer's own shape; console clean; settings saved before this feature open unchanged with the plane off.
- [ ] **Step 3: Commit** `Document plane mode and refresh cache versions`.
