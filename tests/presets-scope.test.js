const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

const fresh = () => { const c = two(setup()); c.SEL = []; return c; };

test('a snapshot of a selected layer holds only that layer', () => {
  const c = fresh();
  const st = c.scopedSnapshot(['b']);
  assert.deepEqual(plain(st.layers.map(r => r.uid)), ['b']);
  assert.equal(st.part, true);
  assert.equal(st.layer, 'b');
});
test('a selected block brings all its members and itself, nobody else', () => {
  const c = fresh();
  const id = c.groupItems(['l1', 'b']); c.recompute();
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid:'c', blk:''}));
  const st = c.scopedSnapshot([id]);
  assert.deepEqual(plain(st.layers.map(r => r.uid).sort()), ['b', 'l1']);
  assert.deepEqual(plain(st.blocks.map(b => b.id)), [id]);
});
test('without a selection the snapshot is the whole composition', () => {
  const c = fresh();
  const st = c.scopedSnapshot([]);
  assert.equal(st.layers.length, 2);
  assert.equal(st.part, undefined);
});
test('applying a partial snapshot replaces only its layers', () => {
  const c = fresh();
  const st = c.scopedSnapshot(['b']);
  const b = c.layerRecord('b');
  const bx = b.x; b.x += 500; c.S.x += 700;      /* l1 is the working layer: its place lives in S */
  const l1x = c.S.x;
  c.applyPartialState(st);
  assert.equal(c.layerRecord('b').x, bx);
  assert.equal(c.S.x, l1x);
  assert.equal(c.S.layers.length, 2);
});
test('a layer that is gone is added back by a partial snapshot', () => {
  const c = fresh();
  const st = c.scopedSnapshot(['b']);
  c.deleteLayer('b');
  c.applyPartialState(st);
  assert.ok(c.layerRecord('b'));
});
test('alignment of a layer is set through the field edit and read back', () => {
  const c = fresh();
  c.SEL = ['b'];
  c.editSelected('align', 'left', false);
  assert.equal(c.fieldValue(c.layerRecord('b'), 'align'), 'left');
  assert.notEqual(c.fieldValue(c.layerRecord('l1'), 'align'), 'left');
});
