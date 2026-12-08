const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/state.js','js/util.js','js/layers.js','js/undo.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js','js/bend.js','js/editor.js','js/block.js','js/block-math.js','js/carry-over.js','js/storage.js']);

test('inv flag becomes explicit colors', () => {
  const a = c.migrateStateShape({inv:true});
  assert.deepEqual([a.ink, a.bg, 'inv' in a], ['#16161a', '#f2f1ec', false]);
  const b = c.migrateStateShape({inv:false});
  assert.deepEqual([b.ink, b.bg], ['#f4f3ef', '#16161a']);
});
test('existing colors are kept', () => {
  assert.equal(c.migrateStateShape({ink:'#ff0000', bg:'#000000'}).ink, '#ff0000');
});
test('v9 settings keep modes that older builds drop', () => {
  const s = c.migrateSettings({v:9, mode:'mesh', guides:true, track:2});
  assert.deepEqual(plain([s.v, s.mode, s.guides, s.track]), [14, 'mesh', true, 2]);
});
test('v8 swaps spacing roles, then reaches v10', () => {
  const s = c.migrateSettings({v:8, softLead:100, lines:[{text:'a'},{text:'b', gap:140}]});
  assert.deepEqual(plain([s.v, s.layers[0].softLead, s.layers[0].lines[0].gap]), [14, 140, 100]);
});
test('pre-v8 settings drop modes and split text into lines (kept whole until fonts are loaded)', () => {
  const s = c.migrateSettings({mode:'mesh', text:'a\nb', lines:[{},{}]});
  assert.deepEqual(plain([s.v, s.layers[0].mode, s.layers[0].lines.length]), [14, 'persp', 2]);
});
test('settings saved with Remember off are not touched', () => {
  assert.deepEqual(plain(c.migrateSettings({remember:false})), {remember:false});
});
