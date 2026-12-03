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
