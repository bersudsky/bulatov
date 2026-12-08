const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/multi-edit.js'];
const view = () => two(setup(EXTRA));
const field = (c, uid) => (uid === c.S.layer ? c.S.lines : c.layerRecord(uid).lines)[0];

test('track on two selected layers changes both and only them', () => {
  const c = view(); c.addLayer(900);
  const third = c.S.layer;
  c.SEL = ['l1', 'b'];
  c.editSelected('track', 7);
  assert.deepEqual(plain([field(c,'l1').track, field(c,'b').track]), [7, 7]);
  assert.notEqual(field(c, third).track, 7);
});
test('one undo restores both', () => {
  const c = view();
  const before = [field(c,'l1').track, field(c,'b').track];
  c.SEL = ['l1', 'b'];
  c.editSelected('track', 9);
  c.undo();
  assert.deepEqual(plain([field(c,'l1').track, field(c,'b').track]), plain(before));
});
test("cap in px sets each layer's scale for its own font", () => {
  const c = view(); c.SEL = ['l1', 'b'];
  c.editSelected('cap', 50);
  [ 'l1', 'b' ].forEach(uid => assert.equal(Math.round(c.lineCapPx(field(c, uid))), 50));
});
test('typing a value while Mixed overwrites all', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  c.editSelected('gap', 80);
  c.editSelected('gap', 120);
  assert.deepEqual(plain([field(c,'l1').gap, field(c,'b').gap]), [120, 120]);
});
test('a hidden layer in the selection is edited too', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  c.layerRecord('b').visible = false;
  c.editSelected('vscale', 90);
  assert.equal(field(c,'b').vscale, 90);
});
test('align and ink reach every selected layer', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  c.editSelected('align', 'right'); c.editSelected('ink', '#112233');
  assert.deepEqual(plain(['l1','b'].map(u => [field(c,u).align, u === c.S.layer ? c.S.ink : c.layerRecord(u).ink])),
    [['right','#112233'],['right','#112233']]);
});
test('a live edit that never committed does not leak into the next edit of another property', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  const gap = [field(c,'l1').gap, field(c,'b').gap];
  c.editSelected('track', 5, true); c.editSelected('track', 0, true);   /* focus lost with the old value: no change event */
  c.editSelected('gap', 140);
  c.undo();
  assert.deepEqual(plain([field(c,'l1').gap, field(c,'b').gap]), plain(gap));
});
test('a live edit left over from another selection starts a fresh step', () => {
  const c = view(); c.SEL = ['l1'];
  c.editSelected('track', 5, true);
  c.SEL = ['b']; const was = field(c,'b').track;
  c.editSelected('track', 8);
  c.undo();
  assert.equal(field(c,'b').track, was);
});
test('dragging the colour picker over several layers is one undo step', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  const steps = c.UNDO.length;
  c.editSelected('ink', '#111111', true); c.editSelected('ink', '#222222', true); c.editSelected('ink', '#333333');
  assert.equal(c.UNDO.length, steps + 1);
});
