const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/block-panel.js','js/inspector-model.js','js/inspector.js','js/multi-edit.js'];

const watched = () => {
  const c = two(setup(EXTRA)); let fits = 0;
  c.FITTED = true; c.refit = () => { fits++; c.recompute(); };
  c.fits = () => fits; return c;
};
test('panel edits leave the view alone', () => {
  const c = watched();
  c.editSelected('vscale', 110); c.setDistortionMode('mesh'); c.resetDistortion();
  c.addLayerAction(); c.duplicateLayerAction('b'); c.deleteLayerAction('b'); c.undo();
  assert.equal(c.fits(), 0);
});
test('before anything was ever fitted, the first draw fits', () => {
  const c = watched(); c.FITTED = false; c.settle();
  assert.equal(c.fits(), 1);
});
test('resizing keeps centre and zoom', () => {
  const c = setup();
  const v = c.resizedView({x:0, y:0, w:2000, h:1200}, 1000, 600, 500, 600);
  assert.deepEqual(plain(v), {x:500, y:0, w:1000, h:1200});
});
