const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const {setup, two, plain} = require('./layers-setup');

/* the inspector follows the selection: selecting a layer opens its inspector */
function pair(){
  const c = two(setup(['js/layers-view.js','js/inspector-model.js','js/field-fonts.js','js/inspector.js']));
  c.SEL = []; return c;
}
test('selecting a layer opens its inspector, selecting nothing shows the document', () => {
  const c = pair();
  assert.equal(c.inspectorModeNow(), 'document');
  c.selectLayer('b');
  assert.deepEqual(plain([c.S.layer, c.inspectorModeNow()]), ['b', 'field']);
  c.setSelection([]);
  assert.equal(c.inspectorModeNow(), 'document');
});
test('selecting a field on the canvas selects it and nothing else', () => {
  const c = pair();
  c.selectField(c.S.lines[0]);
  assert.equal(c.selectedIndex(), 0);
  c.deselectField();
  assert.equal(c.selectedIndex(), -1);
});
test('scrubbing a number keeps the decimals it already had', () => {
  const c = load(['js/state.js','js/util.js']);
  const vm = require('vm'), fs = require('fs');
  const src = fs.readFileSync(__dirname + '/../js/controls.js','utf8');
  vm.runInContext(src.slice(0, src.indexOf('function scrubAll')), c);
  assert.equal(c.stepped(129.37, 1, 1), '130.37');
  assert.equal(c.stepped(129, -2, 1), '127');
  assert.equal(c.stepped(2.5, 1, 0.1), '2.6');
  assert.equal(c.stepped(2.55, 1, 0.1), '2.65');
});
