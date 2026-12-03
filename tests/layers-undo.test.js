const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const view = over => two(setup(EXTRA), over);
const order = c => plain(c.S.layers.map(l => l.uid));
const textOf = (c, uid) => (uid === c.S.layer ? c.S.lines : c.layerRecord(uid).lines)[0].text;

test('undoing add and duplicate removes only that layer and keeps later typing', () => {
  const c = view();
  c.addLayerAction(); c.openLayer('l1'); c.S.lines[0].text = 'typed later';
  c.undo();
  assert.deepEqual(order(c), ['l1','b']);
  assert.equal(textOf(c,'l1'), 'typed later');
  c.duplicateLayerAction('b'); c.undo();
  assert.deepEqual(order(c), ['l1','b']);
});
test('undoing delete brings the layer back where it was, selected as before', () => {
  const c = view(); c.openLayer('b'); c.recompute();
  const d = c.geo.d;
  c.deleteLayerAction('b'); c.S.lines[0].text = 'typed later'; c.undo();
  assert.deepEqual(order(c), ['l1','b']);
  assert.deepEqual(plain([c.S.layer, textOf(c,'l1'), c.geo.d === d]), ['b','typed later',true]);
});
test('undoing reorder and move restores only those', () => {
  const c = view();
  c.orderLayerAction(0, 1); c.S.lines[0].text = 'typed later'; c.undo();
  assert.deepEqual(order(c), ['l1','b']);
  c.nudgeLayer('ArrowRight', true, false); c.openLayer('b'); c.recompute(); c.undo();
  assert.deepEqual(plain([c.layerRecord('l1').x, textOf(c,'l1')]), [0,'typed later']);
});
test('undoing a point drag selects the layer it happened in', () => {
  const c = view(); c.pushUndo(); c.S.h.c10 = [1.5,0]; c.recompute();
  c.openLayer('b'); c.recompute(); const b = JSON.stringify(c.S.h);
  c.undo();
  assert.deepEqual(plain([c.S.layer, c.S.h.c10]), ['l1',[1,0]]);
  assert.equal(JSON.stringify(c.layerRecord('b').h), b);
});
test('a point step of a deleted layer leaves the other layers alone', () => {
  const c = view(); c.openLayer('b'); c.recompute();
  const snap = c.undoSnapshot(); c.deleteLayer('b'); c.recompute();
  const h = JSON.stringify(c.S.h); c.restoreSnapshot(snap);
  assert.deepEqual(plain([c.S.layer, JSON.stringify(c.S.h) === h]), ['l1', true]);
});
test('undoing an applied state brings back the layers it replaced', () => {
  const c = view();
  const single = c.migrateStateShape({h:c.defaultHandles(), lines:[{text:'ONE',scale:100,gap:100}], main:0});
  c.PRESETS = [{name:'one', state:single}];
  c.applyPreset(0);
  assert.deepEqual(plain([c.S.layers.length, c.S.lines[0].text]), [1,'ONE']);
  c.undo();
  assert.deepEqual(plain([order(c), textOf(c,'b')]), [['l1','b'],'BBBBBB']);
});
test('a version 10 saved state applies as one layer', () => {
  const c = view();
  c.PRESETS = c.migratePresets([{name:'old', state:{h:c.defaultHandles(), lines:[{text:'OLD',scale:100,gap:100}], main:0}}]);
  c.applyPreset(0);
  assert.deepEqual(plain([c.S.layers.length, c.S.lines[0].text, c.S.x, c.S.y]), [1,'OLD',0,0]);
});
test('mirroring reflects layer positions about the composition and leaves a single layer in place', () => {
  const c = view(), h = c.defaultHandles();
  const A = {uid:'a', x:10, y:5, h}, B = {uid:'b', x:310, y:5, h};
  const rects = {a:{x:0,y:0,w:100,h:50}, b:{x:300,y:100,w:100,h:50}};
  assert.deepEqual(plain(c.mirrorLayers([A,B], rects, true, false).map(l => [l.x, l.y])), [[310,5],[10,5]]);
  assert.deepEqual(plain(c.mirrorLayers([A,B], rects, false, true).map(l => [l.x, l.y])), [[10,105],[310,-95]]);
  assert.deepEqual(plain(c.mirrorLayers([A], rects, true, true).map(l => [l.x, l.y])), [[10,5]]);
});
test('a set holds four whole compositions with their silhouettes', () => {
  const c = view();
  const items = c.mirrorItems();
  assert.equal(items.length, 4);
  assert.deepEqual(plain(items.map(i => i.state.layers.length)), [2,2,2,2]);
  assert.ok(items[1].state.layers[0].x > items[0].state.layers[0].x);
  assert.equal((c.presetIcon(items[0].state, items[0].ar, items[0].boxes).match(/M/g)||[]).length, 2);  /* по контуру на слой */
});
test('Reset all keeps text and positions of every layer', () => {
  const c = view(); c.S.ink = '#00ff00'; c.S.h.c10 = [2,0];
  c.resetLayers(c.DEF);
  const b = c.layerRecord('b');
  assert.deepEqual(plain([b.x, b.lines[0].text, b.ink, b.mode]), [300,'BBBBBB',c.DEF.ink,c.DEF.mode]);
  assert.deepEqual(plain([c.S.ink, c.S.h.c10, c.S.lines[0].text]), [c.DEF.ink,[1,0],'A']);
});
test('undoing a step that changed the composition fits the view again, undoing a move does not', () => {
  const c = view(); let fits = 0;
  c.addLayerAction(); c.refit = () => { fits++; }; c.undo();
  assert.equal(fits, 1);
  c.pushUndo(JSON.stringify({op:'state', state:c.presetSnapshot()})); c.undo();
  assert.equal(fits, 2);
  c.nudgeLayer('ArrowRight', true, false); c.undo();
  assert.equal(fits, 2);
});

/* скрытый слой, пока его не видно, пережил смену шрифта по умолчанию */
function hiddenThenWider(){
  const c = view(); c.openLayer('b'); c.S.h.c10 = [1,-0.5]; c.recompute(); c.openLayer('l1'); c.recompute();
  c.setLayerVisible('b', false);
  c.useWideFont(); c.recompute();
  return c;
}
const angleOfB = c => { c.selectLayer('b'); c.recompute(); return c.cornerAngle(); };
test('a hidden layer keeps its edge angles through a save and reload', () => {
  const c = hiddenThenWider();
  const packed = JSON.parse(JSON.stringify(c.packState()));
  const expected = angleOfB(c);
  Object.assign(c.S, packed); c.adoptLayers(); c.PREV = null; c.recompute();
  assert.ok(Math.abs(angleOfB(c) - expected) < 1e-9);
});
test('a hidden layer keeps its edge angles inside a saved state', () => {
  const c = hiddenThenWider();
  c.PRESETS = [{name:'s', state:c.presetSnapshot()}];
  const expected = angleOfB(c);
  c.applyPreset(0);
  assert.ok(Math.abs(angleOfB(c) - expected) < 1e-9);
});
test('undoing a guide step leaves the selected layer alone', () => {
  const c = view(); c.S.rulerGuides = [{id:1, axis:'x', pos:10}]; c.guideSel = 1; c.S.rulers = true;
  c.deleteSelectedGuide();
  c.selectLayer('b'); c.undo();
  assert.deepEqual(plain([c.S.layer, c.S.rulerGuides.length]), ['b', 1]);
});
