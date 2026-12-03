const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];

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
