const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const {SAVES} = require('./fixtures/saves-v12');
const FILES = ['js/state.js','js/layers.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js','js/bend.js','js/block.js',
  'js/block-math.js','js/carry-over.js','js/split-fields.js','js/storage.js'];

function setup(){
  const c = load(FILES);
  const f = fakeFont(1000, 700);
  f.charToGlyph = ch => ({advanceWidth: ch === 'W' ? 900 : 500});
  c.opentype = {parse: () => f};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer, 'a').id);
  return c;
}
const field = (text, over) => Object.assign({text, scale:100, vscale:100, align:null, gap:100, space:120, track:0, font:null}, over);
const flat = () => ({c00:[0,0], c10:[1,0], c11:[1,1], c01:[0,1]});
const bent = () => ({c00:[0,0], c10:[1,-0.25], c11:[1.1,1], c01:[0,1.2]});
function record(uid, lines, over){
  return Object.assign({uid, visible:true, x:50, y:300, ink:'#fff', lines, main:1, h:bent(), skew:{x:6, y:0}, mode:'mesh',
    box:'metrics', capBox:true, track:0, softLead:120, vscaleAll:100, kern:true, blk:''}, over);
}
const three = () => [field('AAAA', {scale:120, align:'left'}), field('WW', {vscale:90, gap:80}), field('AAAAAA', {align:'right', space:150})];
const state = layers => ({v:13, size:100, track:0, softLead:120, align:'center', layers, layer:layers[0].uid, blocks:[]});

/* where the first row of a field starts and stands, in canvas coordinates */
function place(c, st, r, li){
  const ctx = {size:st.size, y:r.y, softLead:r.softLead, track:r.track, align:st.align};
  const rows = c.layoutRows(r.lines, r.main, ctx);
  const data = rows.map(ln => c.rowAdvances(ln, r.lines[ln.li].kern || {}, r.kern));
  const maxW = c.columnWidth(data), i = rows.findIndex(x => x.li === li);
  return {y: rows[i].y, x: c.rowLeft(data[i], maxW, r.x)};
}

test('a three-field layer becomes three single-field layers in one block', () => {
  const c = setup(), st = state([record('a', three())]);
  c.splitFields(st);
  assert.equal(st.layers.length, 3);
  assert.ok(st.layers.every(r => r.lines.length === 1 && r.main === 0));
  assert.equal(st.blocks.length, 1);
  assert.deepEqual(plain(st.layers.map(r => r.blk)), [st.blocks[0].id, st.blocks[0].id, st.blocks[0].id]);
  assert.equal(st.blocks[0].auto, false);
});
test("positions are equal: each new layer's field stands where the old field stood", () => {
  const c = setup(), old = record('a', three()), st = state([JSON.parse(JSON.stringify(old))]);
  const before = [0, 1, 2].map(li => place(c, st, old, li));
  c.splitFields(st);
  /* the list shows the front layer first, so the fields come back in reverse order of the array */
  const byField = st.layers.slice().reverse();
  byField.forEach((r, li) => {
    const now = place(c, st, r, 0);
    assert.ok(Math.abs(now.y - before[li].y) < 1e-6, 'baseline of field ' + li);
    assert.ok(Math.abs(now.x - before[li].x) < 1e-6, 'left edge of field ' + li);
  });
});
test('the bend of the old layer moves to the block, the members are flat', () => {
  const c = setup(), st = state([record('a', three())]);
  c.splitFields(st);
  const b = st.blocks[0];
  assert.deepEqual(plain([b.h, b.skew, b.mode]), plain([bent(), {x:6, y:0}, 'mesh']));
  st.layers.forEach(r => assert.deepEqual(plain([r.h, r.skew]), plain([c.defaultHandles(), c.noSkew()])));
});
test('a layer already in a block keeps its block, the new layers join it', () => {
  const c = setup();
  const st = state([record('a', three(), {blk:'b9'}), record('z', [field('Z')], {blk:'b9', main:0})]);
  st.blocks = [{id:'b9', auto:false, gap:20, align:'center', x:0, top:0, h:flat(), skew:{x:0, y:0}, mode:'persp', frame:null}];
  c.splitFields(st);
  assert.equal(st.blocks.length, 1);
  assert.equal(st.layers.length, 4);
  assert.ok(st.layers.every(r => r.blk === 'b9'));
  assert.deepEqual(plain(st.layers.map(r => r.uid).sort()), ['a', 'a-2', 'a-3', 'z']);
});
test('layers with one field are untouched', () => {
  const c = setup(), one = record('a', [field('A')], {main:0}), st = state([one]);
  const copy = JSON.stringify(st);
  c.splitFields(st);
  assert.equal(JSON.stringify(st), copy);
});
test('idempotent: splitting twice gives the same state as splitting once', () => {
  const c = setup();
  const once = c.splitFields(state([record('a', three())]));
  const twice = c.splitFields(JSON.parse(JSON.stringify(once)));
  assert.deepEqual(plain(twice), plain(once));
});
test('st.layer still names an existing layer', () => {
  const c = setup(), st = state([record('a', three())]);
  c.splitFields(st);
  assert.ok(st.layers.some(r => r.uid === st.layer));
});
test('the saved fixtures open: every layer has one field, positions of single-field layers stay', () => {
  const c = setup();
  Object.keys(SAVES).forEach(name => {
    const raw = SAVES[name](), ys = raw.layers.map(r => [r.uid, r.x, r.y]);
    const st = c.migrateSettings(raw);
    assert.ok(st.layers.every(r => r.lines.length === 1), name);
    ys.forEach(([uid, x, y]) => { const r = st.layers.find(l => l.uid === uid); assert.deepEqual([r.x, r.y], [x, y], name + ' ' + uid); });
  });
});
test('version 13 saves become 14', () => {
  const c = setup(), st = c.migrateSettings(Object.assign(SAVES.plain(), {v:13}));
  assert.equal(st.v, 14);
});
test('Reset all keeps the blocks made by the migration', () => {
  const src = require('fs').readFileSync(__dirname + '/../js/controls.js', 'utf8');
  assert.match(src, /blocks:S\.blocks/);
});
/* startup order: saves are migrated before any font is parsed, so a split then would not know the widths */
test('without a loaded font the layer is left whole; split later, the fields stand where they stood', () => {
  const c = load(FILES);
  const f = fakeFont(1000, 700);
  f.charToGlyph = ch => ({advanceWidth: ch === 'W' ? 900 : 500});
  c.opentype = {parse: () => f};
  const old = record('a', three()), st = state([JSON.parse(JSON.stringify(old))]);
  c.splitFields(st);
  assert.deepEqual(plain([st.layers.length, st.layers[0].lines.length]), [1, 3]);
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer, 'a').id);
  const before = [0, 1, 2].map(li => place(c, st, old, li));
  c.splitFields(st, true);
  assert.equal(st.layers.length, 3);
  st.layers.slice().reverse().forEach((r, li) => {
    const now = place(c, st, r, 0);
    assert.ok(Math.abs(now.y - before[li].y) < 1e-6, 'baseline of field ' + li);
    assert.ok(Math.abs(now.x - before[li].x) < 1e-6, 'left edge of field ' + li);
  });
});
test('splitLoaded splits the live state and the saved States once the fonts are known', () => {
  const c = setup();
  c.PRESETS = [{id:'p', name:'p', state:state([record('a', three())])}];
  const whole = JSON.parse(JSON.stringify(c.PRESETS));
  c.PREV = null; c.ensureLayers();
  assert.equal(c.splitLoaded(), true);
  assert.equal(c.PRESETS[0].state.layers.length, 3);
  assert.equal(c.splitLoaded(), false);
});
