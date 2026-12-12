const test = require('node:test'), assert = require('node:assert/strict');
const {setup} = require('./layers-setup');

function two(){
  const c = setup(['js/icons.js','js/field-fonts.js','js/layers-panel.js']);
  c.addLayer(400);
  return c;
}
test('rows use icon buttons, no text labels', () => {
  const html = two().layerRowsHTML();
  assert.ok(html.includes('href="#i-eye"') && html.includes('href="#i-trash"') && html.includes('href="#i-duplicate"'));
  for(const bad of ['>Hide<','>Copy<','>Show<','>×<']) assert.ok(!html.includes(bad), bad);
});
test('a hidden layer shows the eye-off icon', () => {
  const c = two(); const back = c.S.layers[0].uid;
  assert.equal(c.setLayerVisible(back, false), true);
  assert.ok(c.layerRowsHTML().includes('href="#i-eye-off"'));
});
test('the layer ink dot is gone and a type icon leads each row', () => {
  const html = two().layerRowsHTML();
  assert.ok(!html.includes('lyrdot') && html.includes('href="#i-type"'));
});
test('a member row is marked as a member and a block row carries the block id', () => {
  const c = two();
  c.S.blocks = [{id:'b1', auto:false}];
  c.S.layers.forEach(r => { r.blk = 'b1'; });
  const html = c.layerRowsHTML();
  assert.ok(html.includes('data-blk="b1"') && html.includes('class="row lyr member'));
});
test('a block row shows the group icon, or its alignment icon while auto layout is on', () => {
  const rowIcon = (auto, align) => {
    const c = two();
    c.S.blocks = [{id:'b1', auto, align}];
    c.S.layers.forEach(r => { r.blk = 'b1'; });
    const row = c.layerRowsHTML().split('data-blk="b1"')[1].split('lyrname')[0];
    return row.match(/href="#i-([a-z-]+)"/)[1];
  };
  assert.equal(rowIcon(false, 'left'), 'group');
  assert.equal(rowIcon(false, 'center'), 'group');
  assert.equal(rowIcon(true, 'left'), 'block-left');
  assert.equal(rowIcon(true, 'center'), 'block-center');
  assert.equal(rowIcon(true, 'right'), 'block-right');
  assert.equal(rowIcon(true, undefined), 'block-center', 'an unset alignment reads as centre');
});

const page = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
const left = page.slice(page.indexOf('id="leftPanel"'), page.indexOf('<main'));
test('the left panel has no add layer button and no Group button', () => {
  assert.equal(left.includes('id="layerAdd"'), false);
  assert.equal(/>\s*Add layer\s*</.test(left), false);
  assert.equal(left.includes('id="layerGroup"'), false);
  assert.equal(/>\s*Group\s*</.test(left), false);
});
test('with one layer the list says how to add text: the Text tool, T', () => {
  const c = setup(['js/icons.js','js/field-fonts.js','js/layers-panel.js']);
  assert.match(c.layerRowsHTML(), /Text tool.*\bT\b/);
  c.addLayer(400);
  assert.equal(/Text tool/.test(c.layerRowsHTML()), false);
});
test('the set button reads Mirrored set', () => {
  assert.match(left, /id="presetMirror"[^>]*>Mirrored set</);
});
