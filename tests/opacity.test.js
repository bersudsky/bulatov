/* Opacity of a layer's text colour: default, saving, old saves, export, undo of picker gestures. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const view = () => two(setup());
const opacities = svg => [...svg.matchAll(/<path [^>]*>/g)].map(m => (/fill-opacity="([^"]+)"/.exec(m[0]) || [0, null])[1]);

test('a new document and a new layer are fully opaque', () => {
  const c = view();
  assert.equal(c.S.inkOpacity, 1);
  assert.equal(c.layerOpacity(c.S.layer), 1);
  assert.equal(c.layerOpacity('b'), 1);              /* a record made before opacity */
  assert.ok(c.LAYER_KEYS.includes('inkOpacity'));
});
test('a save without opacity opens unchanged and fully opaque; migration is idempotent', () => {
  const c = view();
  const saved = plain(c.packState());
  saved.layers.forEach(r => delete r.inkOpacity);
  const once = c.migrateStateShape(JSON.parse(JSON.stringify(saved)));
  once.layers.forEach(r => assert.equal(r.inkOpacity, 1));
  assert.deepEqual(plain(c.migrateStateShape(JSON.parse(JSON.stringify(once)))), plain(once));
  /* ink keeps its string format: a rollback reads it as before */
  once.layers.forEach((r, i) => assert.equal(r.ink, saved.layers[i].ink));
  c.applySaved(saved);
  assert.equal(c.S.inkOpacity, 1);
  c.S.layers.forEach(r => assert.equal(c.layerOpacity(r.uid), 1));
});
test('opacity is saved with the layers and read back', () => {
  const c = view();
  c.withLayer('b', () => { c.S.inkOpacity = 0.4; });
  c.S.inkOpacity = 0.75;
  const saved = plain(c.packState());
  assert.equal('inkOpacity' in saved, false, 'per layer, not on the document');
  assert.deepEqual(saved.layers.map(r => r.inkOpacity), [0.75, 0.4]);
  const d = view();
  d.applySaved(saved);
  assert.equal(d.layerOpacity('l1'), 0.75);
  assert.equal(d.layerOpacity('b'), 0.4);
});
test('a state keeps opacity, and applying it brings it back', () => {
  const c = view();
  c.S.inkOpacity = 0.3;
  c.PRESETS = [{name:'s', state:c.presetSnapshot()}];
  c.S.inkOpacity = 1;
  c.applyPreset(0);
  assert.equal(c.layerOpacity(c.S.layer), 0.3);
});
test('the exported SVG carries fill-opacity only below 100%', () => {
  const c = view(); c.SEL = [];
  assert.deepEqual(opacities(c.svgString()), [null, null]);
  c.withLayer('b', () => { c.S.inkOpacity = 0.5; });
  assert.deepEqual(opacities(c.svgString()), [null, '0.5']);
});
test('Fill opacity of several layers is one step, and Mixed until they agree', () => {
  const c = view(); c.setSelection(['l1', 'b']);
  c.withLayer('b', () => { c.S.inkOpacity = 0.5; });
  assert.equal(c.inkShown().alphaMixed, true);
  const steps = c.UNDO.length;
  [0.9, 0.7, 0.4].forEach(a => c.setInkOpacity(a, true));     /* a drag of the opacity track */
  c.setInkOpacity(0.4);
  assert.equal(c.UNDO.length, steps + 1);
  assert.deepEqual([c.layerOpacity('l1'), c.layerOpacity('b')], [0.4, 0.4]);
  assert.equal(c.inkShown().alphaMixed, false);
  c.undo();
  assert.deepEqual([c.layerOpacity('l1'), c.layerOpacity('b')], [1, 0.5]);
  c.redo();
  assert.deepEqual([c.layerOpacity('l1'), c.layerOpacity('b')], [0.4, 0.4]);
});
test('a colour drag is one step on every selected layer; the background is its own', () => {
  const c = view(); c.setSelection(['l1', 'b']);
  assert.equal(c.inkShown().mixed, true);
  const steps = c.UNDO.length, bg = c.S.bg;
  ['#101010', '#202020', '#303030'].forEach(h => c.setColor('ink', h, true));
  c.setColor('ink', '#303030');
  assert.equal(c.UNDO.length, steps + 1);
  assert.equal(c.inkShown().hex, '#303030');
  c.setColor('bg', '#ffffff', true); c.setColor('bg', '#fefefe');
  assert.equal(c.UNDO.length, steps + 2);
  c.undo();
  assert.equal(c.S.bg, bg);
  c.undo();
  assert.equal(c.inkShown().mixed, true);
});
test('the canvas draws a layer below 100% with fill-opacity', () => {
  const c = view(); c.SEL = [];
  c.withLayer('b', () => { c.S.inkOpacity = 0.25; });
  const made = [], real = c.svgEl;
  c.svgEl = (tag, attrs, parent) => { if(attrs && attrs['data-layer']) made.push(attrs); return real(tag, attrs, parent); };
  c.drawPane(c.visibleShapes(), c.chrome());
  const by = uid => made.filter(a => a['data-layer'] === uid)[0];
  assert.equal(by('b')['fill-opacity'], 0.25);
  assert.equal('fill-opacity' in by('l1'), false);
});
test('Reset all makes every layer opaque again', () => {
  const c = view();
  c.S.inkOpacity = 0.2;
  c.resetLayers(c.DEF);
  assert.equal(c.S.inkOpacity, 1);
});
