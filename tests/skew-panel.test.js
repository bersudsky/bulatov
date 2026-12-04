const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js','js/block-panel.js'];
const one = () => { const c = two(setup(EXTRA)); c.S.mode = 'mesh'; c.UNDO.length = 0; c.recompute(); return c; };

test('a value is clamped and rounded to one decimal', () => {
  const c = one(); c.setSkew('x', '90', true); c.setSkew('y', '-12.34', true);
  assert.deepEqual(plain(c.S.skew), {x:44, y:-12.3});
});
test('one gesture is one undo step, and it leaves later point edits alone', () => {
  const c = one();
  c.setSkew('x', 5); c.setSkew('x', 11); c.setSkew('x', 20, true);
  assert.equal(c.UNDO.length, 1);
  c.setSkew('y', 13, true);
  assert.equal(c.UNDO.length, 2);
  c.S.h.c10 = [1.2,-0.3]; c.recompute();
  c.undo();
  assert.deepEqual(plain([c.S.skew, c.S.h.c10]), [{x:20,y:0},[1.2,-0.3]]);
});
test('undoing a point step leaves skew alone', () => {
  const c = one(); c.pushUndo(); c.S.h.c10 = [1.2,-0.3]; c.recompute();
  c.setSkew('x', 20, true);
  c.UNDO.pop(); c.S.h.c10 = [1,0]; c.pushUndo(); c.S.h.c10 = [1.2,-0.3];
  c.undo();
  assert.deepEqual(plain([c.S.skew, c.S.h.c10]), [{x:20,y:0},[1,0]]);
});
test('a value that changes nothing writes no step', () => {
  const c = one(); c.setSkew('x', 0, true); c.resetSkew();
  assert.equal(c.UNDO.length, 0);
});
test('each reset leaves the other', () => {
  const c = one(); c.S.h.c10 = [1.2,-0.3]; c.setSkew('x', 20, true);
  c.resetSkew();
  assert.deepEqual(plain([c.S.skew, c.S.h.c10]), [{x:0,y:0},[1.2,-0.3]]);
  c.undo();
  c.resetDistortion();
  assert.deepEqual(plain([c.S.skew, c.S.h.c10]), [{x:20,y:0},[1,0]]);
});
test('undo returns to the layer the skew was set on', () => {
  const c = one(); c.setSkew('x', 20, true); c.openLayer('b'); c.recompute(); c.S.skew = {x:7, y:0};
  c.undo();
  assert.deepEqual(plain([c.S.layer, c.S.skew]), ['l1',{x:0,y:0}]);
  assert.deepEqual(plain(c.layerRecord('b').skew), {x:7,y:0});
});
test('with the plane on the controls edit the plane', () => {
  const c = one(); c.setPlane(true); c.setSkew('x', 20, true);
  assert.deepEqual(plain([c.S.plane.skew, c.S.skew]), [{x:20,y:0},{x:0,y:0}]);
  c.undo();
  assert.deepEqual(plain([c.S.plane.skew, c.S.plane.on]), [{x:0,y:0},true]);
});
test('undoing a layer skew step under the plane releases it', () => {
  const c = one(); c.setSkew('x', 20, true); c.setPlane(true); c.undo();
  assert.deepEqual(plain([c.S.plane.on, c.S.skew]), [false,{x:0,y:0}]);
});
test('a block member has no skew to edit', () => {
  const c = one(); c.S.blocks = [{id:'k', auto:false, gap:20, align:'center', x:0, top:0}]; c.S.blk = 'k'; c.setSkew('x', 20, true);
  assert.deepEqual(plain([c.S.skew, c.UNDO.length]), [{x:0,y:0},0]);
});
test('a new layer starts without skew, a copy keeps it', () => {
  const c = one(); c.setSkew('x', 20, true);
  assert.deepEqual(plain(c.duplicateLayer('l1').skew), {x:20,y:0});
  assert.deepEqual(plain(c.addLayer(0).skew), {x:0,y:0});
});
test('Reset all clears skew of layers and plane', () => {
  const c = one(); c.setSkew('x', 20, true); c.S.plane.skew = {x:5,y:5};
  c.resetAllSettings();
  assert.deepEqual(plain([c.S.skew, c.S.plane.skew]), [{x:0,y:0},{x:0,y:0}]);
});
test('Create set flips both angles with one mirror and neither with two', () => {
  const c = one(); c.S.skew = {x:20, y:13}; c.recompute();
  const skews = c.mirrorItems().map(i => i.state.layers[0].skew);
  assert.deepEqual(plain(skews), [{x:20,y:13},{x:-20,y:-13},{x:-20,y:-13},{x:20,y:13}]);
  c.setPlane(true); c.S.plane.skew = {x:10, y:2};
  assert.deepEqual(plain(c.mirrorItems()[1].state.plane.skew), {x:-10,y:-2});
});
test('a state without skew applies as none, one with skew restores it', () => {
  const c = one(); c.S.skew = {x:20, y:13}; c.S.plane.skew = {x:3, y:4};
  const st = c.presetSnapshot();
  const old = JSON.parse(JSON.stringify(st)); old.layers.forEach(r => delete r.skew); delete old.plane.skew;
  c.PRESETS = c.migratePresets([{name:'o', state:old}, {name:'n', state:st}]);
  c.applyPreset(0);
  assert.deepEqual(plain([c.S.skew, c.S.plane.skew]), [{x:0,y:0},{x:0,y:0}]);
  c.applyPreset(1);
  assert.deepEqual(plain([c.S.skew, c.S.plane.skew]), [{x:20,y:13},{x:3,y:4}]);
});
test('the state icon shows the skew', () => {
  const c = one(); const a = c.presetIcon(c.presetSnapshot(), 4);
  c.S.skew = {x:30, y:0};
  assert.notEqual(c.presetIcon(c.presetSnapshot(), 4), a);
});
