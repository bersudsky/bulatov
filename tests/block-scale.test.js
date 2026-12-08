const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' vs ' + b);

const grouped = () => {
  const c = two(setup()); c.SEL = [];
  const id = c.groupItems(['l1','b']); c.recompute();
  return {c, id};
};
const scales = c => ['l1','b'].map(u => c.layerLines(c.layerRecord(u))[0].scale);

test('scaleAbout and scaledSize', () => {
  const c = setup();
  assert.equal(c.scaleAbout(10, 30, 2), 50);
  assert.equal(c.scaledSize(100, 1.5), 150);
  assert.equal(c.scaledSize(1, 0.1), 1);
});
test('a block grows around its centre: frame, sizes and gap', () => {
  const {c, id} = grouped();
  const was = c.blockBounds(id), centre = [(was.x0+was.x1)/2, (was.top+was.bottom)/2];
  c.blockById(id).gap = 20;
  assert.equal(c.scaleBlock(id, 2), true);
  const now = c.blockBounds(id);
  close(now.x1 - now.x0, (was.x1 - was.x0) * 2);
  close(now.bottom - now.top, (was.bottom - was.top) * 2);
  close((now.x0+now.x1)/2, centre[0]); close((now.top+now.bottom)/2, centre[1]);
  assert.deepEqual(scales(c), [200, 100]);   /* l1 started at 100, b at 50 */
  assert.equal(c.blockById(id).gap, 40);
});
test('undo gives sizes, places, gap and anchor back', () => {
  const {c, id} = grouped();
  const was = plain({b:c.blockBounds(id), s:scales(c), g:c.blockById(id).gap});
  const n = c.UNDO.length;
  c.scaleBlock(id, 1.5);
  assert.equal(c.UNDO.length, n + 1);
  c.restoreSnapshot(c.UNDO.pop()); c.recompute();
  assert.deepEqual(plain({b:c.blockBounds(id), s:scales(c), g:c.blockById(id).gap}), was);
});
test('a factor of 1 or a block without letters does nothing', () => {
  const {c, id} = grouped();
  const n = c.UNDO.length;
  assert.equal(c.scaleBlock(id, 1), false);
  assert.equal(c.scaleBlock('nope', 2), false);
  assert.equal(c.UNDO.length, n);
});
