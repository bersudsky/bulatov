const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const c = load(['js/state.js','js/util.js','js/colors.js']);

test('normalizeHex accepts 3 and 6 digits, with or without #', () => {
  assert.equal(c.normalizeHex('F4F3EF'), '#f4f3ef');
  assert.equal(c.normalizeHex(' #abc '), '#aabbcc');
  assert.equal(c.normalizeHex('zzz'), null);
  assert.equal(c.normalizeHex('#abcd'), null);
});
test('isLightColor tells light backgrounds from dark ones', () => {
  assert.equal(c.isLightColor('#f2f1ec'), true);
  assert.equal(c.isLightColor('#16161a'), false);
});
test('chrome() gives the ruler, handle, guide and label tokens without a stylesheet', () => {
  const p = c.chrome();
  assert.equal(p.rulerBg, '#FAFAFA');
  assert.equal(p.rulerLine, '#D1D1D6');
  assert.equal(p.rulerText, '#8E8E93');
  assert.equal(p.handle, '#0A66FF');
  assert.equal(p.handleFill, '#FFFFFF');
  assert.equal(p.guide, '#E0218A');
  assert.equal(p.labelBg, '#0A66FF');
  assert.equal(p.onAccent, '#FFFFFF');
  assert.equal(p.box, '#5B9BFF');
});
test('chrome().light still follows the background', () => {
  c.S.bg = '#ffffff'; assert.equal(c.chrome().light, true);
  c.S.bg = '#000000'; assert.equal(c.chrome().light, false);
});
test('chrome() reads a token from the stylesheet when there is one', () => {
  const k = require('./load').load(['js/state.js','js/colors.js'], {
    getComputedStyle: () => ({getPropertyValue: n => n === '--handle' ? ' #123456 ' : ''})
  });
  assert.equal(k.chrome().handle, '#123456');
});
