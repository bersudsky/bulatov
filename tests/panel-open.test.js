const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/overlay.js','js/panes.js','js/leading.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js','js/resize.js'];
function setup(){
  const c = load(FILES);
  c.opentype = {parse:() => fakeFont(1000,700)};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);
  c.scrubAll = () => {}; c.drawOverlay = () => {}; c.refit = () => {};
  const host = c.lineHost;
  host.appendChild = el => host.children.push(el);
  host.querySelectorAll = sel => sel === '.lblock' ? host.children : [];
  Object.defineProperty(host, 'innerHTML', {get:() => '', set(){ host.children.length = 0; }});
  c.document.createElement = () => {
    const names = new Set();
    return {dataset:{}, set className(v){ v.split(' ').forEach(n => names.add(n)); },
      classList:{toggle:(n, on) => on ? names.add(n) : names.delete(n), contains:n => names.has(n)},
      insertAdjacentHTML(){}};
  };
  c.S.lines = [{text:'a', scale:100, gap:100}, {text:'b', scale:100, gap:100}, {text:'c', scale:100, gap:100}];
  c.S.main = 1;
  return c;
}
const open = c => c.lineHost.children.map(b => b.classList.contains('open'));

test('exactly one field is open, the anchor field at first', () => {
  const c = setup(); c.buildLineRows();
  assert.deepEqual(open(c), [false,true,false]);
});
test('opening a field closes the others, selects it on canvas, and survives a rebuild after reorder', () => {
  const c = setup(); c.buildLineRows();
  c.openPanelField(c.S.lines[2]);
  assert.deepEqual(open(c), [false,false,true]);
  assert.equal(c.selectedIndex(), 2);
  c.S.lines.reverse(); c.buildLineRows();
  assert.deepEqual(open(c), [true,false,false]);
});
test('deselecting on canvas leaves the field open', () => {
  const c = setup(); c.buildLineRows(); c.openPanelField(c.S.lines[0]);
  c.deselectField(); c.buildLineRows();
  assert.deepEqual(open(c), [true,false,false]);
});
test('selecting a field on canvas opens it', () => {
  const c = setup(); c.buildLineRows(); c.selectField(c.S.lines[2]);
  assert.deepEqual(open(c), [false,false,true]);
});
test('when the open field is deleted, the field in its place opens', () => {
  const c = setup(); c.buildLineRows(); c.openPanelField(c.S.lines[1]);
  c.removeLine(1);
  assert.deepEqual(plain(c.S.lines.map(l => l.text)), ['a','c']);
  assert.deepEqual(open(c), [false,true]);
});
test('a new field is added at the end, inherits the last one and opens', () => {
  const c = setup(); c.refit = () => {}; c.buildLineRows();
  c.S.lines[2].track = 7;
  const L = c.addLine();
  assert.equal(L, c.S.lines[3]);
  assert.equal(L.track, 7);
  assert.deepEqual(open(c), [false,false,false,true]);
});
test('scrubbing a number keeps the decimals it already had', () => {
  const c = load(['js/state.js','js/util.js']);
  const vm = require('vm'), fs = require('fs');
  const src = fs.readFileSync(__dirname + '/../js/controls.js','utf8');
  vm.runInContext(src.slice(0, src.indexOf('function scrubAll')), c);
  assert.equal(c.stepped(129.37, 1, 1), '130.37');
  assert.equal(c.stepped(129, -2, 1), '127');
  assert.equal(c.stepped(2.5, 1, 0.1), '2.6');
  assert.equal(c.stepped(2.55, 1, 0.1), '2.65');
});
