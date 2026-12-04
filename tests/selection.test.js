const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js'];

const none = () => { const c = two(setup(EXTRA)); c.SEL = []; return c; };
const block = () => { const c = none(); c.selectLayer('l1'); c.joinBlock('l1'); c.joinBlock('b'); c.setSelection([]); return c; };

test('the page starts with nothing selected', () => {
  const c = setup(EXTRA); c.SEL = [];
  const fresh = require('./load').load(['js/state.js','js/layers.js','js/selection.js']);
  assert.deepEqual(plain(fresh.selected()), []);
});
test('without a focused layer there are no points, size markers or leading', () => {
  const c = none();
  assert.equal(c.pointsHere(), false);
  assert.equal(c.currentBox(0, 12), null);
  assert.equal(c.leadingRows(), null);
});
test('two selected layers give no focus', () => {
  const c = none(); c.setSelection(['l1','b']);
  assert.equal(c.focusLayer(), null);
  assert.equal(c.pointsHere(), false);
});
test('the working layer follows the selection', () => {
  const c = none(); c.setSelection(['b']);
  assert.equal(c.S.layer, 'b');
  assert.equal(c.layerFocused(), true);
});
test('a block is one item until you step inside it', () => {
  const c = block();
  assert.equal(c.itemOf('b'), 'block');
  c.setSelection([c.itemOf('b')]);
  assert.equal(c.focusLayer(), null);
  c.selectLayer('b');
  assert.deepEqual(plain([c.entered(), c.selected()]), ['block', ['b']]);
});
test('Esc steps out: layer, block, nothing', () => {
  const c = block(); c.selectLayer('b');
  assert.equal(c.stepOut(), true); assert.deepEqual(plain(c.selected()), ['block']);
  assert.equal(c.stepOut(), true); assert.deepEqual(plain(c.selected()), []);
  assert.equal(c.stepOut(), false);
});
test('undoing an add prunes the selection', () => {
  const c = none(); c.setSelection(['b']); c.addLayerAction();
  const uid = c.S.layer; c.undo();
  assert.equal(c.selected().includes(uid), false);
});
test('a layer with no letters can be selected from the list and left', () => {
  const c = none(); c.selectLayer('b'); c.S.lines[0].text = ''; c.recompute();
  assert.equal(c.layerFocused(), true);
  assert.equal(c.stepOut(), true);
  c.render();
});
test('hiding a selected layer drops it from the selection', () => {
  const c = none(); c.setSelection(['l1','b']); c.toggleLayerAction('b');
  assert.deepEqual(plain(c.selected()), ['l1']);
});
