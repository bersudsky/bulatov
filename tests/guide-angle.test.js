const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/util.js','js/colors.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js',
  'js/letter-points.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js'];

/* холст один к одному с экраном, буква — отрезок на высоте 42.4567 */
function app(guides){
  const c = load(FILES);
  c.render = () => {}; c.drawOverlay = () => {}; c.PREV = null;
  c.screenToCanvas = (x,y) => ({x, y}); c.canvasToScreen = (x,y) => ({x, y}); c.unitsPerPx = () => 1;
  c.overlayPoint = ev => ({x:ev.x, y:ev.y});
  c.geo = {bb:{x:0,y:0,w:100,h:100}, subs:[{segs:[{a:0,b:1}]}], warped:[[[300,242.4567],[360,242.4567]]]};
  c.S.rulerGuides = guides;
  return c;
}
const flat = () => [{id:1, axis:'y', pos:50}];
const slant = () => [{id:1, x:100, y:100, angle:45}];
const drag = (c, hit, from, to) => { const s = c.moveGuideSession(hit(c), from); s.move(to); s.end(to); };
const first = c => ({g:c.S.rulerGuides[0], ray:null});

test('an angle turns the guide around the clicked spot, and 0 makes it ordinary again', () => {
  const c = app(flat()), g = c.S.rulerGuides[0];
  assert.equal(c.commitGuideAngle(g, null, '32', {x:10,y:50}), true);
  assert.deepEqual(plain(c.S.rulerGuides), [{id:1, x:10, y:50, angle:32}]);
  c.commitGuideAngle(g, null, '180', {x:10,y:50});
  assert.deepEqual(plain(c.S.rulerGuides), [{id:1, axis:'y', pos:50}]);
  c.commitGuideAngle(g, null, '-90', {x:10,y:50});
  assert.deepEqual(plain(c.S.rulerGuides), [{id:1, axis:'x', pos:10}]);
});
test('empty or unreadable text changes nothing and leaves no undo step', () => {
  const c = app(flat()), g = c.S.rulerGuides[0];
  ['', '  ', 'abc', '0', '360'].forEach(t => assert.equal(c.commitGuideAngle(g, null, t, {x:0,y:50}), false, t));
  assert.equal(c.UNDO.length, 0);
  assert.equal(c.commitGuideAngle(g, null, '12,5', {x:0,y:50}), true);
  assert.equal(c.S.rulerGuides[0].angle, 12.5);
});
test('an applied angle is one undo step', () => {
  const c = app(flat());
  c.commitGuideAngle(c.S.rulerGuides[0], null, '32', {x:10,y:50});
  c.undo();
  assert.deepEqual(plain(c.S.rulerGuides), flat());
});
test('a press without movement selects and changes nothing', () => {
  const c = app(slant());
  drag(c, first, {x:100,y:100}, {x:102,y:101});
  assert.deepEqual(plain([c.S.rulerGuides, c.UNDO.length, c.guideSel]), [slant(), 0, 1]);
  assert.equal(c.guidePop.gid, 1);
});
test('a dragged angled guide moves without turning, one undo step, no window', () => {
  const c = app(slant()); c.S.snap = false;
  drag(c, first, {x:100,y:100}, {x:150.4,y:90});
  assert.deepEqual(plain(c.S.rulerGuides), [{id:1, x:150, y:90, angle:45}]);
  assert.deepEqual(plain([c.UNDO.length, c.guidePop]), [1, null]);
});
test('a dragged angled guide sticks so that it passes through a letter point', () => {
  const c = app([{id:1, x:200, y:340, angle:45}]);       /* через (300,240) */
  drag(c, first, {x:300,y:240}, {x:300,y:243});
  const line = c.guideLines(c.S.rulerGuides, {x:0,y:0})[0];
  assert.ok(c.projectOnLine({x:300,y:242.4567}, line).d < 1e-6);
});
test('dropping an angled guide on either ruler deletes it', () => {
  [{x:5,y:200}, {x:200,y:5}].forEach(to => {
    const c = app(slant()); drag(c, first, {x:100,y:100}, to);
    assert.deepEqual(plain([c.S.rulerGuides, c.UNDO.length]), [[], 1]);
  });
});
test('a slanted guide is hit along its whole length', () => {
  const c = app(slant());
  assert.equal(c.guideAt({x:402,y:-200}).g.id, 1);
  assert.equal(c.guideAt({x:420,y:-200}), null);
});
test('undo and rulers off close the window without applying what was typed', () => {
  const c = app(slant());
  c.openGuidePopup({gid:1, ray:null, pivot:{x:100,y:100}}, {x:100,y:100});
  c.document.getElementById('guideAngle').value = '10';
  c.pushUndo(c.guideSnapshot()); c.undo();
  assert.equal(c.guidePop, null); assert.equal(c.S.rulerGuides[0].angle, 45);
  c.openGuidePopup({gid:1, ray:null, pivot:{x:100,y:100}}, {x:100,y:100});
  c.S.rulers = false; c.syncGuidePopup();
  assert.equal(c.guidePop, null);
});
test('a press elsewhere applies what was typed and closes the window', () => {
  const c = app(slant());
  c.guideSel = 1;
  c.openGuidePopup({gid:1, ray:null, pivot:{x:100,y:100}}, {x:100,y:100});
  c.document.getElementById('guideAngle').value = '10';
  c.deselectGuide();
  assert.deepEqual(plain([c.S.rulerGuides[0].angle, c.UNDO.length, c.guidePop, c.guideSel]), [10, 1, null, null]);
});
