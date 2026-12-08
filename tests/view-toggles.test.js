const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
function setup(mesh, guides){
  const c = load(['js/state.js','js/util.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/view-toggles.js']);
  c.render = () => {}; c.S.mesh = mesh; c.S.guides = guides;
  return c;
}
const layers = c => [c.S.mesh, c.S.guides];
for(const start of [[true,true],[true,false],[false,true]]){
  test('Shift+G hides both, then brings back ' + start, () => {
    const c = setup(...start);
    c.toggleBothLayers(); assert.deepEqual(layers(c), [false,false]);
    c.toggleBothLayers(); assert.deepEqual(layers(c), start);
  });
}
test('with nothing to bring back, Shift+G shows grid and points', () => {
  const c = setup(false,false); c.toggleBothLayers();
  assert.deepEqual(layers(c), [true,false]);
});
test('each button toggles only its own layer', () => {
  const c = setup(true,false); c.toggleLayer('guides');
  assert.deepEqual(layers(c), [true,true]);
});
