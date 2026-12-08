const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/util.js','js/colors.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js',
  'js/letter-points.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js'];

function app(guides){
  const c = load(FILES);
  c.render = () => {}; c.drawOverlay = () => {}; c.PREV = null; c.finishTyping = () => {};
  c.screenToCanvas = (x,y) => ({x, y}); c.canvasToScreen = (x,y) => ({x, y}); c.unitsPerPx = () => 1;
  c.overlayPoint = ev => ({x:ev.x, y:ev.y}); c.viewCenter = () => ({x:500.4, y:299.6});
  c.geo = {bb:{x:0,y:0,w:100,h:100}, subs:[{segs:[{a:0,b:1}]}], warped:[[[700,200],[760,200]]]};
  c.S.rulerGuides = guides || [];
  return c;
}
const set = () => [{id:1, x:500, y:300, rays:[{id:1, angle:20, grip:120}, {id:2, angle:160, grip:120}]}];
const run = (s, to) => { s.move(to); s.end(to); };
const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-6, a+' ≠ '+b);

test('Converge adds two lines meeting at the middle of the view, one undo step, rulers on', () => {
  const c = app(); c.S.rulers = false;
  c.addGuideSet();
  assert.deepEqual(plain(c.S.rulerGuides), set());
  assert.deepEqual(plain([c.S.rulers, c.UNDO.length, c.guideSel, c.guideRay]), [true, 1, 1, null]);
  c.undo();
  assert.equal(c.S.rulerGuides.length, 0);
});
test('a new line goes halfway to the next one; from the point it splits the widest gap', () => {
  const add = (ray, rays) => { const c = app(set()), g = c.S.rulerGuides[0]; if(rays) g.rays = rays;
                               const r = c.addRay(g, ray); return plain([r.id, r.angle, r.grip]); };
  assert.deepEqual(add(1), [3, 90, 120]);
  assert.deepEqual(add(2), [3, 0, -120]);            /* через 180 маркер остаётся с той же стороны */
  assert.deepEqual(add(null, [{id:1,angle:20,grip:50}, {id:2,angle:40,grip:70}]), [3, 120, 70]);
});
test('a set left with one line becomes an angled guide through the same point', () => {
  const c = app(set());
  c.removeRay(c.S.rulerGuides[0], 2);
  assert.deepEqual(plain(c.S.rulerGuides), [{id:1, x:500, y:300, angle:20}]);
});
test('a marker turns its line by whole degrees and stays where it was dragged', () => {
  const c = app(set()), g = c.S.rulerGuides[0];
  run(c.turnSession(g, 1, {x:612,y:259}, true), {x:600,y:221.5});
  assert.equal(g.rays[0].angle, 38);
  near(g.rays[0].grip, 100*Math.cos(38*Math.PI/180) + 78.5*Math.sin(38*Math.PI/180));
  assert.equal(g.rays[1].angle, 160); assert.equal(c.UNDO.length, 1);
});
test('dragged below the point, the marker follows the cursor', () => {
  const c = app(set()), g = c.S.rulerGuides[0]; c.S.snap = false;
  run(c.turnSession(g, 1, {x:612,y:259}, true), {x:500,y:400});
  assert.deepEqual(plain([g.rays[0].angle, g.rays[0].grip]), [90, -100]);
});
test('turning sticks exactly to a letter point under the cursor', () => {
  const c = app(set()), g = c.S.rulerGuides[0];
  run(c.turnSession(g, 1, {x:612,y:259}, true), {x:703,y:202});
  const line = c.guideLines(c.S.rulerGuides, {x:0,y:0})[0];
  assert.ok(c.projectOnLine({x:700,y:200}, line).d < 1e-6);
});
test('dragging the line itself turns it and keeps the marker distance', () => {
  const c = app(set()), g = c.S.rulerGuides[0];
  run(c.turnSession(g, 1, {x:800,y:191}, false), {x:800,y:320});
  assert.equal(g.rays[0].angle, 176);
  assert.equal(g.rays[0].grip, -120);                /* линия прошла через 180: сторона маркера та же */
});
test('a click on a line opens the window and changes nothing', () => {
  const c = app(set()), g = c.S.rulerGuides[0];
  run(c.turnSession(g, 2, {x:388,y:259}, true), {x:389,y:259});
  assert.deepEqual(plain([c.S.rulerGuides, c.UNDO.length, c.guidePop.ray]), [set(), 0, 2]);
});
test('the meeting point moves the whole set and sticks: letter point, crossing, line', () => {
  const others = [{id:2, axis:'x', pos:100}, {id:3, axis:'y', pos:400}];
  const move = to => { const c = app(set().concat(others)); run(c.pointSession(c.S.rulerGuides[0], {x:500,y:300}), to);
                       return plain([c.S.rulerGuides[0].x, c.S.rulerGuides[0].y]); };
  assert.deepEqual(move({x:702,y:197}), [700,200]);
  assert.deepEqual(move({x:103,y:397}), [100,400]);
  assert.deepEqual(move({x:103,y:250.4}), [100,250]);
  assert.deepEqual(move({x:250.4,y:120.2}), [250,120]);
});
test('a far meeting point still has a marker on screen and a line to grab', () => {
  const c = app([{id:1, x:-100000, y:500, rays:[{id:1, angle:0, grip:120}, {id:2, angle:0.2, grip:120}]}]);
  const g = c.S.rulerGuides[0], m = c.markerPoint(g, g.rays[0]);
  assert.ok(m.x > 20 && m.x < 1000 && m.y === 500);
  assert.equal(c.guideAt({x:300,y:501}).ray, 1);
  assert.equal(c.markerPoint(g, {id:9, angle:90, grip:1}), null);
});
test('Delete removes the selected line, or the set when the point is selected', () => {
  const c = app(set()); c.addRay(c.S.rulerGuides[0], 1);
  c.guideSel = 1; c.guideRay = 3; c.deleteSelectedGuide();
  assert.equal(c.S.rulerGuides[0].rays.length, 2);
  c.guideSel = 1; c.guideRay = null; c.deleteSelectedGuide();
  assert.equal(c.S.rulerGuides.length, 0);
});
test('dropping the meeting point on a ruler keeps the set', () => {
  const c = app(set()); c.S.snap = false;
  run(c.pointSession(c.S.rulerGuides[0], {x:500,y:300}), {x:5,y:5});
  assert.equal(c.S.rulerGuides.length, 1);
});
