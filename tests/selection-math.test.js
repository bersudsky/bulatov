const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/util.js','js/selection-math.js']);
const square = (x, y, s) => [{x,y}, {x:x+s,y}, {x:x+s,y:y+s}, {x,y:y+s}];

test('toggling twice gives the list back', () => {
  assert.deepEqual(plain(c.toggled(c.toggled(['a'], 'b'), 'b')), ['a']);
});
test('a rectangle given from any two corners', () => {
  assert.deepEqual(plain(c.rectOf({x:5,y:1}, {x:1,y:9})), {x0:1,y0:1,x1:5,y1:9});
});
test('touching: vertex inside, rectangle inside, crossing sides, apart', () => {
  const r = {x0:0,y0:0,x1:10,y1:10};
  assert.equal(c.polyTouchesRect(square(5,5,20), r), true);
  assert.equal(c.polyTouchesRect(square(-50,-50,200), r), true);
  assert.equal(c.polyTouchesRect([{x:-5,y:4},{x:20,y:4},{x:20,y:6},{x:-5,y:6}], r), true);
  assert.equal(c.polyTouchesRect(square(30,30,5), r), false);
  assert.equal(c.polyTouchesRect([], r), false);
});
