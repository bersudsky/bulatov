const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/inspector-model.js']);
const sel = (selected, entered) => ({selected, entered: entered || '', isBlock: id => id[0] === 'b'});

test('no selection is the document', () => {
  assert.equal(c.inspectorMode(sel([])), 'document');
});
test('one free layer is a field', () => {
  assert.equal(c.inspectorMode(sel(['l1'])), 'field');
});
test('a layer inside an entered block is a member', () => {
  assert.equal(c.inspectorMode(sel(['l1'], 'b1')), 'member');
});
test('a block alone is a block', () => {
  assert.equal(c.inspectorMode(sel(['b1'])), 'block');
});
test('two items are many', () => {
  assert.equal(c.inspectorMode(sel(['l1', 'l2'])), 'many');
  assert.equal(c.inspectorMode(sel(['l1', 'b1'])), 'many');
});
test('sharedValue of [1,1,1.001] is shared at 2 decimals', () => {
  assert.deepEqual(plain(c.sharedValue([1, 1, 1.001])), {mixed: false, value: 1});
});
test('sharedValue of [1,2] is mixed', () => {
  assert.deepEqual(plain(c.sharedValue([1, 2])), {mixed: true, value: null});
});
test('sharedValue of strings and of nothing', () => {
  assert.deepEqual(plain(c.sharedValue(['a', 'a'])), {mixed: false, value: 'a'});
  assert.deepEqual(plain(c.sharedValue(['a', 'b'])), {mixed: true, value: null});
  assert.deepEqual(plain(c.sharedValue([])), {mixed: false, value: null});
});
test('titles: Document, N layers, block breadcrumb', () => {
  assert.equal(c.inspectorTitle('document', [], ''), 'Document');
  assert.equal(c.inspectorTitle('many', ['a', 'b'], ''), '2 layers');
  assert.equal(c.inspectorTitle('member', ['Kazan'], 'Header'), 'Header / Kazan');
  assert.equal(c.inspectorTitle('field', ['Kazan'], ''), 'Kazan');
  assert.equal(c.inspectorTitle('block', [], 'Block 1'), 'Block 1');
});
test('contextual bar actions for each kind of selection', () => {
  assert.deepEqual(plain(c.contextActions('field')), ['edit','kern','copy']);
  assert.deepEqual(plain(c.contextActions('member')), ['edit','kern','block','copy']);
  assert.deepEqual(plain(c.contextActions('block')), ['ungroup','copy']);
  assert.deepEqual(plain(c.contextActions('many')), ['group','copy']);
  assert.deepEqual(plain(c.contextActions('document')), []);
});
test('inspector sections for each kind of selection', () => {
  assert.deepEqual(plain(c.inspectorSections('field')), ['text','fill','distortion']);
  assert.deepEqual(plain(c.inspectorSections('member')), ['text','fill','distortion']);
  assert.deepEqual(plain(c.inspectorSections('block')), ['text','fill','block','distortion']);
  assert.deepEqual(plain(c.inspectorSections('many')), ['text','fill']);
  assert.deepEqual(plain(c.inspectorSections('document')), ['defaultFont','canvas','storage']);
});
