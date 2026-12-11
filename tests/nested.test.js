/* Blocks inside blocks: grouping and ungrouping by levels, nested auto layout, moving, scaling,
   undo, copies, saving, selection by levels and bends. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' vs ' + b);

/* l1 «A» at 0,0; b «BBBBBB» at 300,200; c and d copies of b further away */
function four(){
  const c = two(setup()); c.SEL = [];
  const like = (uid, x, y) => Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid, x, y});
  c.S.layers.push(like('c', -200, -300), like('d', 600, 500));
  c.recompute();
  return c;
}
const group = (c, ids) => { const id = c.groupItems(ids); c.recompute(); return id; };
/* inner blocks i (l1, b) and j (c, d) inside outer o */
function nested(){
  const c = four();
  const i = group(c, ['l1','b']), j = group(c, ['c','d']);
  const o = group(c, [i, j]);
  c.setSelection([]);
  return {c, i, j, o};
}
const order = c => plain(c.orderList().map(it => [it.uid, it.blk]));
const where = (c, uid) => plain([c.layerPlace(uid).x, c.layerPlace(uid).y]);
const all = ['l1','b','c','d'];

/* ---------- pure helpers ---------- */
test('chains, levels and parents that loop or name nothing', () => {
  const c = setup();
  const parents = {a:'', b:'a', c:'b'};
  assert.deepEqual(plain(c.chainUp('c', parents)), ['c','b','a']);
  assert.equal(c.insideOf('c', 'a', parents), true);
  assert.equal(c.insideOf('a', 'c', parents), false);
  assert.equal(c.levelItem(['x','c','b','a'], 'b'), 'c');
  assert.equal(c.levelItem(['x','c','b','a'], ''), 'a');
  assert.equal(c.levelItem(['x','c','b','a'], 'zz'), 'a');
  assert.deepEqual(plain(c.chainUp('p', {p:'q', q:'p'})), ['p','q']);      /* a loop stops */
  const blocks = [{id:'p', parent:'q'}, {id:'q', parent:'p'}, {id:'r', parent:'gone'}, {id:'s', parent:'s'}, {id:'t'}];
  c.fixParents(blocks);
  const once = JSON.stringify(blocks);
  assert.equal(blocks.filter(b => b.parent === '').length >= 4, true);
  assert.equal(c.insideOf('p', 'p', c.parentMap(blocks)), true);
  assert.equal(c.chainUp('p', c.parentMap(blocks)).length <= 2, true);
  c.fixParents(blocks);
  assert.equal(JSON.stringify(blocks), once);                                /* idempotent */
  assert.deepEqual(plain(c.deepestFirst([{id:'a', parent:''}, {id:'c', parent:'b'}, {id:'b', parent:'a'}]).map(b => b.id)), ['c','b','a']);
});
test('gathering and dragging rows know nesting', () => {
  const c = setup();
  const parents = {o:'', i:'o', k:''};
  const list = [{uid:'f', blk:''}, {uid:'a', blk:'i'}, {uid:'g', blk:'k'}, {uid:'b', blk:'o'}];
  const ids = l => plain(l.map(it => it.uid + (it.blk ? ':' + it.blk : '')));
  /* o holds a (through i) and b: they come together under b */
  assert.deepEqual(ids(c.gathered(list, 'o', parents)), ['f','g:k','a:i','b:o']);
  const tidy = c.gathered(list, 'o', parents);   /* f, g:k, a:i, b:o */
  /* a layer onto a row of the inner block joins the inner block */
  assert.deepEqual(ids(c.dragPlan(tidy, {uid:'f'}, {uid:'a'}, parents)), ['g:k','a:i','f:i','b:o']);
  /* a layer onto the outer block row joins it at its top */
  assert.deepEqual(ids(c.dragPlan(tidy, {uid:'f'}, {blk:'o'}, parents)), ['g:k','a:i','b:o','f:o']);
  /* the inner block dragged within its block stays in it */
  assert.deepEqual(ids(c.dragPlan(tidy, {blk:'i'}, {uid:'b'}, parents)), ['f','g:k','b:o','a:i']);
  assert.equal(c.dragLevel(tidy, {blk:'i'}, {uid:'b'}, parents), 'o');
  /* dragged onto a row outside its block it lands beside that row's block, at its level */
  assert.deepEqual(ids(c.dragPlan(tidy, {blk:'i'}, {uid:'g'}, parents)), ['f','a:i','g:k','b:o']);
  assert.equal(c.dragLevel(tidy, {blk:'i'}, {uid:'g'}, parents), '');
  /* a block never goes into itself */
  assert.equal(c.dragPlan(tidy, {blk:'o'}, {uid:'a'}, parents), tidy);
  assert.equal(c.dragLevel(tidy, {blk:'o'}, {blk:'i'}, parents), null);
});

/* ---------- group and ungroup ---------- */
test('two blocks group into a block around them; members stay together and in place', () => {
  const c = four(), at = all.map(u => where(c, u));
  const {i, j, o} = (() => { const i = group(c, ['l1','b']), j = group(c, ['c','d']); return {i, j, o:group(c, [i, j])}; })();
  assert.deepEqual(plain([c.blockParent(i), c.blockParent(j), c.blockParent(o)]), [o, o, '']);
  assert.deepEqual(plain(c.childItems(o).sort()), [i, j].sort());
  assert.deepEqual(plain(c.blockMembers(o).map(r => r.uid).sort()), all.slice().sort());
  assert.deepEqual(plain(all.map(u => where(c, u))), plain(at));
  assert.equal(c.blockById(o).auto, false);
  assert.ok(c.blockLabel(o).startsWith('Block '));
});
test('a block and layers still join it; items of different levels do not group', () => {
  const c = four(); const i = group(c, ['l1','b']);
  assert.equal(group(c, [i, 'c']), i);
  assert.equal(c.blockParent(i), '');
  const j = group(c, ['d', 'c']) ;
  assert.equal(j, null);                       /* c stands in i, d at the top: not one level */
  c.ungroup(i); c.recompute();
  const k = group(c, ['l1','b']), m = group(c, [k, 'c', 'd']);
  assert.equal(m, k);
  assert.deepEqual(plain(['c','d'].map(u => c.layerRecord(u).blk)), [k, k]);
});
test('grouping inside an entered block makes a block in it', () => {
  const c = four(); const o = group(c, all);
  c.setSelection(['l1','b'], o);
  assert.deepEqual(plain([c.entered(), c.selected()]), [o, ['l1','b']]);
  assert.equal(c.canGroup(c.selected()), true);
  assert.equal(c.groupSelection(), true);
  const i = c.selected()[0];
  assert.equal(c.blockParent(i), o);
  assert.equal(c.entered(), o);
  assert.deepEqual(plain(['l1','b'].map(u => c.layerRecord(u).blk)), [i, i]);
});
test('ungroup frees one level only, where it stood', () => {
  const {c, i, j, o} = nested(), at = all.map(u => where(c, u));
  assert.deepEqual(plain(c.ungroup(o).sort()), [i, j].sort());
  c.recompute();
  assert.equal(c.blockById(o), null);
  assert.deepEqual(plain([c.blockParent(i), c.blockParent(j)]), ['', '']);
  assert.deepEqual(plain(all.map(u => where(c, u))), plain(at));
  /* ungrouping an inner block puts its layers in the outer one */
  const n = nested();
  n.c.selectBlock(n.i);
  assert.deepEqual(plain([n.c.entered(), n.c.selected()]), [n.o, [n.i]]);
  assert.equal(n.c.ungroupSelection(), true);
  assert.deepEqual(plain(['l1','b'].map(u => n.c.layerRecord(u).blk)), [n.o, n.o]);
  assert.deepEqual(plain([n.c.entered(), n.c.selected().sort()]), [n.o, ['b','l1']]);
});
test('group and ungroup of nested blocks undo and redo', () => {
  const c = four();
  const state = () => JSON.stringify([order(c), c.S.blocks.map(b => [b.id, b.parent, b.auto])]);
  const s0 = state(); const i = group(c, ['l1','b']), j = group(c, ['c','d']);
  const s1 = state(); const o = group(c, [i, j]);
  const s2 = state(); c.ungroup(o); c.recompute();
  const s3 = state();
  c.undo(); c.recompute(); assert.equal(state(), s2);
  c.undo(); c.recompute(); assert.equal(state(), s1);
  c.redo(); c.recompute(); assert.equal(state(), s2);
  c.redo(); c.recompute(); assert.equal(state(), s3);
  c.undo(); c.undo(); c.undo(); c.undo(); c.recompute(); assert.equal(state(), s0);
});
test('a block emptied by deleting is gone, the block around it stays', () => {
  const {c, i, j, o} = nested();
  c.selectBlock(j); c.deleteSelection(); c.recompute();
  assert.equal(c.blockById(j), null);
  assert.equal(c.blockParent(i), o);
  c.undo(); c.recompute();
  assert.equal(c.blockParent(j), o);
  assert.deepEqual(plain(['c','d'].map(u => c.layerRecord(u).blk)), [j, j]);
});

/* ---------- auto layout ---------- */
test('an outer auto layout stacks inner blocks as one box each, inner ones keep their own', () => {
  const {c, i, j, o} = nested();
  c.setAuto(i, true); c.setAuto(j, true);
  c.blockById(i).gap = 10; c.blockById(j).gap = 30;
  c.setAuto(o, true); c.blockById(o).gap = 50;
  c.recompute();
  const kids = c.childItems(o).map(k => c.blockBounds(k));
  close(kids[1].top - kids[0].bottom, 50);
  /* inside each inner block its own gap */
  [[i, 10], [j, 30]].forEach(([id, gap]) => {
    const boxes = c.blockMembers(id).map(r => c.memberBox(r.uid));
    close(boxes[1].top - boxes[0].bottom, gap);
  });
  /* the outer alignment line holds the middle of each inner block */
  const ob = c.blockById(o);
  kids.forEach(k => close((k.x0 + k.x1)/2, ob.x));
  /* settling again moves nothing */
  const at = all.map(u => where(c, u));
  c.recompute(); c.recompute();
  assert.deepEqual(plain(all.map(u => where(c, u))), plain(at));
});
test('a free inner block inside an auto block moves as a whole, its layers keep their places in it', () => {
  const {c, i, o} = nested();
  const rel = c.layerPlace('b').x - c.layerPlace('l1').x;
  c.setAuto(o, true); c.recompute();
  close(c.layerPlace('b').x - c.layerPlace('l1').x, rel);
  assert.equal(c.blockById(i).auto, false);
});
test('a layer typed wider in an inner block pushes the outer layout', () => {
  const {c, i, j, o} = nested();
  c.setAuto(i, true); c.setAuto(j, true); c.setAuto(o, true); c.recompute();
  const lower = c.childItems(o)[1], was = c.blockBounds(lower).top;
  const upper = c.childItems(o)[0], uid = c.blockMembers(upper)[0].uid;
  c.withLayer(uid, () => { c.S.lines[0].text = 'A\nA\nA'; });
  c.recompute();
  assert.ok(c.blockBounds(lower).top > was + 1);
});

/* ---------- moving and scaling ---------- */
test('moving the outer block moves every layer and inner anchor; undo puts all back', () => {
  const {c, i, j, o} = nested();
  c.setAuto(i, true); c.recompute();
  const at = all.map(u => c.layerPlace(u)), anchor = [c.blockById(i).x, c.blockById(i).top];
  c.selectBlock(o);
  c.nudgeLayer('ArrowRight', true); c.recompute();
  all.forEach((u, k) => { close(c.layerPlace(u).x, at[k].x + 10); close(c.layerPlace(u).y, at[k].y); });
  close(c.blockById(i).x, anchor[0] + 10);
  c.undo(); c.recompute();
  all.forEach((u, k) => close(c.layerPlace(u).x, at[k].x));
  close(c.blockById(i).x, anchor[0]);
});
test('a member of an auto block inside an auto block moves the outermost one', () => {
  const {c, i, o} = nested();
  c.setAuto(i, true); c.setAuto(o, true); c.recompute();
  const other = c.layerPlace('d');
  c.selectLayer('b');
  assert.deepEqual(plain(c.movingParts()), {free:[], blocks:[o]});
  c.nudgeLayer('ArrowDown', true); c.recompute();
  close(c.layerPlace('d').y, other.y + 10);
});
test('inside a free outer block an inner block moves alone', () => {
  const {c, i, j} = nested();
  const other = c.layerPlace('c');
  c.selectBlock(i);
  c.nudgeLayer('ArrowLeft', true); c.recompute();
  assert.deepEqual(where(c, 'c'), plain([other.x, other.y]));
  close(c.layerPlace('l1').x, -10);
});
test('scaling the outer block scales the gaps and anchors of inner blocks; undo restores', () => {
  const {c, i, j, o} = nested();
  c.setAuto(i, true); c.recompute();
  c.blockById(i).gap = 20; c.recompute();
  const now = () => JSON.stringify([c.S.blocks.map(b => [b.id, b.x, b.top, b.gap]), all.map(u => where(c, u))]);
  const was = now();
  assert.equal(c.scaleItems([o], 2), true);
  assert.equal(c.blockById(i).gap, 40);
  assert.notEqual(now(), was);
  c.undo(); c.recompute();
  assert.equal(now(), was);
});

/* ---------- copies ---------- */
test('copying a nested block copies its inner blocks with new ids and parents', () => {
  const {c, i, j, o} = nested();
  c.selectBlock(o); c.duplicateSelection();
  assert.equal(c.S.layers.length, 8);
  assert.equal(c.S.blocks.length, 6);
  const copy = c.selected()[0];
  assert.notEqual(copy, o);
  assert.equal(c.blockParent(copy), '');
  assert.equal(c.childItems(copy).length, 2);
  c.childItems(copy).forEach(k => { assert.ok(c.blockById(k)); assert.ok(k !== i && k !== j); });
  /* the copy stands together, outside the source */
  const tops = c.S.layers.map(r => c.topItem(r.uid));
  assert.deepEqual(plain(tops), [o, o, o, o, copy, copy, copy, copy]);
  c.undo(); c.recompute();
  assert.equal(c.S.layers.length, 4); assert.equal(c.S.blocks.length, 3);
});
test('a copy of an inner block made inside the outer one stays in it, beside its source', () => {
  const {c, i, o} = nested();
  c.selectBlock(i); c.duplicateSelection();
  const copy = c.selected()[0];
  assert.equal(c.blockParent(copy), o);
  assert.equal(c.entered(), o);
  assert.equal(c.blockMembers(o).length, 6);
  /* still one run in the list */
  const tops = c.S.layers.map(r => c.topItem(r.uid));
  assert.ok(tops.every(t => t === o));
});

/* ---------- saving ---------- */
test('a nested composition saves and opens as it was', () => {
  const {c, i, j, o} = nested();
  c.setAuto(j, true); c.setAuto(o, true); c.recompute();
  const saved = c.migrateSettings(JSON.parse(JSON.stringify(Object.assign(c.packState(), {v:14, remember:true}))));
  assert.deepEqual(plain(saved.blocks), plain(c.S.blocks));
  const again = c.migrateSettings(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(plain(again.blocks), plain(saved.blocks));        /* migrating twice changes nothing */
  const was = JSON.stringify([order(c), all.map(u => where(c, u))]);
  Object.assign(c.S, JSON.parse(JSON.stringify(saved))); c.PREV = null; c.adoptLayers(); c.recompute();
  assert.equal(JSON.stringify([order(c), all.map(u => where(c, u))]), was);
});
test('an old save without parents opens with every block at the top', () => {
  const c = four(); const i = group(c, ['l1','b']); c.recompute();
  const st = JSON.parse(JSON.stringify(Object.assign(c.packState(), {v:13, remember:true})));
  st.blocks.forEach(b => delete b.parent);
  const saved = c.migrateSettings(st);
  assert.deepEqual(plain(saved.blocks.map(b => [b.id, b.parent])), [[i, '']]);
});
test('a save whose blocks loop or name a missing parent opens flat', () => {
  const c = four(); const i = group(c, ['l1','b']), j = group(c, ['c','d']); c.recompute();
  const st = JSON.parse(JSON.stringify(Object.assign(c.packState(), {v:14, remember:true})));
  st.blocks[0].parent = j; st.blocks[1].parent = i; st.blocks.push({id:'x', parent:'nowhere'});
  const saved = c.migrateSettings(st);
  const parents = c.parentMap(saved.blocks);
  saved.blocks.forEach(b => assert.ok(c.chainUp(b.id, parents).length <= 2));
  assert.equal(saved.blocks.filter(b => b.id === 'x')[0].parent, '');
});
test('what an older version reads: each layer still names its own block', () => {
  const {c, i, j} = nested();
  const st = c.packState();
  assert.deepEqual(plain(st.layers.map(r => r.blk).sort()), [i, i, j, j].sort());
});

/* ---------- selection ---------- */
test('items by level: outside a block its outermost block, inside it the next level', () => {
  const {c, i, o} = nested();
  assert.equal(c.itemOf('b'), o);
  c.setSelection([i], o);
  assert.equal(c.itemOf('b'), i);
  assert.equal(c.layerPicked('b'), true);
  assert.equal(c.layerPicked('c'), false);
  assert.equal(c.focusBlock(), i);
});
test('stepping in goes one level at a time; Escape steps out the same way', () => {
  const {c, i, o} = nested();
  c.setSelection([o]);
  assert.equal(c.stepInto('b'), true);
  assert.deepEqual(plain([c.entered(), c.selected()]), [o, [i]]);
  assert.equal(c.stepInto('b'), true);
  assert.deepEqual(plain([c.entered(), c.selected()]), [i, ['b']]);
  assert.equal(c.layerFocused(), true);
  assert.equal(c.stepInto('b'), false);
  assert.equal(c.escapeAction({entered:!!c.entered(), selected:true}), 'stepout');
  assert.equal(c.stepOut(), true); assert.deepEqual(plain([c.entered(), c.selected()]), [o, [i]]);
  assert.equal(c.stepOut(), true); assert.deepEqual(plain([c.entered(), c.selected()]), ['', [o]]);
  assert.equal(c.stepOut(), true); assert.deepEqual(plain(c.selected()), []);
  assert.equal(c.stepOut(), false);
});
test('selecting something outside the entered block steps out as far as needed', () => {
  const {c, i, j, o} = nested();
  c.selectLayer('b');
  assert.equal(c.entered(), i);
  c.setSelection(['c'], i);
  assert.deepEqual(plain([c.entered(), c.selected()]), [o, [j]]);
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('d'))), {uid:'e', blk:''}));
  c.setSelection(['e'], o);
  assert.deepEqual(plain([c.entered(), c.selected()]), ['', ['e']]);
});
test('select all inside an inner block takes its items', () => {
  const {c, i} = nested();
  c.selectLayer('b'); c.selectAll();
  assert.deepEqual(plain([c.entered(), c.selected().sort()]), [i, ['b','l1']]);
});
test('a new layer from an inner member leaves to the level stepped into', () => {
  const {c, i, o} = nested();
  c.setSelection([i], o);
  const r = c.addLayerBelow(false);
  assert.equal(c.layerRecord(r.uid).blk, o);
  const tops = c.S.layers.map(x => c.topItem(x.uid));
  assert.ok(tops.every(t => t === o));
  c.selectLayer('c'); c.setSelection([]);
  const free = c.addLayerBelow(false);
  assert.equal(c.layerRecord(free.uid).blk, '');
});

/* ---------- bends ---------- */
const bend = (c, id) => { const b = c.blockById(id); b.h.c10 = [1, -0.4]; c.render(); };
test('an inner block bends while the block around it is straight', () => {
  const {c, i, o} = nested(); c.render();
  bend(c, i);
  assert.equal(c.bendOver('b').block.id, i);
  assert.equal(c.bendOver('c'), null);
  c.selectBlock(i);
  assert.equal(c.bendOwner().block.id, i);
});
test('the outermost bent block wins: inner bends are set aside, kept, and come back', () => {
  const {c, i, o} = nested(); c.render();
  bend(c, i); const inner = JSON.stringify(c.blockById(i).h);
  bend(c, o);
  assert.equal(c.bendOver('b').block.id, o);
  assert.equal(c.bendOver(i).block.id, o);
  assert.equal(c.bendAside(i), true);
  c.selectBlock(i);
  assert.equal(c.bendOwner(), null);
  assert.equal(c.pointsHere(), false);
  assert.equal(JSON.stringify(c.blockById(i).h), inner);
  c.ungroup(o); c.render();
  assert.equal(c.bendOver('b').block.id, i);
});
test('the frame of an outer bend takes the letters of inner blocks', () => {
  const {c, o} = nested(); c.render();
  const box = c.bendBox(o), frames = all.map(u => c.layerShape(u).bb);
  const u = c.unionRect(frames);
  close(box.x, u.x); close(box.w, u.w); close(box.h, u.h);
});
test('export of a nested bent block works and changes with the bend', () => {
  const {c, o} = nested(); c.render(); c.S.expFrame = false;
  const flat = c.svgString();
  bend(c, o);
  const bent = c.svgString();
  assert.ok(bent.length > 0);
  assert.notEqual(bent, flat);
});

/* ---------- states ---------- */
test('a state of an inner block carries the blocks around it; a copy of it remaps parents', () => {
  const {c, i, o} = nested();
  const st = c.scopedSnapshot([i]);
  assert.deepEqual(plain(st.blocks.map(b => b.id).sort()), [i, o].sort());
  assert.equal(st.layers.length, 2);
  const add = c.addStateCopy(st, {dx:1000, dy:0});
  assert.equal(add.items.length, 1);
  const top = add.items[0];
  assert.ok(c.blockById(top) && c.blockParent(top) === '');
  assert.equal(c.childItems(top).length, 1);
  assert.equal(c.blockParent(c.childItems(top)[0]), top);
});
test('mirroring moves an inner block with its outermost block', () => {
  const c = setup();
  const L = (uid, blk, x) => ({uid, blk, x, y:0, h:c.defaultHandles(), skew:{x:0, y:0}, visible:true});
  const layers = [L('a', 'i', 0), L('b', 'o', 100), L('f', '', 300)];
  const rects = {a:{x:0, y:0, w:50, h:10}, b:{x:100, y:0, w:50, h:10}, f:{x:300, y:0, w:50, h:10}};
  const blocks = [{id:'o', parent:'', x:0, top:0}, {id:'i', parent:'o', x:0, top:0}];
  const out = c.mirrorLayers(layers, rects, true, false, blocks);
  /* the block o (0..150) mirrors inside 0..350 to 200..350: a and b both move by 200 */
  assert.deepEqual(plain(out.map(r => r.x)), [200, 300, 0]);
  assert.deepEqual(plain(blocks.map(b => b.x)), [200, 200]);
});

/* ---------- panel ---------- */
test('the layers list indents rows by depth and heads each block with its row', () => {
  const c = setup(['js/icons.js','js/field-fonts.js','js/layers-panel.js']);
  c.S.layers[0].uid = c.S.layer = 'l1';
  c.addLayer(400); c.addLayer(800); c.addLayer(1200);
  const [w, x, y, z] = c.S.layers.map(r => r.uid);
  c.SEL = [];
  const i = c.groupItems([w, x]), j = c.groupItems([y, z]), o = c.groupItems([i, j]);
  const html = c.layerRowsHTML();
  const rows = html.match(/<div class="row lyr[^"]*" data-(uid|blk)="[^"]+"[^>]*>/g);
  assert.deepEqual(rows.map(r => /data-blk/.test(r) ? 'B' + (/deep/.test(r) ? 2 : (/member/.test(r) ? 1 : 0)) : 'L' + (/deep/.test(r) ? 2 : (/member/.test(r) ? 1 : 0))),
                   ['B0', 'B1', 'L2', 'L2', 'B1', 'L2', 'L2']);
  assert.ok(html.includes('--depth:2'));
});

test('dragging an inner block row out of its block takes it to the top level; undo brings it back', () => {
  const {c, i, o} = nested();
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('d'))), {uid:'e', blk:''}));
  c.dragRows({blk:i}, {uid:'e'});
  assert.equal(c.blockParent(i), '');
  assert.deepEqual(plain(c.childItems('').sort()), [i, o, 'e'].sort());
  c.undo();
  assert.equal(c.blockParent(i), o);
});
test('the flat editor keeps an outer block while a member of an inner block is picked in it', () => {
  const {c, i, o} = nested();
  c.selectBlock(o); c.openEditor();
  assert.equal(c.editorTarget(), o);
  assert.equal(c.inEditor('b'), true);
  c.selectLayer('b'); c.render();
  assert.equal(c.editorTarget(), o);
  c.closeEditor();
  c.selectBlock(i); c.openEditor();
  assert.equal(c.editorTarget(), i);
  assert.equal(c.inEditor('c'), false);
  c.closeEditor();
});

/* ---------- inspector ---------- */
test('the inspector: an inner block is a block, titled after the block it stands in', () => {
  const {c, i, o} = nested();
  c.selectBlock(i);
  assert.equal(c.inspectorModeNow(), 'block');
  assert.deepEqual(plain(c.inspectorSections('block')), ['text','fill','block','distortion']);
  c.syncInspectorTitle('block');
  const html = c.document.getElementById('inspBar').innerHTML;
  assert.ok(html.includes('>' + c.blockLabel(o) + '</button>') && html.includes(c.blockLabel(i)));
  c.selectTitleBlock();
  assert.deepEqual(plain([c.entered(), c.selected()]), ['', [o]]);
  c.selectLayer('b');
  assert.equal(c.inspectorModeNow(), 'member');
  assert.equal(c.currentBlock(), i);
});
