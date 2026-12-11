/* The colour picker window: opening, Escape, gestures as undo steps, targets, keeping the hue. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two} = require('./layers-setup');
function view(){
  const c = two(setup()); c.setSelection(['l1']);
  ['inkPick', 'bgPick'].forEach(id => {
    c.document.getElementById(id).getBoundingClientRect = () => ({left:900, right:916, top:300, bottom:316, width:16, height:16});
  });
  return c;
}
const el = (c, id) => c.document.getElementById(id);

test('a swatch opens the picker, a second press and Escape close it', () => {
  const c = view(), ink = el(c, 'inkPick');
  c.toggleColorPicker(ink, c.COLOR_TARGETS.ink);
  assert.equal(c.colorPickerOpen(), true);
  assert.equal(el(c, 'colorPicker').hidden, false);
  c.toggleColorPicker(ink, c.COLOR_TARGETS.ink);
  assert.equal(c.colorPickerOpen(), false);
  c.toggleColorPicker(ink, c.COLOR_TARGETS.ink);
  assert.equal(c.escapeAction(c.escapeState()), 'menu');
  c.pressEscape();
  assert.equal(c.colorPickerOpen(), false);
  assert.equal(c.selected().length, 1, 'the first Escape leaves the selection alone');
});
test('it stays on screen', () => {
  const c = view(), ink = el(c, 'inkPick');
  c.window.innerWidth = 1000; c.window.innerHeight = 400;
  c.openColorPicker(ink, c.COLOR_TARGETS.ink);
  const s = el(c, 'colorPicker').style;
  assert.ok(parseFloat(s.left) >= 8 && parseFloat(s.left) + 240 <= 1000 - 8, s.left);
  assert.ok(parseFloat(s.top) >= 8 && parseFloat(s.top) + 340 <= 400 - 8, s.top);
});
test('a drag in the square is one undo step and paints the text live', () => {
  const c = view();
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  const was = c.S.ink, steps = c.UNDO.length;
  c.cpApplyHsv({h:0, s:0.5, v:0.5}, true);
  assert.equal(c.S.ink, '#804040');
  c.cpApplyHsv({h:0, s:1, v:1}, true);
  c.cpApplyHsv({h:0, s:1, v:1}, false);
  assert.equal(c.S.ink, '#ff0000');
  assert.equal(c.UNDO.length, steps + 1);
  c.undo();
  assert.equal(c.S.ink, was);
  c.redo();
  assert.equal(c.S.ink, '#ff0000');
});
test('the hue stays when the colour goes grey, and a change from outside comes in', () => {
  const c = view();
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  c.cpApplyHsv({h:200, s:0, v:0.5}, false);
  assert.equal(c.CP.hsv.h, 200);
  c.syncColorsUI();
  assert.equal(c.CP.hsv.h, 200);
  c.undo();                                   /* the field shows the colour from before */
  c.syncColorsUI();
  assert.equal(c.CP.hex, c.S.ink);
});
test('the background picker has no opacity and no contrast boundary; the text picker has both', () => {
  const c = view();
  c.openColorPicker(el(c, 'bgPick'), c.COLOR_TARGETS.bg);
  assert.equal(el(c, 'cpAlpha').hidden, true);
  assert.equal(el(c, 'cpOpBox').hidden, true);
  assert.equal(el(c, 'cpContrast').style.display, 'none');
  c.cpApplyHex('#ffffff', false);
  assert.equal(c.S.bg, '#ffffff');
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  assert.equal(el(c, 'cpAlpha').hidden, false);
  assert.equal(el(c, 'cpContrast').style.display, '');
});
test('typed fields apply on change; a wrong value is put back', () => {
  const c = view();
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  el(c, 'cpHex').value = '00ff00'; c.cpFieldChanged(false);
  assert.equal(c.S.ink, '#00ff00');
  el(c, 'cpHex').value = 'zz'; c.cpFieldChanged(false);
  assert.equal(c.S.ink, '#00ff00');
  assert.equal(el(c, 'cpHex').value, '00FF00');
  c.CP.format = 'rgb'; c.drawColorPicker();
  assert.deepEqual([0, 1, 2].map(i => el(c, 'cpC' + i).value), ['0', '255', '0']);
  el(c, 'cpC0').value = '255'; c.cpFieldChanged(false);
  assert.equal(c.S.ink, '#ffff00');
});
test('the eyedropper is hidden where the browser has none', () => {
  const c = view();
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  assert.equal(el(c, 'cpDrop').hidden, true);
  c.window.EyeDropper = function(){};
  c.drawColorPicker();
  assert.equal(el(c, 'cpDrop').hidden, false);
  assert.equal(c.eyedropperHex('#AbCdEf'), '#abcdef');
  assert.equal(c.eyedropperHex('rgb(1, 2, 3)'), '#010203');
});
test('Mixed colours of several layers: the field says Mixed, one drag sets them all', () => {
  const c = view(); c.setSelection(['l1', 'b']);
  c.openColorPicker(el(c, 'inkPick'), c.COLOR_TARGETS.ink);
  assert.equal(c.CP.mixed, true);
  assert.equal(el(c, 'cpHex').placeholder, 'Mixed');
  c.cpApplyAlpha(0.5, true); c.cpApplyAlpha(0.5, false);
  c.cpApplyHsv({h:120, s:1, v:1}, false);
  assert.deepEqual(['l1', 'b'].map(u => [c.layerOpacity(u), u === c.S.layer ? c.S.ink : c.layerRecord(u).ink]),
                   [[0.5, '#00ff00'], [0.5, '#00ff00']]);
});
