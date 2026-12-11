const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

/* two layers in a bent block and a free third, nothing selected */
function make(){
  const c = two(setup()); c.SEL = [];
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid:'c', x:-600, y:-400, ink:'#00ff00'}));
  c.recompute();
  c.id = c.groupItems(['l1','b']);
  const b = c.blockById(c.id); b.mode = 'mesh'; b.h.c10 = [1,-0.5];
  c.setSelection([]);
  return c;
}
const canvas = c => JSON.stringify([c.S.layer, c.PREV, c.geo.bb, c.SEL, c.INSIDE, c.UNDO.length,
                                    c.packState(), Object.keys(c.LAYER_CACHE), Object.keys(c.BEND_BOX)]);

test('outlines of a saved state are built aside: the canvas, selection and undo stay as they were', () => {
  const c = make(); c.setSelection(['c']);
  const st = c.presetSnapshot();
  c.blockById(c.id).h.c10 = [1,0]; c.S.x += 300; c.render();      /* the canvas moves on after saving */
  const was = canvas(c), S = c.S;
  const shapes = c.stateShapes(st);
  assert.equal(shapes.length, 3);
  assert.equal(c.S, S);
  assert.equal(canvas(c), was);
});
test('a miniature draws every layer with its own ink on the state background', () => {
  const c = make(); c.S.bg = '#123456';
  const html = c.stateThumb(c.presetSnapshot(), 4, null, 48, 28);
  assert.match(html, /class="pthumb"/);
  assert.match(html, /fill="#123456"/);
  assert.match(html, /fill="#ff0000"/);
  assert.match(html, /fill="#00ff00"/);
  assert.equal((html.match(/<path /g) || []).length, 3);
});
test('the bend of a block shows in the miniature', () => {
  const c = make(), bent = c.stateThumb(c.presetSnapshot(), 4, null, 48, 28);
  c.blockById(c.id).h.c10 = [1,0];
  assert.notEqual(c.stateThumb(c.presetSnapshot(), 4, null, 48, 28), bent);
});
test('a miniature is built once per state and drawn again when fonts change', () => {
  const c = make(), st = c.presetSnapshot();
  const first = c.stateThumb(st, 4, null, 48, 28);
  let calls = 0; const real = c.stateShapes;
  c.stateShapes = s => { calls++; return real(s); };
  assert.equal(c.stateThumb(st, 4, null, 48, 28), first);
  assert.equal(calls, 0);
  c.useWideFont();
  c.stateThumb(st, 4, null, 48, 28);
  assert.equal(calls, 1);
});
test('a state whose font is gone gets the silhouette', () => {
  const c = make(), st = c.presetSnapshot();
  st.layers[0].lines[0].font = 'gone';
  assert.match(c.stateThumb(st, 4, null, 48, 28), /class="picon"/);
});
test('old saved states and sets get miniatures after migration', () => {
  const c = make();
  const items = c.mirrorItems();
  const list = c.migratePresets(JSON.parse(JSON.stringify([{name:'s', items}])));
  list[0].items.forEach(it => assert.match(c.stateThumb(it.state, it.ar, it.boxes, 56, 32), /class="pthumb"/));
});

test('the grid puts four variations 2x2 right of the content, with a gap and no overlap', () => {
  const c = make();
  const r = {x:0, y:0, w:100, h:50};
  const plan = plain(c.setGrid([r, r, r, r], {x:-500, y:-20, w:400, h:300}));
  const at = plan.map(d => [r.x + d.dx, r.y + d.dy]);
  const gap = 20;
  assert.deepEqual(at, [[-100+gap, -20], [-100+gap+100+gap, -20], [-100+gap, -20+50+gap], [-100+gap+100+gap, -20+50+gap]]);
});
test('without content the original stays where it was saved', () => {
  const c = make();
  const plan = plain(c.setGrid([{x:5, y:6, w:10, h:10}, {x:5, y:6, w:10, h:10}, null, {x:5, y:6, w:10, h:10}], null));
  assert.deepEqual(plan[0], {dx:0, dy:0});
  assert.deepEqual(plan[2], {dx:0, dy:0});
  assert.ok(plan[1].dx > 10 && plan[3].dy > 10);
});

function placed(){
  const c = make();
  c.PRESETS = [{name:'set', items:c.mirrorItems()}];
  return c;
}
test('placing a set adds all four variations as new objects and replaces nothing', () => {
  const c = placed();
  const before = plain(c.packState()), uids = before.layers.map(r => r.uid);
  const made = c.placeSet(0);
  assert.equal(made.length, 12);
  assert.equal(c.S.layers.length, 15);
  made.forEach(u => assert.ok(uids.indexOf(u) < 0));
  assert.equal(new Set(made).size, 12);
  /* what was there is untouched */
  const now = plain(c.packState());
  before.layers.forEach(r => assert.deepEqual(now.layers.find(x => x.uid === r.uid), r));
  /* blocks stay blocks, with new ids */
  assert.equal(c.S.blocks.length, 5);
  assert.equal(new Set(c.S.blocks.map(b => b.id)).size, 5);
  /* the new objects are selected: four blocks and four free layers */
  assert.equal(c.SEL.length, 8);
  assert.ok(c.SEL.every(id => made.indexOf(id) >= 0 || (c.blockById(id) && id !== c.id)));
});
test('the placed variations do not overlap what was there or each other', () => {
  const c = placed();
  const old = c.contentBounds();
  const made = c.placeSet(0);
  c.render();
  const flat = c.visibleShapes(); c.settleBends(flat);
  const boxOf = uid => { const s = flat.find(x => x.uid === uid), o = c.bendOver(uid);
                         return o ? c.bendShape(s, o.block, o.box, true).frame : s.frame; };
  const groups = [0,1,2,3].map(v => c.unionRect(made.slice(v*3, v*3+3).map(boxOf)));
  const meet = (a, b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
  groups.forEach((g, i) => {
    assert.ok(!meet(g, old), 'variation ' + i + ' overlaps the content');
    groups.forEach((h, j) => { if(j > i) assert.ok(!meet(g, h), i + ' overlaps ' + j); });
  });
  /* 2x2: Mirrored right of Original, Flipped below it */
  assert.ok(groups[1].x > groups[0].x + groups[0].w - 1e-6);
  assert.ok(groups[2].y > groups[0].y + groups[0].h - 1e-6);
  assert.ok(Math.abs(groups[3].x - groups[1].x) < 1 && Math.abs(groups[3].y - groups[2].y) < 1);
});
test('placing a set is one undo step, and redo brings it back', () => {
  const c = placed();
  /* the working layer is not part of the composition: undo may check out another one */
  const doc = () => { const o = plain(c.packState()); delete o.layer; return JSON.stringify(o); };
  const was = doc(), steps = c.UNDO.length;
  c.placeSet(0);
  assert.equal(c.UNDO.length, steps + 1);
  const after = doc(), sel = plain(c.SEL);
  c.undo();
  assert.equal(doc(), was);
  assert.deepEqual(plain(c.SEL), []);
  c.redo();
  assert.equal(doc(), after);
  assert.deepEqual(plain(c.SEL), sel);
});
test('an auto layout block is moved through the block', () => {
  const c = make(); c.setAuto(c.id, true); c.setSelection([]); c.render();
  c.PRESETS = [{name:'set', items:c.mirrorItems()}];
  const src = c.blockById(c.id), sx = src.x;
  c.placeSet(0);
  const fresh = c.S.blocks.filter(b => b.id !== c.id);
  assert.equal(fresh.length, 4);
  fresh.forEach(b => {
    assert.equal(b.auto, true);
    const tops = c.blockMembers(b.id).map(r => c.memberBox(r.uid).top);
    c.render();
    /* settling the block leaves its members where they were put: they were moved with it */
    assert.deepEqual(c.blockMembers(b.id).map(r => c.memberBox(r.uid).top), tops);
    assert.ok(Math.abs(Math.min.apply(null, tops) - b.top) < 1e-6);
  });
  assert.equal(c.blockById(c.id).x, sx);
});
test('a set saved from a selection places only the selected objects', () => {
  const c = make(); c.setSelection(['c']);
  c.PRESETS = [{name:'set', items:c.mirrorItems()}];
  assert.ok(c.PRESETS[0].items.every(it => it.state.part));
  const made = c.placeSet(0);
  assert.equal(made.length, 4);
  assert.equal(c.S.blocks.length, 1);
  assert.equal(c.SEL.length, 4);
});
