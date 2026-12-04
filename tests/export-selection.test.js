const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/block-panel.js','js/layers-panel.js','js/export.js','js/presets.js'];
const view = () => { const c = two(setup(EXTRA)); c.SEL = []; return c; };
const fills = svg => [...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1]);
const box = svg => /viewBox="([^"]+)"/.exec(svg)[1];
const rect = b => [b.x, b.y, b.w, b.h].map(v => v.toFixed(2)).join(' ');

test('with nothing selected every visible layer is exported', () => {
  const c = view();
  assert.deepEqual(fills(c.svgString()), ['#f4f3ef','#ff0000']);
});
test('a selection is exported alone, framed by itself', () => {
  const c = view(); c.setSelection(['b']); c.S.expFrame = true;
  const svg = c.svgString();
  assert.deepEqual(fills(svg), ['#ff0000']);
  assert.equal(box(svg), rect(c.layerShape('b').frame));
});
test('a member of a bent block is exported with the bend, framed by its own bent letters', () => {
  const c = view(); const id = c.groupItems(['l1','b']), b = c.blockById(id);
  b.mode = 'mesh'; c.setSelection([id]); b.h.c10 = [1,-0.5]; c.selectLayer('b'); c.S.expFrame = true;
  const svg = c.svgString(), bent = c.composeShape(c.layerShape('b'));
  assert.deepEqual(fills(svg), ['#ff0000']);
  assert.notEqual(box(svg), rect(c.layerShape('b').frame));
  const [x, y, w, h] = box(svg).split(' ').map(Number);
  [[x, bent.frame.x], [y, bent.frame.y], [w, bent.frame.w], [h, bent.frame.h]]
    .forEach(([got, want]) => assert.ok(Math.abs(got - want) < 1, got + ' vs ' + want));
});
test('the buttons say whether the selection or everything is downloaded', () => {
  const c = view(), label = id => c.document.getElementById(id).textContent;
  c.setSelection([]); c.syncExportButtons();
  assert.deepEqual([label('exSvg'), label('exPng')], ['Download SVG', 'Download PNG ×2']);
  c.setSelection(['b']); c.syncExportButtons();
  assert.deepEqual([label('exSvg'), label('exPng')], ['Download selection SVG', 'Download selection PNG ×2']);
});
