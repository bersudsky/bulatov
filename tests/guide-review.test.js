const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/util.js','js/colors.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js',
  'js/letter-points.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js'];

function app(guides){
  const c = load(FILES);
  c.render = () => {}; c.drawOverlay = () => {}; c.PREV = null;
  c.screenToCanvas = (x,y) => ({x, y}); c.canvasToScreen = (x,y) => ({x, y}); c.unitsPerPx = () => 1;
  c.geo = {bb:{x:0,y:0,w:100,h:100}, subs:[], warped:[]};
  c.S.rulerGuides = guides;
  c.ensureLayers(); c.SEL = [c.S.layer];
  return c;
}
const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-6, a+' ≠ '+b);

test('a locked point slides along its direction to a slanted guide, wherever the cursor is', () => {
  const c = app([{id:1, x:0, y:0, angle:45}]);
  /* заперта x = 100: на линии y = -100; курсор ушёл вбок */
  const q = c.guidedPoint({x:140, y:-103}, [1, -1.03], [1, -1.03], 'VERTICAL');
  near(q[0], 1); near(q[1], -1);
  assert.deepEqual(plain(c.guidedPoint({x:100, y:-140}, [1, -1.4], [1, -1.4], 'VERTICAL')), [1, -1.4]);
  /* целые градусы сдвинули запертую координату — прилипание к направляющей возвращает её */
  const k = c.guidedPoint({x:100, y:-103}, [1.002, -1.03], [1, -1.03], 'VERTICAL');
  near(k[0], 1); near(k[1], -1);
});
test('without a lock the guides are measured from the cursor', () => {
  const c = app([{id:1, axis:'y', pos:50}]);
  assert.deepEqual(plain(c.guidedPoint({x:10, y:52}, [0.3, 0.9], [0.1, 0.52], '')), [0.3, 0.5]);
});
test('zoomed in on a meeting point, each marker stays out along its own side', () => {
  const rays = [{id:1, angle:20, grip:2000}, {id:2, angle:160, grip:2000}];
  const c = app([{id:1, x:500, y:300, rays}]);
  const a = c.markerPoint(c.S.rulerGuides[0], rays[0]), b = c.markerPoint(c.S.rulerGuides[0], rays[1]);
  assert.ok(a.x > 800 && a.y < 300, JSON.stringify(a));
  assert.ok(b.x < 200 && b.y < 300, JSON.stringify(b));
});
test('with the point at the edge, a marker aimed outwards moves to the other side', () => {
  const rays = [{id:1, angle:0, grip:120}, {id:2, angle:90, grip:120}];
  const c = app([{id:1, x:985, y:300, rays}]);
  assert.ok(c.markerPoint(c.S.rulerGuides[0], rays[0]).x < 900);
});
test('after undoing Add line, Delete does nothing and leaves no step', () => {
  const c = app([{id:1, x:500, y:300, rays:[{id:1,angle:20,grip:9},{id:2,angle:160,grip:9}]}]);
  c.pushUndo(c.guideSnapshot()); c.addRay(c.S.rulerGuides[0], 1); c.guideSel = 1; c.guideRay = 3;
  c.undo();
  assert.equal(c.deleteSelectedGuide(), false);
  assert.deepEqual(plain([c.UNDO.length, c.S.rulerGuides[0].rays.length, c.guideSel]), [0, 2, null]);
});
test('a held arrow key is one undo step', () => {
  const c = app([{id:1, x:0, y:0, angle:45}]), g = c.S.rulerGuides[0];
  c.commitGuideAngle(g, null, '46', {x:0,y:0}, false);
  c.commitGuideAngle(g, null, '47', {x:0,y:0}, true);
  assert.deepEqual(plain([c.UNDO.length, g.angle]), [1, 47]);
});
test('stepping a set line across 180 keeps its marker on the same side', () => {
  const c = app([{id:1, x:0, y:0, rays:[{id:1,angle:179,grip:50},{id:2,angle:90,grip:50}]}]), g = c.S.rulerGuides[0];
  c.commitGuideAngle(g, 1, '0', null);
  assert.equal(g.rays[0].grip, -50);
});
