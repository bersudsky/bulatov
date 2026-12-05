/* Where recent features meet: undo and selection, blocks, hidden layers, empty undo steps. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

const view = () => { const c = two(setup()); c.SEL = []; c.S.snap = false; c.fitView(); return c; };
const grouped = () => { const c = view(); c.setSelection(['l1','b']); c.groupSelection(); c.id = c.selected()[0]; return c; };
const consistent = c => assert.equal(!!c.focusLayer() && !c.layerFocused(), false, 'one layer outlined but not in hand');
const fire = (c, type, ev) => c.CANVAS_EVENTS.filter(e => e.type === type).forEach(e => e.fn(ev));

test('undoing a block step leaves the outlined layer in hand', () => {
  const c = grouped();
  c.selectLayer('b'); c.ungroupSelection(); c.addLayerAction();
  const added = c.S.layer; c.selectLayer(added);
  c.UNDO.splice(c.UNDO.length - 1, 1);              /* остаётся шаг Ungroup */
  c.undo();
  consistent(c);
});
test('undoing an applied State leaves the outlined layer in hand', () => {
  const c = view(); c.setSelection(['b']);
  c.pushUndo(JSON.stringify({op:'state', state:c.presetSnapshot()}));
  c.setSelection(['l1']);
  c.undo();
  consistent(c);
});
test('pasting a block while inside another steps out of it', () => {
  const c = view(); c.addLayerAction(); const third = c.S.layer;
  c.addLayerAction(); const fourth = c.S.layer;
  c.setSelection(['l1','b']); c.groupSelection(); const one = c.selected()[0];
  c.copySelection();
  c.setSelection([third, fourth]); c.groupSelection();
  c.selectLayer(third);
  c.pasteSelection();
  assert.equal(c.entered(), '');
  assert.notEqual(c.focusBlock(), null);
  assert.notEqual(c.focusBlock(), one);
});
test('Escape during an Option-drag copy of a block leaves no empty block', () => {
  const c = grouped();
  c.overlayPoint = e => ({x:e.clientX, y:e.clientY});
  const s = c.moveSession('b', {clientX:0, clientY:0, altKey:true});
  s.move({clientX:30, clientY:0});
  s.cancel();
  assert.deepEqual(plain(c.S.blocks.map(b => b.id)), [c.id]);
});
test('selecting a block leaves its hidden members hidden', () => {
  const c = view();
  c.addLayerAction(); const third = c.S.layer;
  c.setSelection(['l1','b']); c.groupSelection(); const id = c.selected()[0];
  c.selectLayer('l1'); c.setLayerVisible('b', false);
  c.selectLayer(third); c.setSelection([id]);
  assert.equal(c.layerRecord('b').visible, false);
  assert.equal(c.S.layer, 'l1');
});

function pressed(){
  const c = view(); c.setSelection(['l1']); c.UNDO.length = 0;
  c.svg.setPointerCapture = () => {};
  c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.svg.createSVGPoint = () => ({matrixTransform(){ return c.screenToCanvas(this.x, this.y); }});
  c.svg.getScreenCTM = () => ({inverse(){}});
  const p = c.hPos('c10'), s = c.canvasToScreen(p[0], p[1]);
  const ev = (dx, key) => ({button:0, pointerId:1, clientX:s.x+dx, clientY:s.y, preventDefault(){},
                            target:{getAttribute: () => key ? 'c10' : null}});
  return {c, ev};
}
test('a press on a point without moving adds no undo step; a drag adds one', () => {
  const {c, ev} = pressed();
  fire(c, 'pointerdown', ev(0, true)); fire(c, 'pointerup', ev(0, true));
  assert.equal(c.UNDO.length, 0);
  fire(c, 'pointerdown', ev(0, true)); fire(c, 'pointermove', ev(40, true));
  fire(c, 'pointermove', ev(60, true)); fire(c, 'pointerup', ev(60, true));
  assert.equal(c.UNDO.length, 1);
  c.undo();
  assert.deepEqual(plain(c.S.h.c10), [1,0]);
});
test('a double click on a point that is already straight adds no step', () => {
  const {c, ev} = pressed();
  fire(c, 'dblclick', ev(0, true));
  assert.equal(c.UNDO.length, 0);
  c.S.h.c10 = [1.2,-0.1]; c.recompute();
  fire(c, 'dblclick', ev(0, true));
  assert.equal(c.UNDO.length, 1);
});
test('a press on a kerning gap without dragging adds no undo step', () => {
  const {c} = pressed();
  c.S.lines[0].text = 'AB'; c.S.kernMode = true; c.recompute();
  const g = c.GLYPH_HIT[0], s = c.canvasToScreen(g.gapX, (g.yTop+g.yBot)/2);
  c.svg.createSVGPoint = () => ({matrixTransform(){ return c.screenToCanvas(this.x, this.y); }});
  const ev = dx => ({button:0, pointerId:1, clientX:s.x+dx, clientY:s.y, preventDefault(){}, target:{getAttribute: () => null}});
  fire(c, 'pointerdown', ev(0)); fire(c, 'pointerup', ev(0));
  assert.equal(c.UNDO.length, 0);
  fire(c, 'pointerdown', ev(0)); fire(c, 'pointermove', ev(30)); fire(c, 'pointerup', ev(30));
  assert.equal(c.UNDO.length, 1);
});

function field(){
  const heard = {};
  return {dataset:{}, step:'1', value:'10', min:'', max:'', heard,
    addEventListener(t, f){ (heard[t] = heard[t] || []).push(f); },
    removeEventListener(t, f){ heard[t] = (heard[t] || []).filter(x => x !== f); },
    setPointerCapture(){}, releasePointerCapture(){ }, dispatchEvent(){}, focus(){},
    fire(t, e){ (heard[t] || []).slice().forEach(f => f(e)); }};
}
test('a cancelled number scrub lets go of the field', () => {
  const c = setup(), f = field();
  c.Event = function(){}; c.scrubbable(f);
  f.fire('pointerdown', {button:0, clientX:0, pointerId:1, preventDefault(){}});
  f.fire('pointercancel', {});
  f.fire('pointermove', {clientX:80, buttons:0});
  assert.equal(f.value, '10');
  f.fire('pointerdown', {button:0, clientX:0, pointerId:2, preventDefault(){}});
  f.fire('pointermove', {clientX:80, buttons:0});
  assert.equal(f.value, '10');
});

test('an axis tag from a font cannot leave its attribute', () => {
  const c = setup();
  const entry = {axes:[{tag:'"><i', name:'Weight', min:1, def:1, max:9}]};
  const html = c.axisChipsHTML(entry, null, 'data-f="axis"');
  assert.equal(html.includes('"><i"'), false);
  assert.ok(html.includes('data-tag="&quot;>&lt;i"'));
});

test('a pinch in Safari zooms the canvas, not the page', () => {
  const {c} = pressed(); let stopped = 0;
  const was = c.view.w, ev = scale => ({scale, clientX:500, clientY:300, preventDefault(){ stopped++; }});
  fire(c, 'gesturestart', ev(1)); fire(c, 'gesturechange', ev(2));
  assert.equal(stopped, 2);
  assert.ok(Math.abs(c.view.w - was/2) < 1e-6);
});

test('point steps carry no ruler guides', () => {
  const c = view(); c.setSelection(['l1']);
  c.pushUndo(); c.S.rulerGuides = [{id:1, axis:'x', pos:5}];
  c.undo();
  assert.equal(c.S.rulerGuides.length, 1);
});
