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
