const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/font-library.js', 'js/font-menu.js']);
const fam = (key, family, styles) => ({key, family, styles});
const one = id => ({id, axes: null});
const families = [
  fam('inter', 'Inter', [{id:'i1', axes:{wght:400}}, {id:'i2', axes:{wght:700}}]),
  fam('lora', 'Lora', [one('l1'), one('l2'), one('l3')]),
  fam('gone', 'Gone', [one('g1')]),
  fam('solo', 'Solo', [one('s1')])
];
['i1','i2','l1','l2','l3','s1'].forEach(id => { c.FONTS[id] = {id}; });
const rows = (used, def, cur, q) => plain(c.fontMenuRows(families, used || [], def === undefined ? 'solo' : def, cur === undefined ? 'lora' : cur, q || ''));
const byKey = (list, k) => list.filter(r => r.key === k)[0];

test('the current family is ticked as In use', () => {
  const r = byKey(rows(), 'lora');
  assert.deepEqual([r.current, r.meta], [true, 'In use']);
});
test('search filters by family name ignoring case', () => {
  assert.deepEqual(rows([], '', '', 'INT').map(r => r.key), ['inter']);
});
test('meta shows Variable, N styles and Not loaded', () => {
  const list = rows([], 'solo', '');
  assert.equal(byKey(list, 'inter').meta, 'Variable');
  assert.equal(byKey(list, 'lora').meta, '3 styles');
  assert.equal(byKey(list, 'solo').meta, '1 style');
  assert.equal(byKey(list, 'gone').meta, 'Not loaded');
});
test('the default font is not removable', () => {
  const list = rows([], 'solo');
  assert.equal(byKey(list, 'solo').removable, false);
  assert.equal(byKey(list, 'lora').removable, true);
});
test('a font used by a field or a State has used true and asks before removal', () => {
  const list = rows(['l2']);
  assert.equal(byKey(list, 'lora').used, true);
  assert.equal(c.removeRequest(byKey(list, 'lora')), 'confirm');
  assert.equal(c.removeRequest(byKey(list, 'inter')), 'remove');
  assert.equal(c.removeRequest(byKey(list, 'solo')), 'blocked');
});
test('an empty library gives zero rows and the Add a font text', () => {
  assert.equal(plain(c.fontMenuRows([], [], '', '', '')).length, 0);
  assert.equal(c.emptyState(), 'Add a font');
});
