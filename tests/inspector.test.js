const test = require('node:test'), assert = require('node:assert/strict');
const {setup, plain} = require('./layers-setup');

function two(){
  const c = setup(['js/inspector-model.js','js/field-fonts.js','js/inspector.js']);
  const back = c.S.layer;
  const r = c.addLayer(400);
  return {c, back, front: r.uid};
}
test('mode follows selection', () => {
  const {c, back, front} = two();
  c.setSelection([]);
  assert.equal(c.inspectorModeNow(), 'document');
  c.setSelection([back]);
  assert.equal(c.inspectorModeNow(), 'field');
  c.setSelection([back, front]);
  assert.equal(c.inspectorModeNow(), 'many');
});
test('track is Mixed when two selected layers differ', () => {
  const {c, back, front} = two();
  c.withLayer(back, () => { c.S.lines[0].track = 3; });
  c.withLayer(front, () => { c.S.lines[0].track = 5; });
  c.setSelection([back, front]);
  assert.equal(c.sharedFieldValue('track').mixed, true);
});
test('track is shared when equal', () => {
  const {c, back, front} = two();
  c.withLayer(back, () => { c.S.lines[0].track = 4; });
  c.withLayer(front, () => { c.S.lines[0].track = 4; });
  c.setSelection([back, front]);
  assert.deepEqual(plain(c.sharedFieldValue('track')), {mixed:false, value:4});
});
test('a layer whose font is not loaded does not break sharedFieldValue', () => {
  const {c, back, front} = two();
  c.withLayer(back, () => { c.S.lines[0].font = 'gone'; });
  c.setSelection([back, front]);
  assert.doesNotThrow(() => c.sharedFieldValue('cap'));
  assert.equal(c.sharedFieldValue('fontFamily').mixed, true);
});
test('the Mixed placeholder is written to the number input', () => {
  const {c, back, front} = two();
  c.withLayer(back, () => { c.S.lines[0].track = 3; });
  c.withLayer(front, () => { c.S.lines[0].track = 5; });
  c.setSelection([back, front]);
  c.syncInspector();
  const n = c.document.getElementById('fTrack');
  assert.equal(n.placeholder, 'Mixed');
  assert.equal(n.value, '');
});
test('the bar shows the layer count for many and Document for none', () => {
  const {c, back, front} = two();
  c.setSelection([back, front]); c.syncInspector();
  assert.equal(c.document.getElementById('inspBar').textContent, '2 layers');
  c.setSelection([]); c.syncInspector();
  assert.equal(c.document.getElementById('inspBar').textContent, 'Document');
});
test('Swap colors lives in a section that is shown while a layer is selected', () => {
  const html = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
  const at = html.indexOf('id="swapColors"');
  const group = html.lastIndexOf('<div class="group"', at);
  const modes = html.slice(group, html.indexOf('>', group)).match(/data-modes="([^"]+)"/)[1].split(' ');
  assert.ok(modes.includes('field'), modes.join(' '));
});
