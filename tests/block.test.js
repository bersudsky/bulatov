const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const make = () => two(setup(EXTRA));
/* оба слоя уже в блоке: A сверху, BBBBBB под ним */
function blocked(){
  const c = make();
  c.S.stack = true; c.layerRecord('b').stack = true;
  c.S.layers.reverse();                       /* верх списка — верх блока */
  c.S.block = {gap:20, align:'center', x:0, top:-70};
  c.recompute();
  return c;
}
const at = (c, uid) => uid === c.S.layer ? [c.S.x, c.S.y] : [c.layerRecord(uid).x, c.layerRecord(uid).y];

test('members are stacked with the gap between letter edges', () => {
  const c = blocked();
  assert.deepEqual(plain([at(c,'l1'), at(c,'b')]), [[0,0],[0,55]]);
});
test('a size change keeps the gap and the top of the block', () => {
  const c = blocked(); c.S.lines[0].scale = 200; c.recompute();
  assert.deepEqual(plain([at(c,'l1'), at(c,'b')]), [[0,70],[0,125]]);
});
test('a change in an unselected member settles too', () => {
  const c = blocked(); c.layerRecord('b').lines[0].scale = 100; c.openLayer('b'); c.recompute();
  c.openLayer('l1'); c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,90]);
});
test('a hidden member takes no space', () => {
  const c = blocked(); c.openLayer('b'); c.layerRecord('l1').visible = false; c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,-35]);
});
test('a member is flat and keeps its own points', () => {
  const c = make(); c.S.h.c10 = [1,-0.5]; c.S.stack = true; c.recompute();
  assert.deepEqual(plain([c.warpUV(1,0), c.S.h.c10[1] !== 0]), [[1,0],true]);
});
test('repeated settling and a new default font do not move the anchor', () => {
  const c = blocked(); c.recompute(); c.useWideFont(); c.recompute();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'l1')[1]]), [0,-70,0]);
});
test('saving and exporting leave the selected layer and its frame alone', () => {
  const c = blocked(); const before = JSON.stringify([c.S.layer, c.S.lines, c.PREV, c.geo.d]);
  c.packState(); c.svgString();
  assert.equal(JSON.stringify([c.S.layer, c.S.lines, c.PREV, c.geo.d]), before);
});

/* ---------- вход, выход, выключка ---------- */
const order = c => c.S.layers.map(r => r.uid);
function joined(){ const c = make(); c.joinBlock('l1'); c.joinBlock('b'); return c; }

test('the first member sets the block, the next one takes its place by height', () => {
  const c = joined();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, order(c), at(c,'l1'), at(c,'b')]), [0,-70,['b','l1'],[0,0],[0,55]]);
});
test('a layer that stood higher joins on top', () => {
  const c = make(); c.layerRecord('b').y = -500; c.joinBlock('l1'); c.joinBlock('b');
  assert.deepEqual(plain([order(c), at(c,'b'), at(c,'l1')]), [['l1','b'],[0,-35],[0,55]]);
});
test('alignment moves the layers, not the block, and reaches their fields', () => {
  const c = joined(); c.setBlockAlign('left');
  assert.deepEqual(plain([c.S.block.x, at(c,'l1')[0], at(c,'b')[0]]), [-75,-50,0]);
  assert.deepEqual(plain([c.S.lines[0].align, c.layerRecord('b').lines[0].align]), ['left','left']);
});
test('leaving keeps the place and brings back the shape', () => {
  const c = make(); c.layerRecord('b').h.c10 = [1,-0.5]; c.joinBlock('l1'); c.joinBlock('b');
  c.leaveBlock('b');
  assert.deepEqual(plain([c.layerRecord('b').stack, at(c,'b'), c.layerRecord('b').h.c10]), [false,[0,55],[1,-0.5]]);
});
test('undo of joining returns positions, order and field alignment', () => {
  const c = make(); c.joinBlock('l1'); c.setBlockAlign('left');
  c.joinBlock('b'); c.undo();
  assert.deepEqual(plain([c.layerRecord('b').stack, at(c,'b'), order(c), c.layerRecord('b').lines[0].align]),
                   [false,[300,200],['l1','b'],null]);
});
test('undo of the last member leaving returns the block where it was', () => {
  const c = make(); c.joinBlock('l1'); c.leaveBlock('l1'); c.joinBlock('b'); c.undo(); c.undo();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'l1')]), [0,-70,[0,0]]);
});
test('a new layer and a copy join right below a member', () => {
  const c = joined(); const n = c.addLayer(999); c.recompute();
  assert.deepEqual(plain([order(c), n.stack]), [['b',n.uid,'l1'],true]);
  const d = c.duplicateLayer('l1'); c.recompute();
  assert.deepEqual(plain(order(c)), ['b',n.uid,d.uid,'l1']);
});
test('a deleted member leaves no hole and returns on undo', () => {
  const c = joined(); c.deleteLayerAction('l1');
  assert.deepEqual(plain(at(c,'b')), [0,-35]);
  c.undo(); c.recompute();
  assert.deepEqual(plain(at(c,'b')), [0,55]);
});
test('after the last member leaves, the next one starts the block anew', () => {
  const c = make(); c.joinBlock('l1'); c.leaveBlock('l1'); c.joinBlock('b');
  assert.deepEqual(plain([c.S.block.x, c.S.block.top]), [300,165]);
});
test('Reset all keeps the block, its gap and alignment', () => {
  const c = joined(); c.S.block.gap = 40; c.setBlockAlign('right'); c.resetAllSettings();
  assert.deepEqual(plain([c.S.block.gap, c.S.block.align, c.S.stack]), [40,'right',true]);
});

/* ---------- на холсте ---------- */
test('nudging a member moves the whole block, and undo returns it', () => {
  const c = joined(); c.nudgeLayer('ArrowRight', true, false); c.recompute();
  assert.deepEqual(plain([at(c,'l1')[0], at(c,'b')[0]]), [10,10]);
  c.undo();
  assert.deepEqual(plain([at(c,'l1')[0], at(c,'b')[0]]), [0,0]);
});
test('undoing a move after the alignment changed returns the block, not just its line', () => {
  const c = joined(); c.nudgeLayer('ArrowRight', true, false); c.setBlockAlign('left'); c.undo();
  assert.deepEqual(plain([c.S.block.x, at(c,'b')[0]]), [-75,0]);
});
test('dragging a member moves the block', () => {
  const c = joined(); c.S.snap = false;
  const ev = p => ({clientX:p.x, clientY:p.y, shiftKey:false});
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const u = c.unitsPerPx(), s = c.moveSession('l1', ev({x:0,y:0}));
  s.move(ev({x:30/u, y:50/u})); s.end();
  assert.deepEqual(plain([c.S.block.x, c.S.block.top, at(c,'b')].map(v => JSON.parse(JSON.stringify(v), (k,n) => typeof n === 'number' ? Math.round(n*1000)/1000 : n))), [30,-20,[30,105]]);
});
test('a member snaps by the box of the block', () => {
  const c = joined();
  assert.deepEqual(plain(c.layerSnapPoints()),
    [{x:-75,y:-70},{x:75,y:-70},{x:75,y:55},{x:-75,y:55},{x:0,y:-70}]);
});
test('with Plane off a member has no distortion to reset', () => {
  const c = make(); c.S.h.c10 = [1,-0.5]; c.joinBlock('l1');
  const kept = c.S.h.c10[1]; c.resetDistortion(); c.setDistortionMode('mesh');
  assert.deepEqual(plain([c.S.h.c10[1], c.S.mode, c.flatMember()]), [kept,'persp',true]);
});
test('typing in a member leaves the view still: the alignment line stays where it is', () => {
  const c = joined(); c.setBlockAlign('left');
  c.typing = {cx:c.compositionCentre()};
  const x = c.view.x; c.S.lines[0].text = 'AAAA'; c.redrawInPlace();
  assert.equal(c.view.x, x);
});
