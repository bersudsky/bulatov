const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const c = load(['js/state.js','js/util.js','js/overlay.js','js/panes.js','js/rulers.js']);

test('ruler step is 1, 2 or 5 times a power of ten and never below 1', () => {
  assert.equal(c.rulerStep(1), 100);
  assert.equal(c.rulerStep(0.5), 200);
  assert.equal(c.rulerStep(3), 20);
  assert.equal(c.rulerStep(100), 1);
});
test('fit centres the content in the area left of the rulers', () => {
  const v = c.fitViewBox({minX:0, minY:0, maxX:100, maxY:50}, 1000, 600, 20);
  const k = 1000 / v.w;
  assert.ok(Math.abs((50 - v.x)*k - 510) < 1e-6);
  assert.ok(Math.abs((25 - v.y)*k - 310) < 1e-6);
  assert.ok(Math.abs(v.w/v.h - 1000/600) < 1e-9);
});
test('screen and canvas coordinates are inverses', () => {
  c.view = {x:-10, y:5, w:500, h:300};
  const p = c.canvasToScreen(40, 50), q = c.screenToCanvas(p.x, p.y);
  assert.ok(Math.abs(q.x-40) < 1e-9 && Math.abs(q.y-50) < 1e-9);
});

test('ruler marks exist only where there is a number', () => {
  /* ноль на 500px, масштаб 1: подписи каждые 100 */
  const t = c.rulerTicks(500, 1, 800);
  assert.deepEqual(JSON.parse(JSON.stringify(t.map(x => x.value))), [-400,-300,-200,-100,0,100,200,300]);
  assert.equal(t[4].at, 500);
});
test('zooming in brings new numbers', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(c.rulerTicks(20, 3, 140).map(x => x.value))), [0,20,40]);
});
