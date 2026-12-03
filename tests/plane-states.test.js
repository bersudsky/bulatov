const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const on = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; c.setPlane(true); return c; };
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
test('a state icon with the plane on shows the outline of the plane', () => {
  const c = on(), straight = c.presetSnapshot();
  c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  const bent = c.presetSnapshot();
  assert.notEqual(c.presetIcon(bent, 4, c.layerBoxes()), c.presetIcon(straight, 4, c.layerBoxes()));
});
