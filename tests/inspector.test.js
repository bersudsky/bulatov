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
  const group = html.lastIndexOf('<div class="sect"', at);
  const sect = html.slice(group, html.indexOf('>', group)).match(/data-sect="([^"]+)"/)[1];
  assert.equal(sect, 'fill');
  const c = require('./load').load(['js/inspector-model.js']);
  assert.ok(c.inspectorSections('field').includes('fill') && c.inspectorSections('member').includes('fill'));
});

const fs = require('fs');
const page = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const sectOf = id => { const at = page.indexOf('id="'+id+'"'); const g = page.lastIndexOf('<div class="sect"', at);
  return page.slice(g, page.indexOf('>', g)).match(/data-sect="([^"]+)"/)[1]; };
test('Vertical trim and Cap to baseline live in Text; Reset all in Storage, not in States', () => {
  assert.equal(sectOf('boxMetrics'), 'text');
  assert.equal(sectOf('capBox'), 'text');
  assert.equal(sectOf('resetAll'), 'storage');
  const states = page.slice(page.indexOf('id="tabStates"'), page.indexOf('</aside>'));
  assert.equal(states.includes('resetAll'), false);
  assert.equal(page.includes('id="leftFoot"'), false);
});
test('the swap reads Swap with background and shows for one layer only', () => {
  const {c, back, front} = two();
  assert.ok(page.includes('>Swap with background<'));
  c.setSelection([back]); c.syncInspector();
  assert.equal(c.document.getElementById('swapColors').hidden, false);
  c.setSelection([back, front]); c.syncInspector();
  assert.equal(c.document.getElementById('swapColors').hidden, true);
});
test('Text alignment is hidden for an auto layout block and its members, shown without auto layout', () => {
  const {c, back, front} = two();
  const id = c.groupItems([back, front]);
  c.setSelection([id]); c.syncInspector();
  assert.equal(c.document.getElementById('fAlign').hidden, false);
  c.setAuto(id, true);
  c.syncInspector();
  assert.equal(c.document.getElementById('fAlign').hidden, true);
  c.selectLayer(front); c.syncInspector();
  assert.equal(c.document.getElementById('fAlign').hidden, true);
});
test('a block shows Mixed fonts when members differ, and choosing one sets every member in one undo step', () => {
  const {c, back, front} = two();
  const narrow = c.DEFAULT_FONT_ID;
  c.useWideFont(); const wide = c.DEFAULT_FONT_ID; c.setDefaultFont(narrow);
  c.withLayer(back, () => { c.S.lines[0].font = wide; });
  const id = c.groupItems([back, front]);
  c.setSelection([id]); c.syncInspector();
  assert.equal(c.selectionFamily().mixed, true);
  assert.match(c.document.getElementById('fieldFontHost').innerHTML, />Mixed</);
  const n = c.UNDO.length;
  c.setSelectionFont(wide, null);
  assert.equal(c.UNDO.length, n + 1);
  assert.deepEqual([back, front].map(u => c.layerLines(c.layerRecord(u))[0].font), [wide, wide]);
  c.undo();
  assert.deepEqual([back, front].map(u => c.layerLines(c.layerRecord(u))[0].font), [wide, null]);
});
