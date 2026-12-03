const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const view = extra => two(setup(['js/layers-view.js'].concat(extra || [])));

test('every visible layer has a shape, back to front; hidden ones do not', () => {
  const c = view();
  assert.deepEqual(plain(c.visibleShapes().map(s => s.uid)), ['l1','b']);
  c.layerRecord('b').visible = false;
  assert.deepEqual(plain(c.visibleShapes().map(s => s.uid)), ['l1']);
});
test('computing another layer leaves the selected one untouched', () => {
  const c = view();
  const before = JSON.stringify([c.S.layer, c.S.lines, c.S.h, c.geo.d, c.PREV, c.LAYOUT_X]);
  c.visibleShapes();
  assert.equal(JSON.stringify([c.S.layer, c.S.lines, c.S.h, c.geo.d, c.PREV, c.LAYOUT_X]), before);
});
test('an unselected layer is recomputed only when it changes', () => {
  const c = view(); const a = c.layerShape('b');
  assert.equal(c.layerShape('b'), a);
  c.layerRecord('b').x = 900;
  assert.notEqual(c.layerShape('b').d, a.d);
});
test('erasing the selected layer keeps the others', () => {
  const c = view();
  c.S.lines.forEach(L => L.text = ''); c.recompute();
  assert.deepEqual(plain(c.visibleShapes().map(s => s.uid)), ['b']);
});
test('a new default font redraws unselected layers and keeps their edge angles', () => {
  const c = view();
  c.layerRecord('b').h.c10 = [1,-0.5];
  const a = c.layerShape('b'), angle = () => c.withLayer('b', () => (c.recompute(), c.cornerAngle()));
  const before = angle();
  c.useWideFont(); c.recompute();
  assert.notEqual(c.layerShape('b').d, a.d);
  assert.ok(Math.abs(angle() - before) < 1e-9);
});
test('export holds each layer in its own color, back to front, with joint bounds', () => {
  const c = view(['js/export.js']);
  const svg = c.svgString();
  assert.deepEqual([...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1]), ['#f4f3ef','#ff0000']);
  const u = c.unionRect(c.visibleShapes().map(s => s.frame));
  assert.ok(svg.includes('viewBox="'+[u.x,u.y,u.w,u.h].map(v => v.toFixed(2)).join(' ')+'"'));
});
test('the export file is named after the backmost visible layer', () => {
  const c = view(['js/export.js']);
  c.openLayer('b'); c.recompute();
  assert.equal(c.baseName(), 'A');
  c.layerRecord('l1').visible = false;
  assert.equal(c.baseName(), 'BBBBBB');
});
