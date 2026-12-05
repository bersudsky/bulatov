/* The mechanics under everything else: curve fitting, the envelope maps, snapping, a bent block's
   way back, pulling a guide. */
const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {setup, two} = require('./layers-setup');

const math = () => load(['js/state.js','js/util.js','js/geometry.js','js/curves.js']);
const near = (a, b, tol) => assert.ok(Math.abs(a-b) <= tol, a+' is not near '+b);

test('a curved outline comes back as a few curves that stay on it', () => {
  const c = math(), N = 48;
  const pts = Array.from({length:N+1}, (_, i) => { const a = i/N*Math.PI; return [100*Math.cos(a), 100*Math.sin(a)]; });
  const d = c.curveFrom([{segs:[{a:0, b:N, line:false}]}], [pts], 0.1);
  const curves = [...d.matchAll(/C([^CLZM]+)/g)].map(m => m[1].trim().split(/\s+/).map(Number));
  assert.ok(curves.length >= 2 && curves.length <= 8, 'curves: '+curves.length);
  let from = pts[0];
  curves.forEach(n => {
    const to = [n[4], n[5]];
    for(let t = 0; t <= 1; t += 0.1){ const q = c.bez(from, [n[0],n[1]], [n[2],n[3]], to, t); near(Math.hypot(q[0], q[1]), 100, 0.2); }
    from = to;
  });
  near(from[0], -100, 0.01); near(from[1], 0, 0.01);
});
test('a straight segment stays a line', () => {
  const c = math(), pts = [[0,0],[5,0],[10,0]];
  assert.equal(c.curveFrom([{segs:[{a:0, b:2, line:true}]}], [pts], 0.1), 'M0.00 0.00L10.00 0.00Z');
});
test('the perspective map puts the unit square on its four corners', () => {
  const c = math(), h = {c00:[0.1,0], c10:[0.9,0.2], c11:[1.1,1], c01:[-0.1,0.8]};
  const M = c.computeH(h);
  [['c00',0,0],['c10',1,0],['c11',1,1],['c01',0,1]].forEach(([k,u,v]) => {
    const q = c.applyH(M, u, v); near(q[0], h[k][0], 1e-9); near(q[1], h[k][1], 1e-9);
  });
});
test('a crossed or dented quadrilateral gets no perspective', () => {
  const c = math();
  const crossed = {c00:[0,0], c10:[1,1], c11:[1,0], c01:[0,1]};
  const dented = {c00:[0,0], c10:[1,0], c11:[0.2,0.2], c01:[0,1]};
  assert.equal(c.isConvex(c.defaultHandles()), true);
  assert.equal(c.isConvex(crossed), false);
  assert.equal(c.isConvex(dented), false);
  assert.equal(c.envelopeMatrix(dented, 'persp'), null);
});

test('a snapped corner makes whole-degree angles with both its edges', () => {
  const c = two(setup()); c.SEL = ['l1']; c.S.layer = 'l1';
  const q = c.snapCorner('c10', 1.13, -0.37);
  c.S.h.c10 = q;
  const a = c.cornerAngles('c10');
  near(a.h, Math.round(a.h), 1e-6); near(a.v, Math.round(a.v), 1e-6);
});
test('a point of a bent block is found again from where it is seen', () => {
  const c = two(setup()); c.SEL = []; c.setSelection(['l1','b']); c.groupSelection();
  const b = c.blockById(c.selected()[0]); b.h.c10 = [1.2,-0.3]; b.h.c01 = [-0.1,1.1]; b.skew = {x:8, y:0};
  c.selectLayer('b'); c.fitView(); c.recompute(); c.settleBends(c.visibleShapes());
  const flat = {x:c.geo.bb.x + c.geo.bb.w*0.3, y:c.geo.bb.y + c.geo.bb.h*0.6};
  const seen = c.shownPoint(flat), back = c.flatCanvas(c.canvasToScreen(seen.x, seen.y));
  assert.ok(Math.hypot(seen.x-flat.x, seen.y-flat.y) > 1);
  near(back.x, flat.x, 0.05); near(back.y, flat.y, 0.05);
});
test('a guide pulled onto the canvas stays, and undo takes it away', () => {
  const c = two(setup()); c.SEL = ['l1']; c.fitView(); c.S.rulers = true; c.S.snap = false;
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const s = c.startGuide('y', {clientX:300, clientY:2});
  s.move({clientX:300, clientY:240});
  s.end({clientX:300, clientY:240});
  assert.equal(c.S.rulerGuides.length, 1);
  near(c.S.rulerGuides[0].pos, c.screenToCanvas(300, 240).y, 1);
  c.undo();
  assert.deepEqual(plain(c.S.rulerGuides), []);
});
test('the bounds of a very long outline do not overflow the stack', () => {
  const c = load(['js/util.js']), pts = Array.from({length:400000}, (_, i) => [i % 1000, i % 777]);
  assert.deepEqual(plain(c.pointsRect(pts)), {x:0, y:0, w:999, h:776});
});
