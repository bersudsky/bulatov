const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/state.js','js/util.js','js/font-library.js','js/layout.js','js/overlay.js','js/panes.js','js/leading.js']);

test('dragging away from the anchor opens the gap on either side', () => {
  assert.equal(c.leadingValue(120, 25, 100, 1, 1, false), 145);
  assert.equal(c.leadingValue(120, -25, 100, -1, 1, false), 145);
});
test('Shift steps by 10, several wraps share the movement', () => {
  assert.equal(c.leadingValue(120, 24, 100, 1, 1, true), 140);
  assert.equal(c.leadingValue(100, 40, 100, 1, 2, false), 120);
});
test('range is 0..300, but a value already outside does not jump', () => {
  assert.equal(c.leadingValue(120, 900, 100, 1, 1, false), 300);
  assert.equal(c.leadingValue(120, -900, 100, 1, 1, false), 0);
  assert.equal(c.leadingValue(400, 0.1, 100, 1, 1, false), 400);
  assert.equal(c.leadingValue(400, -10, 100, 1, 1, false), 390);
});
test('direction and step count are measured from the first row of the anchor field', () => {
  c.S.lines = [{text:'A\nB\nC', scale:100, gap:100}, {text:'', scale:100, gap:100}, {text:'D', scale:100, gap:100}];
  const js = c.leadingJunctions(c.lineLayout());
  assert.deepEqual(plain(js.map(j => [j.lower, j.li, j.prop])),
    [[1,0,'gap'], [2,0,'gap'], [3,1,'space'], [4,2,'space']]);
  assert.equal(c.leadingDirection(1, 0), 1);
  assert.equal(c.leadingDirection(1, 4), -1);
  assert.equal(c.leadingSteps(js, js[1], 0), 2);
  assert.equal(c.leadingSteps(js, js[0], 0), 1);
  assert.equal(c.leadingSteps(js, js[0], 4), 2);
  assert.equal(c.leadingSteps(js, js[3], 0), 1);
});
test('a thin or overlapping junction still gets a grabbable zone', () => {
  const rows = (y) => [{y:0}, {y:y, capK:0.7, size:100, vs:1}];
  assert.deepEqual(plain(c.leadingZone(rows(100), 1, 8)), {top:0, bottom:30, mid:15});
  assert.deepEqual(plain(c.leadingZone(rows(50), 1, 8)), {top:-14, bottom:-6, mid:-10});
});
test('point in polygon', () => {
  const sq = [{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
  assert.equal(c.pointInPolygon({x:5,y:5}, sq), true);
  assert.equal(c.pointInPolygon({x:15,y:5}, sq), false);
});
