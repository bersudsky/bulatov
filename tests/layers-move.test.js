const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
function view(over){ return two(setup(['js/layers-view.js']), over); }
function middle(c, uid){
  const poly = c.layerShape(uid).boxes[0];
  const m = poly.reduce((s,p) => ({x:s.x+p.x/poly.length, y:s.y+p.y/poly.length}), {x:0,y:0});
  return c.canvasToScreen(m.x, m.y);
}
test('snapping takes the nearest target within reach, per axis', () => {
  const c = view();
  const d = c.layerSnap([{x:10,y:10},{x:103,y:50}], {x:[100,12], y:[58]}, 5, {x:true,y:true});
  assert.deepEqual(plain(d), {dx:2, dy:0});
  assert.equal(c.layerSnap([{x:10,y:10}], {x:[12],y:[11]}, 5, {x:false,y:true}).dx, 0);
});
test('the front layer wins where two overlap, hidden layers are never hit', () => {
  const c = view({x:0, y:0, lines:[{text:'A', scale:100, vscale:100, gap:100, space:120, font:null}]});
  const p = middle(c, 'l1');
  assert.equal(c.layerAt(p), 'b');
  c.layerRecord('b').visible = false;
  assert.equal(c.layerAt(p), 'l1');
  assert.equal(c.layerAt({x:-500, y:-500}), null);
});
function drag(c, from, by, keys){
  const ev = p => Object.assign({clientX:p.x, clientY:p.y}, keys);
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const s = c.moveSession(c.layerAt(from), ev(from));
  const to = {x:from.x+by[0], y:from.y+by[1]};
  s.move(ev(to)); return {s, end:() => s.end(ev(to))};
}
test('dragging another layer selects and moves it, as one undo step', () => {
  const c = view(); c.S.snap = false;
  drag(c, middle(c, 'b'), [20, 10]).end();
  assert.equal(c.S.layer, 'b');
  assert.ok(Math.abs(c.S.x - 300 - 20*c.unitsPerPx()) < 1e-9);
  assert.ok(Math.abs(c.S.y - 200 - 10*c.unitsPerPx()) < 1e-9);
  assert.equal(c.UNDO.length, 1);
});
test('Shift keeps one axis and Escape puts the layer back', () => {
  const c = view(); c.S.snap = false;
  const d = drag(c, middle(c, 'b'), [20, 10], {shiftKey:true});
  assert.equal(c.S.y, 200);
  d.s.cancel();
  assert.deepEqual(plain([c.S.x, c.S.y, c.UNDO.length]), [300, 200, 0]);
});
test('a press that does not move is a click, not a step', () => {
  const c = view();
  drag(c, middle(c, 'l1'), [1, 1]).end();
  assert.equal(c.UNDO.length, 0);
  assert.equal(c.selectedField, c.S.lines[0]);
});
test('arrow keys move by 1 or 10 and record one step per press', () => {
  const c = view(); const x = c.S.x;
  assert.equal(c.nudgeLayer('ArrowRight', false, false), true);
  c.nudgeLayer('ArrowRight', true, true);
  assert.deepEqual(plain([c.S.x - x, c.UNDO.length]), [11, 1]);
  assert.equal(c.nudgeLayer('a', false, false), false);
});
