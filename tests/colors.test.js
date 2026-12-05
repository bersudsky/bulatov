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
test('chrome palette follows the background and fills hollow points with it', () => {
  c.S.bg = '#ff0000';
  assert.equal(c.chrome().handleFill, '#ff0000');
});
