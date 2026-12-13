const test = require('node:test'), assert = require('node:assert/strict');
const {setup, plain} = require('./layers-setup');
function one(extra){
  const c = setup();
  c.ensureLayers(); c.S.layers[0].uid = c.S.layer = 'l1'; c.recompute();
  return c;
}
test('a new layer goes in front of the selected one and is selected', () => {
  const c = one(); c.S.ink = '#00ff00';
  const r = c.addLayer(400);
  assert.deepEqual(plain(c.S.layers.map(l => l.uid)), ['l1', r.uid]);
  assert.deepEqual(plain([c.S.layer, c.S.y, c.S.lines[0].text, c.S.ink, c.S.h.c10]), [r.uid, 400, 'TEXT', '#00ff00', [1,0]]);
});
test('a duplicate is independent and offset', () => {
  const c = one();
  const r = c.duplicateLayer('l1'); c.S.lines[0].text = 'X'; c.S.h.c10 = [2,0];
  assert.notEqual(c.layerRecord('l1').lines[0].text, 'X');
  assert.deepEqual(plain([r.x, r.y, c.layerRecord('l1').h.c10]), [40, 40, [1,0]]);
});
test('the last layer cannot be deleted; deleting the selected one selects a neighbour', () => {
  const c = one();
  assert.equal(c.deleteLayer('l1'), null);
  const r = c.addLayer(400); const gone = c.deleteLayer(r.uid);
  assert.deepEqual(plain([c.S.layer, c.S.lines[0].text, gone.index, gone.record.lines[0].text]), ['l1','A',1,'TEXT']);
});
test('the only visible layer cannot be hidden', () => {
  const c = one(); const r = c.addLayer(400);
  assert.equal(c.setLayerVisible(r.uid, false), true);
  assert.equal(c.S.layer, 'l1');
  assert.equal(c.setLayerVisible('l1', false), false);
});
test('selecting a hidden layer shows it again', () => {
  const c = one(); const r = c.addLayer(400); c.setLayerVisible(r.uid, false);
  c.selectLayer(r.uid);
  assert.deepEqual(plain([c.S.layer, c.layerRecord(r.uid).visible]), [r.uid, true]);
});
test('the list shows the front layer first and escapes names', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  c.addLayer(400); c.S.lines[0].text = '<b>';
  const html = c.layerRowsHTML();
  assert.ok(html.indexOf('&lt;b>') >= 0 && html.indexOf('&lt;b>') < html.indexOf('>A<'));
});
test('a new layer is placed under the selected one', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  const f = c.frameBounds();
  assert.ok(c.newLayerY() - c.lineCapExact(c.S.lines[0]) > f.y + f.h);
});
test('a font that arrives after switching layers still reaches its field', () => {
  const c = one(['js/field-fonts.js']);
  const field = c.S.lines[0], id = c.DEFAULT_FONT_ID;
  c.addLayer(400);
  c.setFieldFont(field, id);
  assert.equal(c.layerRecord('l1').lines[0].font, id);
  assert.notEqual(c.S.layer, 'l1');
});
test('deleting the last layer empties it, one undo step brings the text back', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  const steps = c.UNDO.length, text = c.S.lines[0].text;
  c.deleteLayerAction('l1');
  assert.deepEqual(plain([c.S.layers.length, c.UNDO.length, c.S.lines[0].text]), [1, steps + 1, '']);
  c.deleteLayerAction('l1');
  assert.equal(c.UNDO.length, steps + 1, 'a clean canvas has nothing more to delete');
  c.undo();
  assert.equal(c.S.lines[0].text, text);
  c.redo();
  assert.equal(c.S.lines[0].text, '');
});
test('selecting everything and deleting leaves one empty layer; undo restores all', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  c.addLayer(400); c.selectAll();
  const n = c.S.layers.length, texts = plain(c.S.layers.map(r => c.layerLines(r)[0].text));
  c.deleteSelection();
  assert.deepEqual(plain([c.S.layers.length, c.S.lines[0].text]), [1, '']);
  c.undo();
  assert.deepEqual(plain(c.S.layers.map(r => c.layerLines(r)[0].text)), texts);
  assert.equal(c.S.layers.length, n);
});
test('a layer can be renamed, an empty name gives the automatic one back, undo follows', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  const auto = c.layerName(c.layerRecord('l1'));
  c.pushUndo(JSON.stringify({op:'name', uid:'l1', blk:undefined, name:''}));
  c.layerRecord('l1').name = 'Title';
  assert.equal(c.layerName(c.layerRecord('l1')), 'Title');
  c.undo();
  assert.equal(c.layerName(c.layerRecord('l1')), auto);
  c.redo();
  assert.equal(c.layerName(c.layerRecord('l1')), 'Title');
});
test('a clean canvas shows no layer row; the next text takes the empty layer and undo empties it again', () => {
  const c = one(['js/field-fonts.js','js/layers-panel.js']);
  c.deleteLayerAction('l1');
  assert.equal(c.cleanCanvas(), true);
  assert.ok(!/data-uid/.test(c.layerRowsHTML()));
  const r = c.addLayerBelow(false, 'New');
  assert.deepEqual(plain([c.S.layers.length, c.layerLines(r)[0].text]), [1, 'New']);
  assert.equal(c.cleanCanvas(), false);
  c.undo();
  assert.deepEqual(plain([c.S.layers.length, c.S.lines[0].text]), [1, '']);
  c.redo();
  assert.equal(c.S.lines[0].text, 'New');
});
