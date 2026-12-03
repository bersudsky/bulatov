const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js'];

/* два слоя, плоскость изогнута, редактор закрыт: на единственном холсте изогнутая композиция */
function closed(){
  const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh';
  c.togglePlane(); c.S.plane.h.c10 = [1,-0.8]; c.S.plane.h.c11 = [1,0.4]; c.recompute();
  c.togglePlane(); c.syncPlane();
  c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.typeProxy.setSelectionRange = function(a, b){ this.selectionStart = a; this.selectionEnd = b; };
  return c;
}
/* куда на экране попала точка плоского набора выбранного слоя */
function seen(c, x, y){ const q = c.planePoint([x, y]); return c.canvasToScreen(q[0], q[1]); }
const fire = (c, type, ev) => c.CANVAS_EVENTS.filter(e => e.type === type).forEach(e => e.fn(ev));
function secondLetter(c){
  const rows = c.caretRows(c.lineLayout(), c.GLYPH_HIT, c.LAYOUT_X, 0), r = rows[0];
  return {x:r.stops[1] + 1, y:(r.top + r.bottom)/2};
}

test('a double click on a bent letter starts typing at that letter', () => {
  const c = closed(), at = secondLetter(c), p = seen(c, at.x, at.y);
  assert.ok(Math.hypot(p.x - c.canvasToScreen(at.x, at.y).x, p.y - c.canvasToScreen(at.x, at.y).y) > 5);
  fire(c, 'dblclick', {target:{}, clientX:p.x, clientY:p.y});
  assert.equal(c.typingActive(), true);
  assert.deepEqual(plain([c.typedRange().head, c.S.lines[0].text]), [1,'A']);
});
test('the caret and the field box are drawn through the plane', () => {
  const c = closed(), at = secondLetter(c);
  assert.deepEqual(plain(c.fieldPoint(at.x, at.y)), plain(seen(c, at.x, at.y)));
});
test('a screen point goes back to the flat place it came from', () => {
  const c = closed(), at = secondLetter(c), back = c.flatPoint(seen(c, at.x, at.y));
  const flat = c.canvasToScreen(at.x, at.y);
  assert.ok(Math.hypot(back.x - flat.x, back.y - flat.y) < 0.01);
});
test('a press on the bent letters of another layer selects it', () => {
  const c = closed(), box = c.layerShape('b').boxes[0];
  const mid = box.reduce((s, q) => [s[0] + q.x/box.length, s[1] + q.y/box.length], [0,0]);
  const hit = c.overlayHit(seen(c, mid[0], mid[1]));
  assert.equal(hit && hit.key, 'move-b');
});
test('a click on bent letters selects the field', () => {
  const c = closed(), at = secondLetter(c);
  c.selectFieldAt(seen(c, at.x, at.y));
  assert.equal(c.selectedIndex(), 0);
});
test('the bent half of the split view still has no text tools', () => {
  const c = closed(); c.togglePlane(); c.syncPlane();
  c.withPane('bent', () => {
    const at = secondLetter(c);
    assert.equal(c.textHere(), false);
    assert.equal(c.overlayHit(c.canvasToScreen(...c.planePoint([at.x, at.y]))), null);
  });
  assert.equal(c.textHere(), true);
});
test('manual kerning picks the junction under the pointer on the bent canvas', () => {
  const c = closed(); c.S.lines[0].text = 'AAAA'; c.recompute(); c.syncPlane(); c.S.kernMode = true;
  const g = c.GLYPH_HIT[2], p = seen(c, g.gapX, (g.yTop + g.yBot)/2);
  c.svg.createSVGPoint = () => ({matrixTransform(){ return c.screenToCanvas(this.x, this.y); }});
  c.svg.getScreenCTM = () => ({inverse(){}});
  c.svg.setPointerCapture = () => {};
  fire(c, 'pointerdown', {button:0, target:{}, clientX:p.x, clientY:p.y, pointerId:1, preventDefault(){}});
  assert.equal(c.kernSel && c.kernSel.j, 2);
});
/* слой над холстом рисуется раньше букв: рамка плоскости должна быть уже нынешней */
test('the overlay is drawn with the plane box of the text as it is now', () => {
  const c = closed(), vm = require('node:vm'), fs = require('node:fs');
  vm.runInContext(fs.readFileSync(__dirname+'/../js/render.js','utf8'), c);
  const before = c.planeCurrentBox().w; let seenW = null;
  c.drawOverlay = () => { seenW = c.planeCurrentBox().w; };
  c.S.lines[0].text = 'AAAAAAAAAAAAAAAAAAAA'; c.render();
  assert.ok(seenW > before);
});
