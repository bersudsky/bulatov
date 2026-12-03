const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const make = () => two(setup(EXTRA));
function joined(){ const c = make(); c.joinBlock('l1'); c.joinBlock('b'); return c; }
const at = (c, uid) => uid === c.S.layer ? [c.S.x, c.S.y] : [c.layerRecord(uid).x, c.layerRecord(uid).y];
const third = (c, over) => c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('b'))),
  {uid:'f', stack:false, x:900, y:600}, over));
const numbers = s => (JSON.stringify([s.bb, s.frame, s.warped, s.boxes, s.subs]) + s.d).match(/-?\d+(\.\d+)?/g).map(Number);

test('moving the block shifts the finished shapes of the other members without laying them out again', () => {
  const c = joined(); c.visibleShapes();
  const real = c.flatten; let calls = 0;
  c.flatten = function(){ if(c.S.layer !== 'l1') calls++; return real.apply(this, arguments); };
  c.nudgeLayer('ArrowRight', true, false); c.recompute();
  const moved = c.layerShape('b');
  assert.equal(calls, 0);                                  /* раскладывается только выбранный */
  assert.equal(c.layerShape('b'), moved);
  c.LAYER_CACHE = {};
  const fresh = numbers(c.layerShape('b')), got = numbers(moved);
  assert.equal(got.length, fresh.length);
  assert.ok(got.every((v, i) => Math.abs(v - fresh[i]) < 0.02));
});
test('undoing back through deletions and a new block returns the old block to its place', () => {
  const c = joined(); third(c);
  c.deleteLayerAction('b'); c.deleteLayerAction('l1'); c.joinBlock('f');
  c.undo(); c.undo(); c.undo(); c.recompute();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'l1'), at(c,'b')]), [0,-70,[0,0],[0,55]]);
});
test('joining while every member is hidden starts the block at the joining layer, and undo returns it', () => {
  const c = make(); c.joinBlock('l1'); c.toggleLayerAction('l1');
  c.joinBlock('b');
  assert.deepEqual(plain(at(c,'b')), [300,200]);
  c.undo();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top]), [0,-70]);
});
