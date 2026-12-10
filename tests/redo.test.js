const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const view = () => two(setup());
const order = c => plain(c.S.layers.map(l => l.uid));
const blocks = c => plain((c.S.blocks || []).map(b => b.id));
const placeX = (c, uid) => (uid === c.S.layer ? c.S : c.layerRecord(uid)).x;

test('redo puts back an undone point drag', () => {
  const c = view();
  c.pushUndo(); c.S.h.c10 = [1.5, 0]; c.recompute();
  const steps = c.UNDO.length;
  c.undo();
  assert.deepEqual(plain(c.S.h.c10), [1, 0]);
  c.redo();
  assert.deepEqual(plain(c.S.h.c10), [1.5, 0]);
  assert.equal(c.UNDO.length, steps);
  c.undo();
  assert.deepEqual(plain(c.S.h.c10), [1, 0]);
});
test('redo after undo of add, delete, paste and group restores each', () => {
  const actions = [
    c => c.addLayerAction(),
    c => c.deleteLayerAction('b'),
    c => { c.SEL = ['b']; c.duplicateSelection(); },
    c => c.groupItems(['l1', 'b'])
  ];
  actions.forEach((act, i) => {
    const c = view();
    const before = [order(c), blocks(c)];
    act(c); c.recompute();
    const after = [order(c), blocks(c)];
    c.undo();
    assert.deepEqual([order(c), blocks(c)], before, 'undo ' + i);
    c.redo();
    assert.deepEqual([order(c), blocks(c)], after, 'redo ' + i);
    c.undo();
    assert.deepEqual([order(c), blocks(c)], before, 'undo again ' + i);
  });
});
test('redo of a move, a skew and a guide step', () => {
  const c = view();
  const x = placeX(c, 'l1');
  c.nudgeLayer('ArrowRight', true, false);
  c.undo(); assert.equal(placeX(c, 'l1'), x);
  c.redo(); assert.equal(placeX(c, 'l1'), x + 10);

  c.setSkew('x', 12, true);
  c.undo(); assert.equal(c.S.skew.x, 0);
  c.redo(); assert.equal(c.S.skew.x, 12);

  c.pushUndo(c.guideSnapshot());
  c.S.rulerGuides = [{id:'g1', axis:'x', pos:40}];
  c.undo(); assert.deepEqual(plain(c.S.rulerGuides), []);
  c.redo(); assert.deepEqual(plain(c.S.rulerGuides), [{id:'g1', axis:'x', pos:40}]);
});
test('a new step clears redo', () => {
  const c = view();
  c.pushUndo(); c.S.h.c10 = [1.5, 0]; c.recompute();
  c.undo();
  assert.equal(c.REDO.length, 1);
  c.editSelected('track', 3);
  assert.equal(c.REDO.length, 0);
  const h = JSON.stringify(c.S.h);
  c.redo();
  assert.equal(JSON.stringify(c.S.h), h);
});
test('Shift+Cmd+Z is redo, Cmd+Z undo, Cmd+Y redo', () => {
  const c = view();
  assert.equal(c.undoKey({metaKey:true, shiftKey:true, code:'KeyZ', key:'Z'}), 'redo');
  assert.equal(c.undoKey({metaKey:true, code:'KeyZ', key:'z'}), 'undo');
  assert.equal(c.undoKey({ctrlKey:true, code:'KeyZ', key:'я'}), 'undo');
  assert.equal(c.undoKey({ctrlKey:true, code:'KeyY', key:'y'}), 'redo');
  assert.equal(c.undoKey({code:'KeyZ', key:'z'}), null);
});
test('redo of a field edit, an item scale and a whole-state step', () => {
  const c = view();
  const track = c.S.lines[0].track;
  c.editSelected('track', 7);
  c.undo(); assert.equal(c.S.lines[0].track, track);
  c.redo(); assert.equal(c.S.lines[0].track, 7);

  const scale = c.layerRecord('b').lines[0].scale;
  c.scaleItems(['b'], 2);
  c.undo(); assert.equal(c.layerRecord('b').lines[0].scale, scale);
  c.redo(); assert.equal(c.layerRecord('b').lines[0].scale, scale * 2);

  c.pushUndo(JSON.stringify({op:'state', state:c.presetSnapshot()}));
  c.S.bg = '#abcdef';
  c.undo(); assert.notEqual(c.S.bg, '#abcdef');
  c.redo(); assert.equal(c.S.bg, '#abcdef');
});
