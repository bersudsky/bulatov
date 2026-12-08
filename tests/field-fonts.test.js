const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');

test('a field font is a family button with a plus button, not a list (a list change cannot open the dialog)', () => {
  const c = load(['js/state.js','js/util.js','js/font-library.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js']);
  const html = c.fieldFontHTML({font:null});
  assert.ok(!html.includes('__load') && !html.includes('<select data-f="fontFamily"'));
  assert.match(html, /<button[^>]*data-act="fontmenu"/);
  assert.match(html, /<button[^>]*data-act="fontadd"/);
});
