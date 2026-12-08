const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const read = dir => fs.readdirSync(path.join(__dirname, '..', dir)).filter(f => /\.js$/.test(f))
  .map(f => [f, fs.readFileSync(path.join(__dirname, '..', dir, f), 'utf8')]);

test('no code references buildLineRows, addLine or removeLine', () => {
  const hits = [];
  read('js').forEach(([f, src]) => {
    if(/\b(buildLineRows|addLine|removeLine|reorderLine)\b/.test(src)) hits.push(f);
  });
  assert.deepEqual(hits, []);
});
test('the page has no text list, no line add button and no text hint', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ['lineRows', 'lineAdd', 'textHint'].forEach(id => assert.equal(html.includes('id="' + id + '"'), false, id));
});
test('every layer record keeps exactly one field after editing paths', () => {
  const {setup} = require('./layers-setup');
  const c = setup(['js/layers-view.js','js/field-fonts.js','js/layers-panel.js']);
  c.ensureLayers();
  c.addLayerBelow(false, '');
  c.S.layers.forEach(r => assert.equal(c.layerLines(r).length, 1));
});
