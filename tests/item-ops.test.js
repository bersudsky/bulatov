const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

const view = () => { const c = two(setup()); c.SEL = []; c.S.snap = false; c.fitView(); return c; };
const ev = (p, keys) => Object.assign({clientX:p.x, clientY:p.y, button:0, pointerId:1, preventDefault(){}}, keys);
const middle = (c, uid) => {
  const poly = c.layerShape(uid).boxes[0];
  const m = poly.reduce((s,p) => ({x:s.x+p.x/poly.length, y:s.y+p.y/poly.length}), {x:0,y:0});
  return c.canvasToScreen(m.x, m.y);
};
function drag(c, uid, by, keys){
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const from = middle(c, uid), s = c.moveSession(uid, ev(from, keys)), to = {x:from.x+by[0], y:from.y+by[1]};
  s.move(ev(to, keys));
  return {s, end:() => s.end(ev(to, keys))};
}
function rectangle(c, a, b, keys){
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const s = c.marqueeSession(ev(a, keys)); s.move(ev(b, keys)); s.end(ev(b, keys));
}
const FAR = {x:-4000, y:-4000};
const places = c => plain(c.packState().layers.map(r => [r.x, r.y]));
const uids = c => plain(c.S.layers.map(r => r.uid));

test('a rectangle picks what it touches, Shift adds, an empty click clears', () => {
  const c = view(), a = middle(c, 'l1'), b = middle(c, 'b');
  rectangle(c, FAR, a);
  assert.deepEqual(plain(c.selected()), ['l1']);
  rectangle(c, {x:b.x, y:4000}, b, {shiftKey:true});
  assert.deepEqual(plain(c.selected()), ['l1','b']);
  rectangle(c, FAR, FAR);
  assert.deepEqual(plain(c.selected()), []);
});
test('dragging one of several moves them all as one step', () => {
  const c = view(), before = places(c); c.setSelection(['l1','b']);
  drag(c, 'b', [20, 0]).end();
  const dx = 20*c.unitsPerPx();
  places(c).forEach((p, i) => assert.ok(Math.abs(p[0]-before[i][0]-dx) < 1e-9));
  assert.equal(c.UNDO.length, 1);
  c.undo();
  assert.deepEqual(places(c), before);
});
test('Option-drag moves a copy; one undo takes it away; a press without moving copies nothing', () => {
  const c = view(), before = places(c);
  drag(c, 'b', [1, 0], {altKey:true}).end();
  assert.equal(c.S.layers.length, 2);
  drag(c, 'b', [30, 0], {altKey:true}).end();
  assert.equal(c.S.layers.length, 3);
  assert.deepEqual(places(c).slice(0,2), before);
  assert.equal(c.UNDO.length, 1);
  c.undo();
  assert.deepEqual(uids(c), ['l1','b']);
});
test('copy and paste: 40 down and right, the next paste further still', () => {
  const c = view(); c.setSelection(['b']);
  c.copySelection(); c.pasteSelection(); c.pasteSelection();
  assert.deepEqual(places(c).slice(2), [[340,240], [380,280]]);
  assert.equal(c.focusLayer(), c.S.layers[3].uid);
});
test('a copy that would be out of view lands in its middle', () => {
  const c = view();
  assert.deepEqual(plain(c.pasteOffset({x:0,y:0,w:10,h:10}, {x:-100,y:-100,w:400,h:400})), {dx:40, dy:40});
  assert.deepEqual(plain(c.pasteOffset({x:5000,y:0,w:10,h:10}, {x:0,y:0,w:400,h:200})), {dx:-4805, dy:95});
});
test('Delete removes the selection and undo brings it back in place', () => {
  const c = view(); c.setSelection(['l1']);
  assert.equal(c.deleteSelection(), true);
  assert.deepEqual(uids(c), ['b']);
  assert.equal(c.S.layer, 'b');
  c.undo();
  assert.deepEqual(uids(c), ['l1','b']);
  assert.deepEqual(plain(c.selected()), ['l1']);
});
test('deleting everything leaves the backmost layer', () => {
  const c = view(); c.selectAll(); c.deleteSelection();
  assert.deepEqual(uids(c), ['l1']);
  c.setSelection(['l1']);
  assert.equal(c.deleteSelection(), false);
});
test('keys go by their place on the keyboard; text selected on the page is left to the browser', () => {
  const c = view(); c.setSelection(['b']);
  const key = code => ({code, key:'с', target:{closest:() => null}});
  c.getSelection = () => 'some hint';
  assert.equal(c.itemKey(key('KeyC')), false);
  c.getSelection = () => '';
  assert.equal(c.itemKey(key('KeyC')), true);
  assert.equal(c.itemKey(key('KeyV')), true);
  assert.equal(c.S.layers.length, 3);
  assert.equal(c.itemKey({code:'KeyV', target:{closest:s => s === 'dialog' ? {} : null}}), false);
});
test('keys typed into fields never reach the layers', () => {
  const c = view(); c.setSelection(['b']);
  const fired = [];
  c.document.addEventListener = (type, fn) => { if(type === 'keydown') fired.push(fn); };
  require('vm').runInContext(require('fs').readFileSync(__dirname + '/../js/viewport.js', 'utf8'), c);
  const press = (tagName, key, code, meta) => fired.forEach(fn =>
    fn({key, code, metaKey:!!meta, target:{tagName, closest:() => null}, preventDefault(){}}));
  press('TEXTAREA', 'Backspace', 'Backspace'); press('INPUT', 'v', 'KeyV', true);
  assert.equal(c.S.layers.length, 2);
  press('BODY', 'Backspace', 'Backspace');
  assert.equal(c.S.layers.length, 1);
});
test('a copy of a block keeps its hidden members hidden', () => {
  const c = view(); c.setSelection(['l1','b']); c.groupSelection();
  const block = c.S.blocks[0].id;
  c.setLayerVisible('l1', false);
  c.setSelection([block]); c.duplicateSelection();
  assert.deepEqual(plain(c.packState().layers.slice(2).map(r => r.visible)), [false, true]);
});
test('Copy on the row of a hidden block makes a copy that is shown', () => {
  const c = view(); c.addLayerAction(); c.SEL = [];
  c.setSelection(['l1','b']); c.groupSelection();
  const block = c.S.blocks[0].id;
  c.toggleBlockAction(block);
  c.duplicateBlockAction(block);
  const shown = plain(c.packState().layers.map(r => r.visible));
  assert.equal(shown.length, 5);
  assert.equal(shown.filter(Boolean).length, 3);
});
test('× on the row of a hidden block deletes it, and undo brings it back hidden', () => {
  const c = view(); c.addLayerAction(); c.SEL = [];
  c.setSelection(['l1','b']); c.groupSelection();
  const block = c.S.blocks[0].id;
  c.toggleBlockAction(block);
  c.deleteBlockAction(block);
  assert.equal(c.S.layers.length, 1);
  assert.equal(c.S.blocks.length, 0);
  c.undo();
  assert.equal(c.S.layers.length, 3);
  assert.equal(c.S.blocks.length, 1);
  assert.equal(c.packState().layers.filter(r => r.visible).length, 1);
});
test('Shift+Option on a layer starts a copy drag along one axis; Shift alone only adds to the selection', () => {
  const c = view(); c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const at = middle(c, 'b');
  c.setSelection(['b']);
  let hit = c.overlayHit(at);
  assert.equal(hit.start(ev(at, {shiftKey:true})), null, 'Shift alone toggles');
  c.setSelection(['b']);
  hit = c.overlayHit(at);
  const keys = {shiftKey:true, altKey:true};
  const s = hit.start(ev(at, keys));
  assert.ok(s, 'a drag session');
  const n = c.S.layers.length;
  s.move(ev({x:at.x+30, y:at.y+8}, keys)); s.end(ev({x:at.x+30, y:at.y+8}, keys));
  assert.equal(c.S.layers.length, n + 1, 'one copy');
  const copy = c.S.layers.filter(r => r.uid !== 'b' && r.uid !== 'l1')[0];
  assert.ok(copy);
  const o = c.layerPlace('b'), q = c.layerPlace(copy.uid);
  assert.ok(Math.abs(q.y - o.y) < 1e-9, 'Shift keeps it level');
  assert.ok(q.x > o.x, 'moved along the axis');
});
