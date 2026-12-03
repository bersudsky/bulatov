const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const on = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; c.setPlane(true); return c; };
const line = (id, pos) => ({id, axis:'y', pos});
test('each pane has its own guides', () => {
  const c = on(); c.S.rulerGuides = [line(1,10)]; c.S.plane.guides = [line(1,20)];
  assert.equal(c.withPane('main', () => c.paneGuides()[0].pos), 20);
  assert.equal(c.withPane('bent', () => c.paneGuides()[0].pos), 10);
});
test('undoing a guide step restores the pane it was made in', () => {
  const c = on(); c.withPane('main', () => { c.pushUndo(c.guideSnapshot()); c.setPaneGuides([line(1,5)]); });
  c.usePane('bent'); c.S.rulerGuides = [line(7,7)]; c.undo();
  assert.deepEqual(plain([c.S.plane.guides, c.S.rulerGuides.length]), [[],1]);
});
test('drawing the other pane keeps the selection, Delete removes in the selected one', () => {
  const c = on(); c.S.rulers = true; c.S.plane.guides = [line(1,20)]; c.S.rulerGuides = [];
  c.withPane('main', () => c.selectGuide(1, null));
  c.withPane('bent', () => c.drawOverlay()); c.usePane('bent');
  assert.equal(c.deleteSelectedGuide(), true);
  assert.equal(c.S.plane.guides.length, 0);
});
test('a plane point sticks to a guide of the bent pane', () => {
  const c = on(); c.S.rulers = true; c.S.rulerGuides = [line(1,-100)];
  const out = c.withPane('bent', () => c.guidedPoint({x:375,y:-100.5}, [1,0], [1,0], ''));
  assert.ok(Math.abs(out[1] - (-30/270)) < 1e-9);
});
test('a layer in the flat pane snaps by its straight corners', () => {
  const c = on(); c.S.h.c10 = [1,-0.5]; c.recompute();
  const pts = c.withPane('main', () => c.layerSnapPoints());
  assert.deepEqual(plain(pts.slice(0,4)), [{x:-25,y:-70},{x:25,y:-70},{x:25,y:0},{x:-25,y:0}]);
});
test('guides in the bent pane see the letters of every layer, bent', () => {
  const c = on();
  [['c00',0],['t1',1/3],['t2',2/3],['c10',1]].forEach(k => { c.S.plane.h[k[0]] = [k[1],-0.5]; });
  const o = c.withPane('bent', c.stickOutlines);
  assert.equal(o.subs.length, 7);
  assert.ok(Math.min(...o.warped.flat().map(p => p[1])) < -100);
});
