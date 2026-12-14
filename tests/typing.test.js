const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), vm = require('vm');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/layers.js','js/undo.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/colors.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js','js/handles.js',
  'js/reorder.js','js/lines-panel.js','js/field-fonts.js','js/leading.js','js/resize.js','js/boxes.js','js/caret.js','js/layers-view.js','js/layers-panel.js','js/multi-edit.js','js/tools.js'];

function setup(){
  const c = load(FILES);
  /* буква — прямоугольник: так у набора есть настоящая рамка */
  const f = fakeFont(1000,700);
  f.getPath = (ch, x, y, size) => ({commands:[
    {type:'M',x:x,y:y}, {type:'L',x:x+size*0.5,y:y}, {type:'L',x:x+size*0.5,y:y-size*0.7},
    {type:'L',x:x,y:y-size*0.7}, {type:'Z'}]});
  c.opentype = {parse:() => f};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);

  const on = {};
  const proxy = {value:'', selectionStart:0, selectionEnd:0, selectionDirection:'forward', style:{},
    addEventListener:(type, fn) => { on[type] = fn; },
    setSelectionRange(a, b, d){ this.selectionStart=a; this.selectionEnd=b; this.selectionDirection=d||'forward'; },
    focus(){ c.document.activeElement = proxy; }, blur(){ if(c.document.activeElement === proxy) c.document.activeElement = null; }};
  const byId = c.document.getElementById.bind(c.document);
  c.document.getElementById = id => id === 'typeProxy' ? proxy : byId(id);
  vm.runInContext(fs.readFileSync(__dirname + '/../js/typing.js','utf8'), c);

  c.syncUI = () => {}; c.drawOverlay = () => {}; c.render = () => {}; c.PREV = null;
  c.unitsPerPx = () => 1;                     /* живёт в viewport.js */
  c.fits = 0; c.refit = () => { c.fits++; c.recompute(); };
  c.S.lines = [{text:'ABCD', scale:100, vscale:100, gap:100, space:120, track:0}];
  c.S.box = 'ink';
  c.recompute();
  c.ensureLayers(); c.SEL = [c.S.layer];
  const key = (name, extra) => {
    const ev = Object.assign({key:name, prevented:false, preventDefault(){ this.prevented = true; },
      stopPropagation(){}}, extra);
    on.keydown(ev); return ev;
  };
  const type = text => { proxy.value = text; proxy.setSelectionRange(text.length, text.length); on.input({}); };
  const sel = () => [proxy.selectionStart, proxy.selectionEnd, proxy.selectionDirection];
  return {c, proxy, key, type, sel};
}
const centre = c => c.geo.bb.x + c.geo.bb.w/2;

test('typing starts on a field with its text, caret at the end, field open and selected', () => {
  const {c, proxy, sel} = setup();
  c.startTyping(c.S.lines[0]);
  assert.equal(c.typingActive(), true);
  assert.equal(proxy.value, 'ABCD');
  assert.deepEqual(sel(), [4,4,'forward']);
  assert.equal(c.selectedIndex(), 0);
  assert.equal(c.document.activeElement, proxy);
});
test('typed text goes into the field; zoom stays and the view follows the centre only', () => {
  const {c, type} = setup();
  c.startTyping(c.S.lines[0]);
  const w = c.view.w, offset = c.view.x - centre(c);
  type('ABCDEFGHIJ');
  assert.equal(c.S.lines[0].text, 'ABCDEFGHIJ');
  assert.equal(c.view.w, w);
  assert.ok(Math.abs((c.view.x - centre(c)) - offset) < 1e-9);
  assert.equal(c.fits, 0);
});
test('the view stays aligned after all the text was deleted and typed again', () => {
  const {c, type} = setup();
  c.startTyping(c.S.lines[0]);
  const offset = c.view.x - centre(c);
  type(''); type('AB');
  assert.ok(Math.abs((c.view.x - centre(c)) - offset) < 1e-9);
});
const texts = c => c.S.layers.map(r => c.layerLines(r)[0].text);
test('Enter in a free layer makes a new layer below it and typing continues there', () => {
  const {c, proxy, key, type} = setup();
  c.S.lines[0].track = 7; c.S.ink = '#123456';
  c.startTyping(c.S.lines[0]);
  const first = c.S.layer, y0 = c.S.y, size = c.S.lines[0].scale;
  assert.equal(key('Enter').prevented, true);
  assert.equal(c.S.layers.length, 2);
  assert.notEqual(c.S.layer, first);
  assert.ok(c.S.y > y0);
  assert.equal(c.S.lines.length, 1);
  assert.deepEqual(plain([c.S.lines[0].scale, c.S.lines[0].track, c.S.ink]), [size, 7, '#123456']);
  assert.equal(proxy.value, '');
  type('XY');
  assert.deepEqual(plain(texts(c)), ['ABCD','XY']);
  assert.equal(c.typingActive(), true);
  assert.equal(c.fits, 0);
  c.finishTyping();
  assert.equal(c.S.layers.length, 2);
  assert.deepEqual(plain(c.selected()), [c.S.layer]);
});
test('Enter in a block member makes the new layer a member after it', () => {
  const {c, key, type} = setup();
  const first = c.S.layer, other = c.addLayer(500).uid;
  const id = c.groupItems([first, other]); c.recompute();
  c.setSelection([first], id); c.openLayer(first);
  c.startTyping(c.S.lines[0]);
  key('Enter'); type('N');
  const made = c.S.layer;
  assert.notEqual(made, first);
  assert.equal(c.layerRecord(made).blk, id);
  assert.ok(c.layerIndex(made) < c.layerIndex(first));
  assert.equal(c.blockMembers(id).length, 3);
});
test('Enter on the last member of an auto layout block keeps the block gap', () => {
  const {c, key, type} = setup();
  const first = c.S.layer, other = c.addLayer(500).uid;
  const id = c.groupItems([first, other]); c.setAuto(id, true); c.recompute();
  const last = c.blockMembers(id).slice(-1)[0].uid;
  c.setSelection([last], id); c.openLayer(last);
  c.startTyping(c.S.lines[0]);
  key('Enter'); type('N'); c.recompute();
  const made = c.S.layer, upper = c.blockMembers(id).map(r => r.uid);
  assert.deepEqual(plain(upper.slice(-1)), [made]);
  const a = c.memberBox(upper[upper.length-2]), b = c.memberBox(made);
  assert.ok(Math.abs((b.top - a.bottom) - c.blockById(id).gap) < 0.01, (b.top - a.bottom) + ' vs ' + c.blockById(id).gap);
});
test('Shift+Enter keeps one field with two rows', () => {
  const {c, key, type} = setup();
  c.startTyping(c.S.lines[0]);
  assert.equal(key('Enter', {shiftKey:true}).prevented, false);
  type('AB\nCD');
  assert.equal(c.S.layers.length, 1);
  assert.equal(c.S.lines.length, 1);
  assert.equal(c.typingRows().length, 2);
});
test('Enter that confirms an input method is left to the browser', () => {
  const {c, key} = setup();
  c.startTyping(c.S.lines[0]);
  assert.equal(key('Enter', {isComposing:true}).prevented, false);
  assert.equal(c.S.layers.length, 1);
});
test('a layer made by Enter and left empty goes away on finish, with its undo step', () => {
  const {c, key} = setup();
  c.startTyping(c.S.lines[0]);
  const first = c.S.layer, steps = c.UNDO.length;
  key('Enter'); key('Escape');
  assert.equal(c.typingActive(), false);
  assert.deepEqual(plain([c.S.layers.length, c.S.layer, c.UNDO.length]), [1, first, steps]);
  assert.equal(c.fits, 0);
});
test('Escape finishes and the field stays selected', () => {
  const {c, key} = setup();
  c.startTyping(c.S.lines[0]);
  key('Escape');
  assert.equal(c.typingActive(), false);
  assert.equal(c.selectedIndex(), 0);
  assert.equal(c.document.activeElement, null);
});
test('Up and Down move between rows by position; Shift extends the selection', () => {
  const {c, proxy, key, sel} = setup();
  c.S.lines[0].text = 'ABCD\nEF'; c.recompute();
  c.startTyping(c.S.lines[0]);
  proxy.setSelectionRange(0, 0);
  key('ArrowDown');                          /* короткий ряд по центру: ближайшее место — его начало */
  assert.deepEqual(sel(), [5,5,'forward']);
  key('ArrowUp', {shiftKey:true});           /* возвращаемся к исходному x, а не к x начала ряда */
  assert.deepEqual(sel(), [0,5,'backward']);
});
test('a double click inside the edited field selects the word', () => {
  const {c, sel} = setup();
  c.S.lines[0].text = 'AB CD'; c.recompute();
  c.startTyping(c.S.lines[0]);
  const row = c.typingRows()[0], p = c.fieldPoint(row.stops[4], (row.top+row.bottom)/2);
  assert.equal(c.typingDoubleClick(p), true);
  assert.deepEqual(sel(), [3,5,'forward']);
});
test('a double click on a field starts typing at that place; elsewhere it is not taken', () => {
  const {c, sel} = setup();
  c.selectField(null);
  const rows = c.caretRows(c.lineLayout(), c.GLYPH_HIT, c.LAYOUT_X, 0);
  const p = c.fieldPoint(rows[0].stops[1] + 1, -50);
  assert.equal(c.typingDoubleClick({x:p.x+5000, y:p.y}), false);
  assert.equal(c.typingDoubleClick(p), true);
  assert.deepEqual(sel(), [1,1,'forward']);
});
test('typing is off in Manual kerning', () => {
  const {c} = setup();
  c.S.kernMode = true;
  c.startTyping(c.S.lines[0]);
  assert.equal(c.typingActive(), false);
});

test('typed text is one undo step, and redo puts it back', () => {
  const {c, key, type} = setup();
  const steps = c.UNDO.length;
  c.startTyping(c.S.lines[0]);
  type('ABCDE'); type('ABCDEF'); type('ABCDEFG');
  key('Escape');
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.S.lines[0].text, 'ABCD');
  c.redo();
  assert.equal(c.S.lines[0].text, 'ABCDEFG');
});
test('Enter then typing: undo takes back the new text, the new layer, then the first text', () => {
  const {c, key, type} = setup();
  const first = c.S.layer;
  c.startTyping(c.S.lines[0]);
  type('ABCDX'); key('Enter'); type('NEW'); key('Escape');
  const added = c.S.layer;
  assert.notEqual(added, first);
  c.undo();
  assert.equal(c.layerRecord(added) && (added === c.S.layer ? c.S.lines : c.layerRecord(added).lines)[0].text, '');
  c.undo();
  assert.equal(c.layerRecord(added), null);
  c.undo();
  assert.equal((first === c.S.layer ? c.S.lines : c.layerRecord(first).lines)[0].text, 'ABCD');
});
test('typing that changes nothing adds no step', () => {
  const {c, key, type} = setup();
  const steps = c.UNDO.length;
  c.startTyping(c.S.lines[0]);
  type('ABCDE'); type('ABCD'); key('Escape');
  assert.equal(c.UNDO.length, steps);
});
