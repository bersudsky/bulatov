const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' vs ' + b);

/* l1 — «A» в начале координат, b — «BBBBBB» ниже и правее */
const three = () => {
  const c = two(setup()); c.SEL = [];
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid:'c', x:-200, y:-300}));
  c.recompute();
  return c;
};
const where = (c, uid) => plain([c.layerPlace(uid).x, c.layerPlace(uid).y]);
const order = c => plain(c.orderList().map(it => [it.uid, it.blk]));
const group = (c, ids) => { const id = c.groupItems(ids); c.recompute(); return id; };

test('grouping moves nothing and starts with auto layout off', () => {
  const c = three(), at = ['l1','b'].map(u => where(c, u));
  const id = group(c, ['l1','b']);
  assert.equal(c.blockById(id).auto, false);
  assert.deepEqual(plain(['l1','b'].map(u => where(c, u))), plain(at));
});
test('members are gathered under the frontmost of them', () => {
  const c = three(); const id = group(c, ['l1','c']);
  assert.deepEqual(order(c), [['b',''], ['l1',id], ['c',id]]);
});
test('auto layout on orders members by height and keeps the top and the alignment edge', () => {
  const c = three(); const id = group(c, ['l1','b','c']);
  const before = c.blockBounds(id);
  c.setAuto(id, true);
  /* c выше всех, b ниже всех; передний в списке — верхний на холсте */
  assert.deepEqual(plain(c.blockMembers(id).map(r => r.uid)), ['c','l1','b']);
  const after = c.blockBounds(id);
  close(after.top, before.top);
  close((after.x0 + after.x1)/2, (before.x0 + before.x1)/2);
  const boxes = ['c','l1','b'].map(u => c.memberBox(u));
  close(boxes[1].top - boxes[0].bottom, c.blockById(id).gap);
  close(boxes[2].top - boxes[1].bottom, c.blockById(id).gap);
});
test('auto layout off leaves members where they stand', () => {
  const c = three(); const id = group(c, ['l1','b','c']); c.setAuto(id, true);
  const at = ['l1','b','c'].map(u => where(c, u));
  c.setAuto(id, false); c.recompute();
  assert.deepEqual(plain(['l1','b','c'].map(u => where(c, u))), plain(at));
});
test('moving a free block shifts every member by the same amount', () => {
  const c = three(); const id = group(c, ['l1','b']);
  const at = ['l1','b'].map(u => c.layerPlace(u));
  c.moveBlock(c.blockAt(id), 15, -7); c.recompute();
  ['l1','b'].forEach((u, i) => { close(c.layerPlace(u).x, at[i].x + 15); close(c.layerPlace(u).y, at[i].y - 7); });
});
test('moving a block with auto layout shifts it as a whole', () => {
  const c = three(); const id = group(c, ['l1','b']); c.setAuto(id, true);
  const box = c.blockBounds(id);
  c.moveBlock(c.blockAt(id), 15, -7); c.recompute();
  close(c.blockBounds(id).x0, box.x0 + 15); close(c.blockBounds(id).top, box.top - 7);
});
test('a member moved inside a free block moves alone', () => {
  const c = three(); group(c, ['l1','b']); c.selectLayer('b');
  const other = where(c, 'l1'), mine = c.layerPlace('b');
  c.nudgeLayer('ArrowRight', true); c.recompute();
  assert.deepEqual(where(c, 'l1'), other);
  close(c.layerPlace('b').x, mine.x + 10);
});
test('a member moved inside a block with auto layout moves the block', () => {
  const c = three(); const id = group(c, ['l1','b']); c.setAuto(id, true); c.selectLayer('b');
  const other = c.layerPlace('l1');
  c.nudgeLayer('ArrowRight', true); c.recompute();
  close(c.layerPlace('l1').x, other.x + 10);
});
test('one block and layers join it; two blocks make a block around them', () => {
  const c = three(); const id = group(c, ['l1','b']);
  assert.equal(c.canGroup([id, 'c']), true);
  assert.equal(group(c, [id, 'c']), id);
  assert.equal(c.blockMembers(id).length, 3);
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('c'))), {uid:'d', blk:''}),
                  Object.assign(JSON.parse(JSON.stringify(c.layerRecord('c'))), {uid:'e', blk:''}));
  const second = group(c, ['d','e']);
  assert.equal(c.canGroup([id, second]), true);
  const outer = group(c, [id, second]);
  assert.equal(c.blockById(id).parent, outer);
  assert.equal(c.blockById(second).parent, outer);
  assert.equal(c.blockMembers(outer).length, 5);
});
test('one item cannot be grouped, one member alone inside a block neither', () => {
  const c = three(); assert.equal(c.canGroup(['l1']), false);
  group(c, ['l1','b']); c.selectLayer('b');
  assert.equal(c.canGroup(c.selected()), false);
});
test('ungrouping frees the members where they are, with their own shapes', () => {
  const c = three(); c.layerRecord('b').h.c11 = [1.3, 1.4]; c.recompute();
  const id = group(c, ['l1','b']), at = where(c, 'b');
  assert.deepEqual(plain(c.ungroup(id).sort()), ['b','l1']);
  c.recompute();
  assert.deepEqual(where(c, 'b'), at);
  assert.deepEqual(plain(c.layerRecord('b').h.c11), [1.3, 1.4]);
  assert.equal(c.blockById(id), null);
});
test('a block with no members left is gone', () => {
  const c = three(); const id = group(c, ['l1','b']);
  c.setSelection([id]); c.deleteSelection(); c.recompute();
  assert.equal(c.blockById(id), null);
  assert.deepEqual(order(c), [['c','']]);
});
test('dragging a list row into a block joins it, out of it leaves', () => {
  const c = setup();
  const list = [{uid:'f', blk:''}, {uid:'a', blk:'k'}, {uid:'b', blk:'k'}, {uid:'g', blk:''}];
  const ids = l => plain(l.map(it => it.uid + (it.blk ? ':' + it.blk : '')));
  assert.deepEqual(ids(c.dragPlan(list, {uid:'f'}, {uid:'a'})), ['a:k','f:k','b:k','g']);
  assert.deepEqual(ids(c.dragPlan(list, {uid:'a'}, {uid:'g'})), ['f','b:k','g','a']);
});
test('a block row drags the whole block and never lands inside another', () => {
  const c = setup();
  const list = [{uid:'f', blk:''}, {uid:'a', blk:'k'}, {uid:'b', blk:'k'}, {uid:'d', blk:'m'}, {uid:'e', blk:'m'}];
  const ids = l => plain(l.map(it => it.uid));
  assert.deepEqual(ids(c.dragPlan(list, {blk:'k'}, {uid:'f'})), ['a','b','f','d','e']);
  assert.deepEqual(ids(c.dragPlan(list, {blk:'k'}, {uid:'d'})), ['f','d','e','a','b']);
});
test('group, ungroup and the auto switch undo', () => {
  const c = three(); const state = () => JSON.stringify([order(c), c.S.blocks.map(b => [b.id, b.auto, b.gap, b.align, b.x, b.top]), ['l1','b','c'].map(u => where(c, u))]);
  const s0 = state(); const id = group(c, ['l1','c']);
  const s1 = state(); c.setAuto(id, true); c.recompute();
  const s2 = state(); c.ungroup(id); c.recompute();
  c.undo(); c.recompute(); assert.equal(state(), s2);
  c.undo(); c.recompute(); assert.equal(state(), s1);
  c.undo(); c.recompute(); assert.equal(state(), s0);
});
test('moving a block undoes', () => {
  const c = three(); const id = group(c, ['l1','b']); c.setSelection([id]);
  const at = ['l1','b'].map(u => where(c, u));
  c.nudgeLayer('ArrowDown', true); c.recompute(); c.undo(); c.recompute();
  assert.deepEqual(plain(['l1','b'].map(u => where(c, u))), plain(at));
});
test('a saved composition with blocks opens as it was', () => {
  const c = three(); const id = group(c, ['l1','b']); c.setAuto(id, true); c.recompute();
  const saved = c.migrateSettings(JSON.parse(JSON.stringify(Object.assign(c.packState(), {v:13, remember:true}))));
  assert.deepEqual(plain(saved.blocks), plain(c.S.blocks));
  assert.deepEqual(plain(saved.layers.map(r => r.blk)), plain(c.orderList().map(it => it.blk)));
});
test('Shift+A gathers the selection into an auto layout block in one undo step, and toggles a block', () => {
  const {setup, two} = require('./layers-setup');
  const c = two(setup()); c.setSelection(['l1','b']);
  const n = c.UNDO.length;
  assert.equal(c.autoLayoutSelection(), true);
  const id = c.focusBlock();
  assert.ok(id && c.blockById(id).auto);
  assert.equal(c.UNDO.length, n + 1);
  c.autoLayoutSelection();
  assert.equal(c.blockById(id).auto, false);
  c.undo();
  assert.equal(c.blockById(id).auto, true);
  c.undo();
  assert.equal(c.blockById(id), null);
});
