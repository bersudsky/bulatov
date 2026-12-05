const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/layers.js','js/undo.js','js/bend.js','js/editor.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js','js/handles.js',
  'js/controls.js','js/reorder.js','js/lines-panel.js','js/block-math.js','js/carry-over.js','js/storage.js'];

function setup(){
  const c = load(FILES);
  const f = fakeFont(1000,700);
  /* прямоугольник на букву — чтобы recompute() было что искажать */
  f.getPath = (ch,x,y,size) => ({commands:[{type:'M',x:x,y:y},{type:'L',x:x+size/2,y:y},
    {type:'L',x:x+size/2,y:y-size*0.7},{type:'L',x:x,y:y-size*0.7},{type:'Z'}]});
  c.opentype = {parse:() => f};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);
  c.buildLineRows = () => {}; c.render = () => c.recompute(); c.refit = () => c.recompute();
  c.S.size = 100; c.S.main = 0;
  c.S.lines = [['A',90],['B',100],['C',110]].map((p,i) =>
    ({text:p[0], scale:100, vscale:100, gap:p[1], space:[120,150,80][i], font:null}));
  return c;
}
test('old saves give every field the shared spacing; existing values are kept', () => {
  const c = setup();
  assert.deepEqual(plain(c.migrateStateShape({softLead:140, lines:[{gap:90},{gap:100}]}).layers[0].lines.map(l => l.space)), [140,140]);
  assert.equal(c.migrateStateShape({softLead:140, lines:[{space:70}]}).layers[0].lines[0].space, 70);
  assert.equal(c.migrateStateShape({lines:[{gap:90}]}).layers[0].lines[0].space, 120);
});
test('each junction between fields uses its own spacing', () => {
  assert.deepEqual(plain(setup().lineLayout().map(r => r.y)), [0,150,230]);
});
test('Line height sets every junction at once', () => {
  const c = setup(); c.setAllSpacing(130);
  assert.equal(c.S.softLead, 130);
  assert.deepEqual(plain(c.lineLayout().map(r => r.y)), [0,130,260]);
});
test('reordering fields keeps spacing at the junction', () => {
  const c = setup(); c.reorderLine(2,1);
  assert.deepEqual(plain(c.S.lines.map(l => [l.text, l.space, l.gap])),
    [['A',120,90],['C',150,100],['B',80,110]]);
});
test('undo after a spacing change brings distorted points and outline back exactly', () => {
  const c = setup();
  c.PREV = null; c.recompute();
  c.S.h.c10 = [1.1,-0.3]; c.S.h.c00 = [0.1,-0.2]; c.recompute();
  const h = JSON.stringify(c.S.h), d = c.geo.d, snap = c.undoSnapshot({li:1, prop:'space'});
  c.S.lines[1].space = 260; c.recompute();
  assert.notEqual(c.geo.d, d);
  c.restoreSnapshot(snap);
  const a = JSON.parse(h);
  c.KEYS.forEach(k => [0,1].forEach(i => assert.ok(Math.abs(c.S.h[k][i]-a[k][i]) < 1e-9, k)));
  assert.equal(c.geo.d, d);
});
test('undoing an unrelated step keeps later spacing edits', () => {
  const c = setup(); c.PREV = null; c.recompute();
  c.pushUndo();                               /* например, перетащили точку */
  c.setAllSpacing(200); c.S.lines[1].gap = 77;
  c.undo();
  assert.deepEqual(plain(c.S.lines.map(l => [l.space, l.gap])), [[200,90],[200,77],[200,110]]);
});
test('undoing a leading drag restores only the value that was dragged', () => {
  const c = setup(); c.PREV = null; c.recompute();
  const snap = c.undoSnapshot({li:1, prop:'space'});
  c.S.lines[1].space = 260; c.pushUndo(snap);
  c.S.lines[2].space = 44;                    /* позже — правка в другом месте */
  c.undo();
  assert.deepEqual(plain(c.S.lines.map(l => l.space)), [120,150,44]);
});
