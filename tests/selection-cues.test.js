const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {setup, two, plain} = require('./layers-setup');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const make = () => { const c = two(setup()); c.unitsPerPx = () => 1; c.drawOverlay = () => {}; return c; };

test('size handles show for a layer picked from the list, not only on the canvas', () => {
  const c = make();
  c.setSelection([]);
  c.selectLayer('b');
  assert.equal(c.selectedIndex(), 0);
  assert.ok(c.currentBox(c.selectedIndex(), 12));
  c.setSelection([]);
  assert.equal(c.selectedIndex(), -1);
});
test('grouping a bent layer says members are flat', () => {
  const c = make();
  c.withLayer('b', () => { c.S.h.c10 = [1, -0.3]; });
  c.setSelection(['l1', 'b']);
  c.groupSelection();
  assert.equal(c.messageText(), 'Members are flat inside a block. Ungroup restores their shape.');
});
test('no message when no member was bent', () => {
  const c = make();
  c.setSelection(['l1', 'b']);
  c.groupSelection();
  assert.equal(c.messageText(), '');
});
test('an entered block draws a dashed frame and a solid outline on the selected member', () => {
  const c = make();
  const id = c.groupItems(['l1', 'b']); c.recompute();
  c.selectLayer('b');
  const drawn = [];
  c.svgEl = (tag, attrs) => { drawn.push(attrs); return {}; };
  c.font = c.font || {};
  c.OVERLAY_LAYERS.filter(l => l.order === 20)[0].draw({});
  assert.ok(drawn.some(a => a['data-item'] === id && a['stroke-dasharray'] === '4 4'), 'dashed block');
  assert.ok(drawn.some(a => a['data-item'] === 'b' && a['stroke-dasharray'] === 'none'), 'solid member');
});
test('empty state: Add a font and Google Fonts without a font; the Text tool hint with one', () => {
  const empty = html.slice(html.indexOf('id="empty"'), html.indexOf('id="zoomMenu"'));
  assert.match(empty, /id="emptyAdd"[^>]*>Add a font</);
  assert.match(empty, /id="emptyGoogle"[^>]*>Google Fonts</);
  assert.match(empty, /Text tool/);
});
test('css/fonts.css styles the Google Fonts rows', () => {
  const css = fs.readFileSync(path.join(root, 'css/fonts.css'), 'utf8');
  ['.lrow', '.lname', '.lnote', '.gfn', '.lrm'].forEach(sel => assert.ok(new RegExp('\\' + sel + '[^{]*\\{').test(css), sel));
});
test('the Hand tool shows a grab cursor over the whole canvas', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'css', 'selection.css'), 'utf8');
  assert.match(css, /\.stage\.tool-hand \.canvas[^{]*\{cursor:grab/);
});
