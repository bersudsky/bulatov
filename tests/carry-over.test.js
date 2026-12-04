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

const both = st => { const c = load(['js/block-math.js','js/carry-over.js']); return c.carryBlock(c.carryPlane(st)); };
const state = s => plain([s.blocks.map(b => [b.auto, b.mode, !!b.frame]), s.layers.map(r => [r.uid, r.blk]), s.editor, 'plane' in s]);

test('a Plane without a block becomes one block of all layers, not auto laid out', () => {
  assert.deepEqual(state(both(SAVES.planeFree())),
    [[[false,'persp',true]], [['a','b1'], ['b','b1']], {split:0.4, guides:[{id:'g1', axis:'x', pos:40}]}, false]);
});
test('a Plane over a block holding every layer keeps auto layout on', () => {
  const s = both(SAVES.planeBlock());
  assert.deepEqual(plain([s.blocks.length, s.blocks[0].auto, s.blocks[0].gap, s.blocks[0].align, s.blocks[0].skew]), [1,true,30,'right',{x:8,y:-5}]);
});
test('a Plane over a block and free layers takes them all, auto layout off, order kept', () => {
  assert.deepEqual(state(both(SAVES.planeMixed())),
    [[[false,'mesh',true]], [['b','b1'], ['f','b1'], ['h','b1'], ['a','b1']], {split:0.4, guides:[{id:'g1', axis:'x', pos:40}]}, false]);
});
test('a released Plane gives no block, and its points are not carried over', () => {
  const st = SAVES.planeFree(); st.plane.on = false;
  const s = both(st);
  assert.deepEqual(plain([s.blocks, s.layers.map(r => r.blk), 'plane' in s]), [[], ['',''], false]);
});
test('carrying a Plane over twice changes nothing', () => {
  const once = both(SAVES.planeMixed()), snapshot = JSON.stringify(once);
  assert.equal(JSON.stringify(both(once)), snapshot);
});
