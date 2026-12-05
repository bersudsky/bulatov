const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/util.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js',
  'js/letter-points.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js'];

/* контур: узлы 0 и 4, между ними дуга, вершина которой не узел и не выборка */
const arc = [-2,-1,0,1,2].map(i => [i*10, (i-0.25)*(i-0.25)]);
const subs = [{segs:[{a:0,b:4}]}];

test('letter points are the font nodes and the true tips of curves between samples', () => {
  const c = load(FILES);
  const ys = c.letterPoints(subs, [arc], 'y').map(p => +p.y.toFixed(4));
  assert.ok(ys.includes(5.0625), 'first node');
  assert.ok(ys.includes(3.0625), 'last node');
  assert.ok(ys.includes(0), 'tip of the curve');
  assert.equal(ys.length, 3);
});
test('the closest letter point within reach wins, the one nearer to the pointer on a tie', () => {
  const c = load(FILES);
  const pts = [{x:0,y:10}, {x:500,y:10}, {x:0,y:14}];
  assert.deepEqual(plain(c.nearestLetterPoint(pts, 'y', {x:480,y:11}, 6)), {x:500,y:10});
  assert.deepEqual(plain(c.nearestLetterPoint(pts, 'y', {x:0,y:13}, 6)), {x:0,y:14});
  assert.equal(c.nearestLetterPoint(pts, 'y', {x:0,y:30}, 6), null);
});

function dragging(snap){
  const c = load(FILES);
  c.S.snap = snap;
  c.geo = {bb:{x:0,y:0,w:100,h:100}, subs:[{segs:[{a:0,b:1}]}], warped:[[[10,42.4567],[60,42.4567]]]};
  c.screenToCanvas = (x,y) => ({x, y}); c.unitsPerPx = () => 1;
  return c;
}
test('a dragged guide sticks to a letter point exactly, without rounding', () => {
  const c = dragging(true);
  const placed = c.placeGuide('y', {x:20, y:45});
  assert.equal(placed.pos, 42.4567);
  assert.deepEqual(plain(placed.point), {x:10, y:42.4567});
});
test('away from letters, or with Snapping off, a guide moves by whole px', () => {
  assert.deepEqual(plain(dragging(true).placeGuide('y', {x:20, y:70.3})), {pos:70, point:null});
  assert.deepEqual(plain(dragging(false).placeGuide('y', {x:20, y:42.9})), {pos:43, point:null});
});
test('a vertical guide measures from the fixed ruler zero', () => {
  const c = dragging(true);
  assert.equal(c.placeGuide('x', {x:58, y:0}).pos, 60);
});
