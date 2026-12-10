const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const FILES = ['js/state.js','js/util.js','js/font-library.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js','js/font-menu.js'];

const families = [{key:'ab sans', family:'Ab Sans'}, {key:'гротеск', family:'Гротеск'}, {key:'zed', family:'Zed "Q" <i>'}];
function html(extra){
  const c = load(FILES);
  return c.fontMenuHTML(Object.assign({families, libKeys:['zed'], current:'zed', query:''}, extra));
}
const rows = h => [...h.matchAll(/data-value="([^"]*)"/g)].map(m => m[1]);

test('library families come first under their heading, installed ones under theirs', () => {
  const h = html({extra:[{value:'', label:'Default font'}]});
  assert.deepEqual(rows(h), ['', 'zed', 'ab sans', 'гротеск']);
  assert.ok(h.indexOf('>Library<') < h.indexOf('data-value="zed"'));
  assert.ok(h.indexOf('>Installed<') > h.indexOf('data-value="zed"'));
  assert.ok(h.indexOf('>Installed<') < h.indexOf('data-value="ab sans"'));
});
test('a heading with nothing under it is not shown', () => {
  assert.ok(!html({libKeys:[]}).includes('>Library<'));
  assert.ok(!html({libKeys:['zed','ab sans','гротеск']}).includes('>Installed<'));
});
test('search ignores case and outer spaces, and finds Cyrillic names', () => {
  assert.deepEqual(rows(html({query:'  SANS '})), ['ab sans']);
  assert.deepEqual(rows(html({query:'ГРОТ'})), ['гротеск']);
  assert.deepEqual(rows(html({query:'default', extra:[{value:'', label:'Default font'}]})), ['']);
  assert.match(html({query:'nothing like it'}), /No fonts found/);
});
test('the current family is marked, names are escaped', () => {
  const h = html({});
  assert.match(h, /class="row fm-row on"[^>]*aria-selected="true"[^>]*data-value="zed"/);
  assert.ok(h.includes('Zed &quot;Q&quot; &lt;i>'));
});
