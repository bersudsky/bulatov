const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('node:vm'), fs = require('node:fs');
const {setup, two, plain} = require('./layers-setup');

/* l1 «A» и b «BBBBBB» в одном свободном блоке, он выделен */
function grouped(mode){
  const c = two(setup()); c.SEL = [];
  c.id = c.groupItems(['l1','b']); c.blockById(c.id).mode = mode || 'mesh';
  c.setSelection([c.id]);
  return c;
}
const settle = c => c.settleBends(c.visibleShapes());
const block = c => c.blockById(c.id);
const angle = c => { const b = block(c), r = c.bendBox(c.id);
  return Math.atan2((b.h.c10[1]-b.h.c00[1])*r.h, (b.h.c10[0]-b.h.c00[0])*r.w); };

test('a selected block has 4 points on the frame of its members', () => {
  const c = grouped();
  assert.equal(c.pointsHere(), true);
  assert.deepEqual(plain(c.envelope().box), {x:-25,y:-70,w:400,h:270});
  assert.deepEqual(plain(c.hPos('c11')), [375,200]);
});
test('the frame covers only visible members', () => {
  const c = grouped(); c.selectLayer('l1'); c.layerRecord('b').visible = false; settle(c);
  assert.deepEqual(plain(c.bendBox(c.id)), {x:-25,y:-70,w:50,h:70});
});
test('a straight bend leaves shapes as they are, a raised corner bends the members', () => {
  const c = grouped(); const flat = c.layerShape('b');
  assert.equal(c.composeShape(flat), flat);
  block(c).h.c10 = [1,-0.5];
  const bent = c.composeShape(c.layerShape('b'));
  assert.notEqual(bent.d, flat.d);
  assert.deepEqual(plain(c.layerRecord('b').h.c10), [1,0]);
});
test('the bend keeps its edge angles when the frame changes size', () => {
  const c = grouped(); block(c).h.c10 = [1,-0.5]; const before = angle(c);
  c.layerRecord('b').x += 200; settle(c);
  assert.ok(Math.abs(angle(c) - before) < 1e-9);
});
test('a font change does not bend a saved block differently after a reload', () => {
  const c = grouped(); block(c).h.c10 = [1,-0.5]; const before = angle(c);
  c.useWideFont(); c.recompute();
  const saved = JSON.parse(JSON.stringify(c.packState()));
  Object.assign(c.S, saved); c.adoptLayers(); c.PREV = null; c.recompute(); settle(c);
  assert.ok(Math.abs(angle(c) - before) < 1e-9);
});
test('with no letters left the block keeps its points', () => {
  const c = grouped(); block(c).h.c10 = [1,-0.5];
  const keep = JSON.stringify(block(c));
  c.selectLayer('l1'); c.layerRecord('b').visible = false; c.S.lines[0].text = ''; c.recompute(); settle(c);
  assert.equal(c.bendBox(c.id), null);
  assert.equal(JSON.stringify(block(c)), keep);
});
test('undoing a block point leaves the members alone', () => {
  const c = grouped(), layers = JSON.stringify(c.packState().layers);
  c.pushPointStep(); c.envelope().h.c10 = [1,-0.5]; c.undo();
  assert.deepEqual(plain(block(c).h.c10), [1,0]);
  assert.equal(JSON.stringify(c.packState().layers), layers);
});
test('undoing a block point after selecting something else selects the block again', () => {
  const c = grouped(); c.pushPointStep(); c.envelope().h.c10 = [1,-0.5]; c.setSelection([]); c.undo();
  assert.deepEqual(plain(c.selected()), [c.id]);
});
test('Reset distortion and the mode buttons act on the block', () => {
  const c = grouped(), own = c.S.mode; block(c).h.c10 = [1,-0.5];
  c.setDistortionMode('persp'); c.resetDistortion();
  assert.deepEqual(plain([block(c).mode, block(c).h.c10, c.S.mode]), ['persp',[1,0],own]);
});
test('a member inside a block has nothing to bend', () => {
  const c = grouped(); c.selectLayer('l1');
  assert.equal(c.bendOwner(), null);
  assert.equal(c.pointsHere(), false);
  c.setSelection([]); assert.equal(c.bendOwner(), null);
});
test('saving a bent block writes nothing of it into the layers', () => {
  const c = grouped(); block(c).h.c10 = [1,-0.5]; c.recompute();
  assert.deepEqual(plain(c.packState().layers.map(r => r.h.c10)), [[1,0],[1,0]]);
});
test('export bends every member and frames the file by the envelope of the block', () => {
  const c = grouped(); const flat = c.svgString(); block(c).h.c10 = [1,-0.5]; c.S.expFrame = true;
  const svg = c.svgString(), b = c.bendBounds(block(c), c.bendBox(c.id));
  assert.notEqual(svg, flat);
  assert.ok(svg.includes('viewBox="'+[b.x,b.y,b.w,b.h].map(v => v.toFixed(2)).join(' ')+'"'));
  assert.equal(Math.round(b.y), -205);
});
test('a bent shape follows a change of text color', () => {
  const c = grouped(); block(c).h.c10 = [1,-0.5]; c.selectLayer('l1');
  c.composeShapes(c.visibleShapes(), false);
  c.S.ink = '#00ff00'; c.recompute();
  assert.equal(c.composeShapes(c.visibleShapes(), false).find(s => s.uid === 'l1').ink, '#00ff00');
});

/* ---------- набор внутри изогнутого блока: участник l1 выбран ---------- */
function inside(){
  const c = grouped(); block(c).h.c10 = [1,-0.8]; block(c).h.c11 = [1,0.4];
  c.selectLayer('l1'); settle(c);
  c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.typeProxy.setSelectionRange = function(a, b){ this.selectionStart = a; this.selectionEnd = b; };
  return c;
}
/* куда на экране попала точка плоского набора участника */
function seen(c, x, y){ const q = c.blockMapper(block(c), c.bendBox(c.id))([x, y]); return c.canvasToScreen(q[0], q[1]); }
const fire = (c, type, ev) => c.CANVAS_EVENTS.filter(e => e.type === type).forEach(e => e.fn(ev));
function secondLetter(c){
  const rows = c.caretRows(c.lineLayout(), c.GLYPH_HIT, c.LAYOUT_X, 0), r = rows[0];
  return {x:r.stops[1] + 1, y:(r.top + r.bottom)/2};
}
test('a double click on a bent letter starts typing at that letter', () => {
  const c = inside(), at = secondLetter(c), p = seen(c, at.x, at.y);
  assert.ok(Math.hypot(p.x - c.canvasToScreen(at.x, at.y).x, p.y - c.canvasToScreen(at.x, at.y).y) > 5);
  fire(c, 'dblclick', {target:{}, clientX:p.x, clientY:p.y});
  assert.equal(c.typingActive(), true);
  assert.deepEqual(plain([c.typedRange().head, c.S.lines[0].text]), [1,'A']);
});
test('the caret and the field box are drawn through the bend', () => {
  const c = inside(), at = secondLetter(c);
  assert.deepEqual(plain(c.fieldPoint(at.x, at.y)), plain(seen(c, at.x, at.y)));
});
test('a screen point goes back to the flat place it came from', () => {
  const c = inside(), at = secondLetter(c), back = c.flatPoint(seen(c, at.x, at.y));
  const flat = c.canvasToScreen(at.x, at.y);
  assert.ok(Math.hypot(back.x - flat.x, back.y - flat.y) < 0.5);
});
test('a press on the bent letters of another member takes it', () => {
  const c = inside(), box = c.composeShape(c.layerShape('b')).boxes[0];
  const mid = box.reduce((s, q) => [s[0] + q.x/box.length, s[1] + q.y/box.length], [0,0]);
  const p = c.canvasToScreen(mid[0], mid[1]);
  assert.equal(c.layerAt(p), 'b');
});
test('a click on bent letters selects the field', () => {
  const c = inside(), at = secondLetter(c);
  c.selectFieldAt(seen(c, at.x, at.y));
  assert.equal(c.selectedIndex(), 0);
});
test('manual kerning picks the junction under the pointer on bent letters', () => {
  const c = inside(); c.S.lines[0].text = 'AAAA'; c.recompute(); settle(c); c.S.kernMode = true;
  const g = c.GLYPH_HIT[2], p = seen(c, g.gapX, (g.yTop + g.yBot)/2);
  c.svg.createSVGPoint = () => ({matrixTransform(){ return c.screenToCanvas(this.x, this.y); }});
  c.svg.getScreenCTM = () => ({inverse(){}});
  c.svg.setPointerCapture = () => {};
  fire(c, 'pointerdown', {button:0, target:{}, clientX:p.x, clientY:p.y, pointerId:1, preventDefault(){}});
  assert.equal(c.kernSel && c.kernSel.j, 2);
});
test('the overlay is drawn with the block frame of the text as it is now', () => {
  const c = inside();
  vm.runInContext(fs.readFileSync(__dirname+'/../js/render.js','utf8'), c);
  const before = c.bendBox(c.id).w; let seenW = null;
  c.drawOverlay = () => { seenW = c.bendBox(c.id).w; };
  c.S.lines[0].text = 'AAAAAAAAAAAAAAAAAAAA'; c.render();
  assert.ok(seenW > before);
});
function seenWarp(c, uid){
  settle(c);
  const s = c.composeShape(c.layerShape(uid));
  return s.warped.map(sp => sp.map(p => [p[0], p[1]]));
}
for(const mode of ['persp', 'mesh']){
  test('Ungroup of a bent block keeps the letters where they were seen ('+mode+'), undo gives the bend back', () => {
    const c = grouped(mode); const b = block(c);
    b.h.c10 = [1.0,-0.3]; b.h.c11 = [0.9,1.1]; b.skew = {x:8, y:-5};
    const before = {l1:seenWarp(c,'l1'), b:seenWarp(c,'b')};
    const stepBefore = c.UNDO.length;
    c.ungroupSelection(); settle(c);
    assert.equal(c.blockById(c.id), null);
    for(const uid of ['l1','b']){
      const now = seenWarp(c, uid);
      const flat = JSON.stringify(now), was = JSON.stringify(before[uid]);
      now.forEach((sp, i) => sp.forEach((p, j) => {
        assert.ok(Math.abs(p[0]-before[uid][i][j][0]) < 0.05 && Math.abs(p[1]-before[uid][i][j][1]) < 0.05, uid+' point '+i+','+j);
      }));
    }
    assert.equal(c.UNDO.length, stepBefore + 1);
    c.undo(); c.recompute(); settle(c);
    assert.ok(c.blockById(c.id));
    assert.deepEqual(plain(c.layerRecord('b').h), plain(c.defaultHandles()));
    const back = seenWarp(c, 'b');
    back.forEach((sp, i) => sp.forEach((p, j) => assert.ok(Math.abs(p[0]-before.b[i][j][0]) < 0.05)));
  });
}

const bendB = c => { c.selectLayer('b'); c.S.h.c10 = [1,-0.5]; c.settle(); };
test('grouping a bent layer keeps it bent, and Ungroup leaves it as it was', () => {
  const c = two(setup());
  bendB(c);
  const before = c.layerShape('b').d;
  const id = c.groupItems(['l1','b']); c.recompute();
  assert.equal(c.composeShape(c.layerShape('b')).d, before);
  c.ungroup(id); c.recompute();
  assert.equal(c.layerShape('b').d, before);
});
test('a bent layer under a block bent afterwards stays where it is through Ungroup', () => {
  const c = two(setup());
  bendB(c);
  const id = c.groupItems(['l1','b']); c.recompute();
  c.blockById(id).h.c10 = [1,-0.3]; c.recompute();
  const at = () => c.composeShape(c.layerShape('b')).frame, was = at();
  c.ungroup(id); c.recompute();
  const now = at();
  ['x','y','w','h'].forEach(k => assert.ok(Math.abs(now[k] - was[k]) < 2, k + ' ' + was[k] + ' ' + now[k]));
});
test('an old save keeps its picture: a bend hidden under a bent block is set aside', () => {
  const c = setup();
  const h = () => ({c00:[0,0], c10:[1,-0.5], c11:[1,1], c01:[0,1]});
  const st = bent => ({blocks:[{id:'g', parent:'', h:bent ? h() : c.defaultHandles(), skew:{x:0,y:0}}],
                       layers:[{uid:'a', blk:'g', h:h(), skew:{x:0,y:0}, mode:'persp', lines:[{text:'A'}]}]});
  const hidden = st(true); c.setHiddenBends(hidden);
  assert.deepEqual(plain(hidden.layers[0].h), plain(c.defaultHandles()));
  assert.deepEqual(plain(hidden.layers[0].aside.h), h());
  const straight = st(false); c.setHiddenBends(straight);
  assert.deepEqual(plain(straight.layers[0].h), h());
  const again = st(true); again.blocks[0].keeps = 1; c.setHiddenBends(again);
  assert.deepEqual(plain(again.layers[0].h), h());
});
