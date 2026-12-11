const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
const view = () => two(setup());
const field = (c, uid) => (uid === c.S.layer ? c.S.lines : c.layerRecord(uid).lines)[0];
const box = (c, uid) => c.memberBox(uid);
const aligned = (c, uid, a) => c.withLayer(uid, () => { c.S.lines[0].align = a; });

test('edgeShift keeps the left edge, the right edge, or nothing for centred text', () => {
  const c = setup();
  const was = {x0:-50, x1:50}, now = {x0:-80, x1:80};
  assert.equal(c.edgeShift(was, now, 'left'), 30);
  assert.equal(c.edgeShift(was, now, 'right'), -30);
  assert.equal(c.edgeShift(was, now, 'center'), 0);
  assert.equal(c.edgeShift(was, now, undefined), 0);
});
test('tracking a left aligned layer keeps its left edge', () => {
  const c = view(); aligned(c, 'b', 'left'); c.SEL = ['b'];
  const was = box(c, 'b');
  c.editSelected('track', 40);
  const now = box(c, 'b');
  close(now.x0, was.x0);
  assert.ok(now.x1 > was.x1 + 10);
});
test('tracking a right aligned layer keeps its right edge', () => {
  const c = view(); aligned(c, 'b', 'right'); c.SEL = ['b'];
  const was = box(c, 'b');
  c.editSelected('track', 40);
  const now = box(c, 'b');
  close(now.x1, was.x1);
  assert.ok(now.x0 < was.x0 - 10);
});
test('tracking a centred layer keeps its middle and its place', () => {
  const c = view(); aligned(c, 'b', 'center'); c.SEL = ['b'];
  const was = box(c, 'b'), x = c.layerRecord('b').x;
  c.editSelected('track', 40);
  const now = box(c, 'b');
  close((now.x0 + now.x1) / 2, (was.x0 + was.x1) / 2);
  assert.equal(c.layerRecord('b').x, x);
});
test('several layers with mixed tracking and alignment each keep their own edge; one undo puts all back', () => {
  const c = view(); aligned(c, 'b', 'right'); aligned(c, 'l1', 'left');
  c.withLayer('b', () => { c.S.lines[0].track = 25; });
  c.withLayer('l1', () => { c.S.lines[0].text = 'AAAA'; c.S.lines[0].track = 0; });
  c.recompute();
  c.SEL = ['l1', 'b'];
  const was = {l1:box(c, 'l1'), b:box(c, 'b')}, places = plain(['l1', 'b'].map(u => c.layerPlace(u)));
  c.editSelected('track', 60, true);          /* a scrub: live values, then the commit */
  c.editSelected('track', 80, true);
  c.editSelected('track', 80);
  close(box(c, 'l1').x0, was.l1.x0);
  close(box(c, 'b').x1, was.b.x1);
  c.undo();
  assert.deepEqual(plain(['l1', 'b'].map(u => c.layerPlace(u))), places);
  assert.deepEqual(plain([field(c, 'l1').track, field(c, 'b').track]), [0, 25]);
  c.redo();
  close(box(c, 'l1').x0, was.l1.x0);
  close(box(c, 'b').x1, was.b.x1);
});
test('members of an auto layout block are placed by the block, never by tracking', () => {
  const c = view(); c.SEL = [];
  const id = c.groupItems(['l1', 'b']); c.blockById(id).auto = true; c.blockById(id).align = 'left';
  c.recompute();
  c.setSelection([id]);
  const writes = [];
  const keep = c.fieldWrite;
  c.fieldWrite = (prop, v) => { writes.push(prop); return keep(prop, v); };
  c.editSelected('track', 50);
  c.fieldWrite = keep;
  assert.ok(!writes.includes('place'));
  assert.deepEqual(plain([field(c, 'l1').track, field(c, 'b').track]), [50, 50]);
});
