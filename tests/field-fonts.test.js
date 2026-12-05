const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');

test('loading a file is a button, not a list option (a list change cannot open the dialog)', () => {
  const c = load(['js/state.js','js/util.js','js/font-library.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js']);
  const html = c.fieldFontHTML({font:null});
  assert.ok(!html.includes('__load'));
  assert.match(html, /<button[^>]*data-act="loadfont"[^>]*>Load<\/button>/);
});
