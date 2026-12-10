const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const view = () => { const c = two(setup()); c.SEL = []; return c; };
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
test('the Export popover says what is exported: everything, one layer, two layers, a block', () => {
  const c = view();
  c.setSelection([]); assert.equal(c.exportScopeLabel(), 'All visible layers');
  c.setSelection(['b']); assert.equal(c.exportScopeLabel(), 'Selection: 1 layer');
  c.setSelection(['l1', 'b']); assert.equal(c.exportScopeLabel(), 'Selection: 2 layers');
  const id = c.groupItems(['l1', 'b']); c.setSelection([id]);
  assert.equal(c.exportScopeLabel(), 'Selection: Block 1');
  c.syncExportButtons();
  assert.equal(c.document.getElementById('expScope').textContent, 'Selection: Block 1');
  assert.equal(c.document.getElementById('exSvg').textContent, '');      /* the button labels stay as written in index.html */
});
test('Download and Copy buttons of the popover are wired', () => {
  const src = require('fs').readFileSync(__dirname + '/../js/export.js', 'utf8') + require('fs').readFileSync(__dirname + '/../js/export-popover.js', 'utf8');
  assert.match(src, /getElementById\('exSvg'\)\.addEventListener\('click', exportSvg\)/);
  assert.match(src, /getElementById\('exPng'\)\.addEventListener\('click'/);
  assert.match(src, /getElementById\('exCopy'\)\.addEventListener\('click', function\(\)\{ copySvg\(\)/);
});
test('the block name in a member title selects the block', () => {
  const c = view(); const id = c.groupItems(['l1', 'b']);
  c.selectLayer('b');
  c.syncInspectorTitle('member');
  assert.match(c.document.getElementById('inspBar').innerHTML, /data-act="block"[^>]*>Block 1<\/button>/);
  c.selectTitleBlock();
  assert.deepEqual(plain(c.selected()), [id]);
  assert.equal(c.entered(), '');
});
