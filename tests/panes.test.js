const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const on = () => { const c = two(setup(EXTRA)); c.S.plane.mode = 'mesh'; c.setPlane(true); return c; };

test('each pane keeps its own view', () => {
  const c = on(); const main = JSON.stringify(c.view);
  c.withPane('bent', () => { c.view = {x:1,y:2,w:3,h:4}; });
  assert.equal(JSON.stringify(c.view), main);
  assert.equal(c.withPane('bent', () => c.view.w), 3);
});
test('the left pane is flat, the right one bent, and only the left has text tools', () => {
  const c = on();
  const hit = id => c.withPane(id, () => { const p = c.canvasToScreen(0,-35); const h = c.overlayHit(p); return h && h.key; });
  assert.deepEqual(plain([c.withPane('main', c.paneRole), c.withPane('bent', c.paneRole)]), ['flat','bent']);
  assert.equal(hit('main'), 'move-l1');
  assert.equal(hit('bent'), null);
});
test('typing stays in the flat pane after the bent pane was used', () => {
  const c = on();
  /* у заглушки поля нет выделения текста */
  c.typeProxy.setSelectionRange = function(a, b){ this.selectionStart = a; this.selectionEnd = b; };
  c.startTyping(c.S.lines[0]);
  const bent = c.withPane('bent', () => JSON.stringify(c.view));
  c.usePane('bent'); c.typeProxy.value = 'AAAAAA'; c.typingInput();
  assert.equal(c.S.lines[0].text, 'AAAAAA');
  assert.equal(c.withPane('bent', () => JSON.stringify(c.view)), bent);
});
test('what is saved does not depend on the current pane', () => {
  const c = on(); c.S.plane.h.c10 = [1,-0.5]; c.recompute();
  const a = JSON.stringify(c.packState());
  assert.equal(c.withPane('bent', () => JSON.stringify(c.packState())), a);
});
test('the divider stays within limits and a narrow stage stacks', () => {
  const c = on();
  assert.deepEqual(plain([c.dividerSplit(10,1000), c.dividerSplit(900,1000), c.dividerSplit(400,1000)]), [0.25,0.75,0.4]);
  assert.deepEqual(plain([c.panesStacked(699), c.panesStacked(700)]), [true,false]);
});
