const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];

const on = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; c.setPlane(true); c.usePane('bent'); return c; };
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
