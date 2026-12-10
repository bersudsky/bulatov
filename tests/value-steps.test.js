/* Settings that are undo steps: one step per gesture, only what changed, on every selected layer. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const view = () => two(setup());
const rec = (c, uid) => uid === c.S.layer ? c.S : c.layerRecord(uid);
const field = (c, uid) => (uid === c.S.layer ? c.S.lines : c.layerRecord(uid).lines)[0];

test('a live gesture is one step and a gesture back to the start is none', () => {
  const c = view(), start = c.S.bg, steps = c.UNDO.length;
  const set = (v, live) => c.valueEdit('bg', [{doc:true, prop:'bg'}], () => { c.S.bg = v; }, live);
  for(let i = 0; i < 20; i++) set('#1010' + (10 + i), true);
  set('#101040', false);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.S.bg, start);
  set('#202020', true); set(start, false);
  assert.equal(c.UNDO.length, steps);
});
test('block and document targets restore and redo', () => {
  const c = view();
  const id = c.groupItems(['l1', 'b']); c.recompute();
  const gap = c.blockById(id).gap, bg = c.S.bg;
  c.valueEdit('x', [{blk:id, prop:'gap'}, {doc:true, prop:'bg'}],
    () => { c.blockById(id).gap = gap + 30; c.S.bg = '#123123'; });
  c.undo();
  assert.deepEqual([c.blockById(id).gap, c.S.bg], [gap, bg]);
  c.redo();
  assert.deepEqual([c.blockById(id).gap, c.S.bg], [gap + 30, '#123123']);
});
test('a step of a deleted layer is skipped without error', () => {
  const c = view();
  const ink = c.S.ink;
  c.valueEdit('ink', [{uid:'b', prop:'ink'}, {uid:'l1', prop:'ink'}],
    () => { c.withLayer('b', () => { c.S.ink = '#00ff00'; }); c.S.ink = '#0000ff'; });
  c.deleteLayer('b');
  c.undo();
  assert.equal(c.S.ink, ink);
  assert.equal(c.layerRecord('b'), null);
});
test('editSelected pushes no step when nothing changed', () => {
  const c = view(), steps = c.UNDO.length;
  c.editSelected('gap', field(c, 'l1').gap);
  assert.equal(c.UNDO.length, steps);
});

test("one layer's colour undoes", () => {
  const c = view(); c.SEL = ['l1'];
  const ink = c.S.ink, steps = c.UNDO.length;
  c.setColor('ink', '#123456');
  assert.equal(c.S.ink, '#123456');
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.S.ink, ink);
});
test('a background colour drag is one step', () => {
  const c = view(), bg = c.S.bg, steps = c.UNDO.length;
  for(let i = 0; i < 10; i++) c.setColor('bg', '#2020' + (20 + i), true);
  c.setColor('bg', '#202040');
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.S.bg, bg);
});
test('Swap colors undoes both', () => {
  const c = view(); c.SEL = ['l1'];
  const was = [c.S.ink, c.S.bg];
  c.swapColors();
  assert.deepEqual([c.S.ink, c.S.bg], [was[1], was[0]]);
  c.undo();
  assert.deepEqual([c.S.ink, c.S.bg], was);
});

const block = c => { const id = c.groupItems(['l1', 'b']); c.recompute(); c.SEL = [id]; c.INSIDE = ''; return id; };
test('Converging/Uniform undoes for a layer and for a block', () => {
  const c = view(); c.SEL = ['l1'];
  const mode = c.S.mode, other = mode === 'mesh' ? 'persp' : 'mesh';
  c.setDistortionMode(other);
  assert.equal(c.S.mode, other);
  c.undo();
  assert.equal(c.S.mode, mode);
  const id = block(c), bm = c.blockById(id).mode, bo = bm === 'mesh' ? 'persp' : 'mesh';
  c.setDistortionMode(bo);
  assert.equal(c.blockById(id).mode, bo);
  c.undo();
  assert.equal(c.blockById(id).mode, bm);
});
['box', 'capBox'].forEach(prop => {
  const on = prop === 'box' ? 'metrics' : true, off = prop === 'box' ? 'ink' : false;
  test(prop + ' with a block selected changes every member, one undo', () => {
    const c = view();
    ['l1', 'b'].forEach(uid => { rec(c, uid)[prop] = on; });
    block(c);
    const steps = c.UNDO.length;
    c.setTrim(prop, off);
    assert.deepEqual(['l1', 'b'].map(uid => rec(c, uid)[prop]), [off, off]);
    assert.equal(c.UNDO.length, steps + 1);
    c.undo();
    assert.deepEqual(['l1', 'b'].map(uid => rec(c, uid)[prop]), [on, on]);
  });
});

test('Font kerning with two layers selected changes both, one undo', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  ['l1', 'b'].forEach(uid => { rec(c, uid).kern = true; });
  const steps = c.UNDO.length;
  c.setFontKerning(false);
  assert.deepEqual(['l1', 'b'].map(uid => rec(c, uid).kern), [false, false]);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.deepEqual(['l1', 'b'].map(uid => rec(c, uid).kern), [true, true]);
});
test('kerning Reset clears pairs of every selected layer, one undo restores them', () => {
  const c = view(); c.SEL = ['l1', 'b'];
  field(c, 'l1').kern = {0:12}; field(c, 'b').kern = {2:-5};
  const steps = c.UNDO.length;
  c.resetKerning();
  assert.deepEqual(plain(['l1', 'b'].map(uid => field(c, uid).kern)), [{}, {}]);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.deepEqual(plain(['l1', 'b'].map(uid => field(c, uid).kern)), [{0:12}, {2:-5}]);
});

test('a block gap scrub is one step', () => {
  const c = view(), id = block(c);
  c.setAuto(id, true);
  const gap = c.blockById(id).gap, steps = c.UNDO.length;
  for(let i = 1; i <= 10; i++) c.setBlockGap(gap + i, false);
  c.setBlockGap(gap + 12, true);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.blockById(id).gap, gap);
  c.redo();
  assert.equal(c.blockById(id).gap, gap + 12);
});
test("block alignment undoes the block's and the members' alignment", () => {
  const c = view(), id = block(c);
  c.setAuto(id, true); c.recompute();
  const b = c.blockById(id), was = [b.align, b.x, field(c, 'l1').align, field(c, 'b').align];
  const to = b.align === 'left' ? 'right' : 'left';
  c.blockAlignStep(id, to);
  assert.deepEqual([b.align, field(c, 'l1').align, field(c, 'b').align], [to, to, to]);
  c.undo();
  const nb = c.blockById(id);
  assert.deepEqual(plain([nb.align, nb.x, field(c, 'l1').align, field(c, 'b').align]), plain(was));
});

const wideId = c => c.registerFont(new TextEncoder().encode('W').buffer, 'w').id;
test("choosing a layer's font undoes to the previous font and cap height", () => {
  const c = view(); c.SEL = ['l1'];
  const L = c.S.lines[0], was = plain([L.font || null, L.axes || null, L.scale]);
  const w = wideId(c), steps = c.UNDO.length;
  c.setFieldFont(L, w, null);
  assert.equal(L.font, w);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.deepEqual(plain([c.S.lines[0].font || null, c.S.lines[0].axes || null, c.S.lines[0].scale]), was);
  c.redo();
  assert.equal(c.S.lines[0].font, w);
});
test("a layer's axis scrub is one step", () => {
  const c = view(); c.SEL = ['l1'];
  const L = c.S.lines[0], fe = c.fontFor(L);
  fe.axes = [{tag:'wght', min:100, max:900, def:400}];
  c.settle = c.render = () => {};                 /* the fake font cannot draw a variable instance */
  const steps = c.UNDO.length;
  for(let v = 410; v <= 500; v += 10) c.setFieldAxis(L, 'wght', v, true);
  c.setFieldAxis(L, 'wght', 520, false);
  assert.equal(c.UNDO.length, steps + 1);
  assert.equal(L.axes.wght, 520);
  c.undo();
  assert.equal(c.S.lines[0].font || null, null);
});

test('choosing a default font undoes and redoes', () => {
  const c = view(), was = c.DEFAULT_FONT_ID, w = wideId(c), steps = c.UNDO.length;
  c.changeDefaultFont(c.FONTS[w], null);
  assert.equal(c.DEFAULT_FONT_ID, w);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.DEFAULT_FONT_ID, was);
  c.redo();
  assert.equal(c.DEFAULT_FONT_ID, w);
});
test('a default axis scrub is one step; one back to the start is none', () => {
  const c = view(), fe = c.FONTS[c.DEFAULT_FONT_ID];
  fe.axes = [{tag:'wght', min:100, max:900, def:400}];
  c.settle = c.render = () => {};
  const steps = c.UNDO.length;
  for(let v = 410; v <= 500; v += 10) c.changeDefaultFont(fe, {wght:v}, true);
  c.changeDefaultFont(fe, {wght:520}, false);
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.DEFAULT_AXES, null);
  const now = c.UNDO.length;
  c.changeDefaultFont(fe, {wght:600}, true); c.changeDefaultFont(fe, null, false);
  assert.equal(c.UNDO.length, now);
});
test('undoing the default font leaves the document alone', () => {
  const c = view(), was = c.DEFAULT_FONT_ID, w = wideId(c);
  c.changeDefaultFont(c.FONTS[w], null);
  c.S.lines[0].text = 'typed later';
  c.undo();
  assert.equal(c.DEFAULT_FONT_ID, was);
  assert.equal(c.S.lines[0].text, 'typed later');
});
