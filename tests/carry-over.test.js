const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {SAVES} = require('./fixtures/saves-v12');

const carry = st => load(['js/block-math.js','js/carry-over.js']).carryBlock(st);

test('today\'s block becomes one block with auto layout on and the same settings', () => {
  const s = carry(SAVES.block());
  assert.deepEqual(plain(s.blocks), [{id:'b1', auto:true, gap:30, align:'left', x:-40, top:-70}]);
  assert.deepEqual(plain(s.layers.map(r => [r.uid, r.blk])), [['f',''], ['b','b1'], ['a','b1']]);
  assert.equal('block' in s, false);
  assert.equal(s.layers.some(r => 'stack' in r), false);
});
test('a save without a block gets an empty list of blocks and keeps its order', () => {
  const s = carry(SAVES.plain());
  assert.deepEqual(plain([s.blocks, s.layers.map(r => [r.uid, r.blk])]), [[], [['a',''], ['b','']]]);
});
test('carrying over twice changes nothing', () => {
  const once = carry(SAVES.block()), snapshot = JSON.stringify(once);
  assert.equal(JSON.stringify(carry(once)), snapshot);
});
