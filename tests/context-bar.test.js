const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

const make = () => {
  const c = two(setup());
  c.typeProxy = {value:'', style:{}, addEventListener(){}, setSelectionRange(a, b){ this.selectionStart = a; this.selectionEnd = b; },
    focus(){ c.document.activeElement = this; }, blur(){}};
  c.drawOverlay = () => {}; c.unitsPerPx = () => 1;
  return c;
};
const bar = c => c.document.getElementById('ctxBar');

test('the bar shows the actions of the selection, with words, and hides with nothing selected', () => {
  const c = make();
  c.setSelection(['b']); c.syncContextBar();
  assert.equal(bar(c).hidden, false);
  for(const w of ['Edit text', 'Kern', 'Copy SVG']) assert.ok(bar(c).innerHTML.includes('>'+w+'<'), w);
  c.setSelection([]); c.syncContextBar();
  assert.equal(bar(c).hidden, true);
});
test('Edit text starts typing in the selected layer', () => {
  const c = make(); c.setSelection(['b']);
  c.contextCommand('edit');
  assert.equal(c.typingActive(), true);
  assert.equal(c.S.layer, 'b');
});
test('Kern is a toggle that shows its state', () => {
  const c = make(); c.setSelection(['b']);
  c.contextCommand('kern'); c.syncContextBar();
  assert.equal(c.S.kernMode, true);
  assert.match(bar(c).innerHTML, /data-cmd="kern"[^>]*aria-pressed="true"/);
  c.contextCommand('kern');
  assert.equal(c.S.kernMode, false);
});
test('Group, Ungroup and Select block act on the selection', () => {
  const c = make(); c.setSelection(['l1', 'b']);
  c.contextCommand('group');
  const id = c.selected()[0];
  assert.ok(c.blockById(id));
  c.selectLayer('b');
  assert.deepEqual(c.contextActions(c.inspectorModeNow()).includes('block'), true);
  c.contextCommand('block');
  assert.deepEqual(plain(c.selected()), [id]);
  c.contextCommand('ungroup');
  assert.equal(c.S.blocks.length, 0);
});
