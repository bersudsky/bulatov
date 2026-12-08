/* Work that must not be repeated: curve fits, cached shapes, whole SVG builds, font hashing. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const wait = ms => new Promise(r => setTimeout(r, ms));

function counted(){
  const c = two(setup()); c.SEL = [];
  let fits = 0; const fit = c.curveFrom;
  c.curveFrom = function(){ fits++; return fit.apply(this, arguments); };
  c.fits = () => { const n = fits; fits = 0; return n; };
  return c;
}
const numbers = d => (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);

test('moving a free layer that is not the working one shifts its shape instead of rebuilding it', () => {
  const c = counted(), r = c.layerRecord('b');
  r.h = Object.assign(c.defaultHandles(), {c10:[1,-0.4]}); r.skew = {x:12, y:-5};
  c.layerShape('b'); c.fits();
  r.x += 137.25; r.y -= 61.5;
  const moved = c.layerShape('b');
  assert.equal(c.fits(), 0);
  c.LAYER_CACHE = {};
  const built = c.layerShape('b');
  numbers(moved.d).forEach((v, i) => assert.ok(Math.abs(v - numbers(built.d)[i]) <= 0.011));
});
test('building a layer fits its curves once, and not at all while something is dragged', () => {
  const c = counted();
  c.layerShape('b');
  assert.equal(c.fits(), 1);
  c.layerRecord('b').ink = '#00ff00'; c.drag.key = 'c10';
  const rough = c.layerShape('b').d;
  assert.equal(c.fits(), 0);
  c.drag.key = null;
  assert.notEqual(c.layerShape('b').d, rough);
  assert.equal(c.fits(), 1);
});
test('deleted layers and blocks leave the caches', () => {
  const c = two(setup()); c.setSelection(['l1','b']); c.groupSelection();
  for(let i = 0; i < 5; i++){ c.duplicateSelection(); c.visibleShapes(); c.undo(); }
  c.visibleShapes();
  const layers = c.S.layers.map(r => r.uid), blocks = c.S.blocks.map(b => b.id);
  [c.LAYER_CACHE, c.BLOCK_CACHE, c.BEND_CACHE].forEach(cache =>
    assert.deepEqual(Object.keys(cache).filter(k => !layers.includes(k)), []));
  assert.deepEqual(Object.keys(c.BEND_BOX).filter(k => !blocks.includes(k)), []);
});
test('with Plane open, looking at the flat pane again fits nothing', () => {
  const c = counted(); c.setSelection(['l1']); c.S.h.c10 = [1,-0.4]; c.recompute(); c.openEditor();
  c.paneShape('l1'); c.fits();
  c.paneShape('l1'); c.paneShape('l1');
  assert.equal(c.fits(), 0);
});
test('typing draws the outline rough and fits the curves once the typing pauses', async () => {
  const c = counted(); c.setSelection(['l1']); c.recompute();
  c.typeProxy.setSelectionRange = function(a, b){ this.selectionStart = a; this.selectionEnd = b; };
  c.startTyping(c.S.lines[0]); c.fits();
  c.typeProxy.value = 'AB'; c.typingInput(); c.typeProxy.value = 'ABC'; c.typingInput();
  assert.equal(c.fits(), 0);
  assert.equal(c.geo.d.includes('C'), false);
  await wait(300);
  assert.equal(c.roughTyping, false);
  const after = c.fits(); assert.ok(after >= 1 && after <= 2, 'fits '+after);
});
test('a kerning drag fits no curves until it ends', () => {
  const c = counted(); c.setSelection(['l1']); c.fits();
  c.kernDrag = {startX:0, base:0}; c.recompute();
  assert.equal(c.fits(), 0);
  c.kernDrag = null; c.recompute();
  assert.equal(c.fits(), 1);
});
test('a download builds the SVG once', () => {
  const c = two(setup()); let built = 0; const make = c.svgString;
  c.svgString = function(){ built++; return make.apply(this, arguments); };
  c.download = () => {}; c.Blob = function(){};
  c.exportSvg();
  assert.equal(built, 1);
});
