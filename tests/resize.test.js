const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js','js/handles.js',
  'js/reorder.js','js/lines-panel.js','js/leading.js','js/resize.js'];
function setup(){
  const c = load(FILES);
  c.opentype = {parse:() => fakeFont(1000,700)};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);
  c.buildLineRows = () => {}; c.render = () => {};
  c.PREV = null;
  return c;
}
test('size follows the pointer along the diagonal from the field centre', () => {
  const c = setup(), o = {x:0,y:0}, p0 = {x:100,y:50};
  assert.equal(c.resizeFactor(o, p0, {x:200,y:100}), 2);
  assert.equal(c.resizeFactor(o, p0, {x:50,y:25}), 0.5);
  assert.equal(c.resizeFactor(o, o, {x:9,y:9}), 1);
});
test('with Snapping on, cap height is whole px, at least 4, and a click changes nothing', () => {
  const c = setup();
  assert.equal(c.resizedCap(100.4, 1.5, true), 151);
  assert.equal(c.resizedCap(100.4, -3, true), 4);
  assert.equal(c.resizedCap(100.4, 1.0001, true), 100.4);
});
test('with Snapping off, cap height goes to hundredths', () => {
  const c = setup();
  assert.equal(c.resizedCap(100, 1.23456, false), 123.46);
  assert.equal(c.resizedCap(100, 1.0001, false), 100.01);
  assert.equal(c.resizedCap(100.404, 1.000001, false), 100.404);
  assert.equal(c.resizedCap(100, -3, false), 4);
});
test('the Cap chip and size label show hundredths, and only when there are any', () => {
  const c = setup();
  const L = {text:'A', scale:100};
  L.scale = c.capPxToScale(123.46, L);
  assert.equal(c.lineCapPx(L), 123.46);
  L.scale = c.capPxToScale(129, L);
  assert.equal(String(c.lineCapPx(L)), '129');
});
test('the box of a field spans all its wrapped rows and skips blank ones', () => {
  const c = setup();
  const rows = [{li:0, text:'A', y:0, capK:0.7, size:100, vs:1},
                {li:1, text:'B', y:100, capK:0.7, size:100, vs:1},
                {li:1, text:'', y:200, capK:0.7, size:100, vs:1},
                {li:1, text:'C', y:300, capK:0.7, size:100, vs:1}];
  const xs = [{x0:0,x1:50}, {x0:10,x1:40}, {x0:25,x1:25}, {x0:-5,x1:90}];
  assert.deepEqual(plain(c.fieldBox(rows, xs, 1, 2)), {x0:-7, x1:92, top:28, bottom:302});
  assert.equal(c.fieldBox([rows[2]], [xs[2]], 1, 2), null);
});
test('undo of a resize finds its field even after fields were reordered', () => {
  const c = setup();
  c.S.lines = [{text:'a', scale:100, gap:100}, {text:'b', scale:50, gap:100}];
  const snap = c.undoSnapshot({li:1, prop:'scale'});
  c.S.lines[1].scale = 80; c.pushUndo(snap);
  c.S.lines.reverse();
  c.undo();
  assert.deepEqual(plain(c.S.lines.map(l => [l.text, l.scale])), [['b',50], ['a',100]]);
});
