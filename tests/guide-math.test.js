const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/state.js','js/util.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js',
  'js/letter-points.js','js/guide-math.js','js/guides.js']);

const near = (a, b, msg) => assert.ok(Math.abs(a-b) < 1e-6, (msg||'')+' '+a+' ≠ '+b);
const zero = {x:0, y:0};
const slant = {id:1, x:0, y:0, angle:45};
const both = {x:true, y:true};

test('angles wrap into 0..180 with two decimals', () => {
  assert.equal(c.normAngle(-30), 150);
  assert.equal(c.normAngle(180), 0);
  assert.equal(c.normAngle(32.456), 32.46);
  assert.equal(c.normAngle(179.999), 0);
});
test('positive angles rise to the right; flat and upright are exact', () => {
  assert.ok(c.dirOf(45).y < 0);
  assert.deepEqual(plain([c.dirOf(0), c.dirOf(90)]), [{x:1,y:0},{x:0,y:-1}]);
  near(c.angleTo({x:0,y:0}, {x:10,y:-10}), 45);
  near(c.angleTo({x:0,y:0}, {x:-10,y:10}), 45);
});
test('a point projects onto a slanted line', () => {
  const q = c.projectOnLine({x:10,y:0}, c.guideLines([slant], zero)[0]);
  near(q.x, 5); near(q.y, -5); near(q.d, Math.sqrt(50));
});
test('parallel and identical lines have no crossing', () => {
  const lines = c.guideLines([slant, {id:2,x:0,y:10,angle:45}, {id:3,x:0,y:0,angle:45}], zero);
  assert.equal(c.crossings(lines).length, 0);
});
test('the lines of a set cross at its point', () => {
  const lines = c.guideLines([{id:1, x:7, y:9, rays:[{id:1,angle:20,grip:1},{id:2,angle:160,grip:1}]}], zero);
  assert.deepEqual(plain(lines.map(l => [l.id, l.ray, l.plain])), [[1,1,false],[1,2,false]]);
  const [q] = c.crossings(lines); near(q.x, 7); near(q.y, 9);
});
test('a dragged point prefers a crossing of two guides', () => {
  const guides = [slant, {id:2, axis:'x', pos:20}];
  const s = c.snapToGuides({x:22,y:-17}, guides, zero, 6, both);
  near(s.x, 20); near(s.y, -20); assert.ok(s.sx && s.sy);
});
test('away from crossings it drops onto the slanted line the shortest way', () => {
  const s = c.snapToGuides({x:104,y:-100}, [slant], zero, 6, both);
  near(s.x, 102); near(s.y, -102);
});
test('a locked axis keeps its coordinate and slides to the line', () => {
  const s = c.snapToGuides({x:100,y:-104}, [slant], zero, 6, {x:false,y:true});
  assert.equal(s.x, 100); near(s.y, -100); assert.equal(s.sx, false);
});
test('nothing within reach, nothing moves', () => {
  assert.deepEqual(plain(c.snapToGuides({x:100,y:0}, [slant], zero, 6, both)), {x:100,y:0,sx:false,sy:false});
});
test('an ordinary guide closer than the slanted line wins', () => {
  const s = c.snapToGuides({x:104,y:-99}, [slant, {id:2, axis:'y', pos:-98.5}], {x:0,y:0}, 1.5, both);
  assert.equal(s.y, -98.5); assert.equal(s.x, 104);
});
test('shifts put one of several points on a line or a crossing', () => {
  const lines = c.guideLines([slant], zero), pts = [{x:104,y:-100}, {x:500,y:500}];
  const s = c.shiftToLines(pts, lines, 6, both); near(s.dx, -2); near(s.dy, -2);
  const l = c.shiftToLines(pts, lines, 6, {x:true,y:false}); near(l.dx, -4); assert.equal(l.dy, 0);
  assert.equal(c.shiftToLines(pts, lines, 1, both), null);
  const k = c.shiftToCrossing(pts, [{x:501,y:503}], 6); near(k.dx, 1); near(k.dy, 3);
});
test('letter points for a slanted line include the tip of a curve measured square to it', () => {
  const R = 50, arc = [];                       /* полуокружность над осью, узлы только на концах */
  for(let i=0;i<=12;i++){ const a = Math.PI*i/12; arc.push([R*Math.cos(a), -R*Math.sin(a)]); }
  const pts = c.letterPointsAt([{segs:[{a:0,b:12}]}], [arc], 37);
  const n = {x:-c.dirOf(37).y, y:c.dirOf(37).x};   /* нормаль к линии */
  const reach = Math.min(...pts.map(p => p.x*-n.x + p.y*-n.y).map(v => -Math.abs(v)));
  assert.ok(-reach > 49.95 && -reach < 50.05, String(-reach));
});
