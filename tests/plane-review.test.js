const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const make = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; return c; };
const line = (id, pos) => ({id, axis:'y', pos});

test('the bent pane follows a change of text color', () => {
  const c = make(); c.setPlane(true);
  c.bentShapes(c.visibleShapes(), false);
  c.S.ink = '#00ff00'; c.recompute();
  const own = c.bentShapes(c.visibleShapes(), false).find(s => s.uid === 'l1');
  assert.equal(own.ink, '#00ff00');
});
test('cancelling a guide drag after the other pane became current keeps each list', () => {
  const c = make(); c.setPlane(true); c.S.rulerGuides = [line(7,7)]; c.S.plane.guides = [line(1,20)];
  const session = c.withPane('bent', () => c.guideGesture(c.guideSnapshot(), {x:0,y:0}, 0, () => {}));
  c.usePane('main'); session.cancel();
  assert.deepEqual(plain([c.S.plane.guides, c.S.rulerGuides]), [[line(1,20)], [line(7,7)]]);
});
test('undoing a layer shape while the plane is on turns the plane off to show it', () => {
  const c = make();
  c.pushUndo(); c.S.h.c10 = [1,-0.5]; c.recompute();
  c.setPlane(true); c.undo();
  assert.deepEqual(plain([c.planeOn(), c.S.h.c10]), [false,[1,0]]);
});
test('undoing a step that left the layer shape alone keeps the plane on', () => {
  const c = make(); c.S.h.c10 = [1,-0.5]; c.recompute();
  c.setPlane(true); c.pushUndo();
  c.S.lines[0].text = 'AAAA'; c.S.lines[0].kern = {0:5}; c.recompute();
  c.undo();
  assert.equal(c.planeOn(), true);
});
