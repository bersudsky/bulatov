const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const make = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; return c; };
const closed = () => { const c = make(); c.togglePlane(); c.S.plane.h.c10 = [1,-0.5]; c.recompute(); c.togglePlane(); return c; };

test('closing the editor keeps the bend on the single canvas', () => {
  const c = closed();
  assert.deepEqual(plain([c.planeOn(), c.planeOpen(), c.paneRole(), c.paneIds()]), [true,false,'bent',['main']]);
  assert.deepEqual(plain(c.envelope().h.c10), [1,-0.5]);
  const svg = c.svgString();
  c.togglePlane();
  assert.deepEqual(plain([c.planeOpen(), c.paneRole()]), [true,'flat']);
  assert.equal(c.svgString(), svg);
});
test('with the editor closed the canvas has no text tools, and guides are those of the bent view', () => {
  const c = closed(); c.S.rulerGuides = [{id:1,axis:'y',pos:10}];
  const hit = c.overlayHit(c.canvasToScreen(0,-35));
  assert.equal(hit && hit.key, null);
  assert.equal(c.paneGuides()[0].pos, 10);
});
test('releasing the plane returns every layer its own shape and keeps the plane points', () => {
  const c = closed(); c.releasePlane();
  assert.deepEqual(plain([c.planeOn(), c.paneRole(), c.envelope().h.c10, c.S.plane.h.c10]), [false,'normal',[1,0],[1,-0.5]]);
  c.togglePlane();
  assert.deepEqual(plain([c.planeOpen(), c.S.plane.h.c10]), [true,[1,-0.5]]);
});
test('settings saved with the plane on and no word about the editor open it', () => {
  const c = make(); c.S.plane = {on:true, h:c.defaultHandles(), mode:'mesh', frame:null, guides:[], split:0.5};
  assert.equal(c.planeOpen(), true);
});
test('a state does not hold the editor, and applying one leaves it as it was', () => {
  const c = closed(), st = c.presetSnapshot();
  assert.equal('open' in st.plane, false);
  c.PRESETS = [{name:'s', state:st}]; c.applyPreset(0);
  assert.deepEqual(plain([c.planeOn(), c.planeOpen()]), [true,false]);
});
test('undoing a flat guide step with the editor closed opens it', () => {
  const c = make(); c.togglePlane();
  c.pushUndo(c.guideSnapshot()); c.setPaneGuides([{id:1,axis:'y',pos:5}]);
  c.togglePlane(); c.undo();
  assert.deepEqual(plain([c.planeOpen(), c.S.plane.guides]), [true,[]]);
});
test('Reset all keeps the editor closed', () => {
  const c = closed(); c.resetAllSettings();
  assert.deepEqual(plain([c.planeOn(), c.planeOpen(), c.S.plane.h.c10]), [true,false,[1,0]]);
});
