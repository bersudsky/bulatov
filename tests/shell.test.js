const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {load} = require('./load');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = f => fs.readFileSync(path.join(root, 'css', f), 'utf8');

test('index.html has a left panel with two tabs and an inspector', () => {
  ['leftPanel','tabs','tabLayers','tabStates','inspector','inspBar','inspBody','inspExport'].forEach(id =>
    assert.ok(html.includes('id="'+id+'"'), id));
  assert.equal(/data-tab="fonts"|>Fonts</.test(html.split('<main')[0]), false);
  assert.ok(html.indexOf('id="leftPanel"') < html.indexOf('<main class="stage"'));
  assert.ok(html.indexOf('<main class="stage"') < html.indexOf('id="inspector"'));
});
test('both panels take their width from --panel-w', () => {
  assert.ok(/\.panel\s*\{[^}]*width:\s*var\(--panel-w\)/.test(css('panel.css')));
  assert.equal(/344px/.test(css('panel.css')), false);
});
test('setTab shows one tab body and hides the other', () => {
  const c = load(['js/tabs.js']);
  const el = id => c.document.getElementById(id);
  c.setTab('states');
  assert.equal(c.currentTab(), 'states');
  assert.equal(el('tabStates').hidden, false);
  assert.equal(el('tabLayers').hidden, true);
  assert.equal(el('leftFoot').hidden, false);
  c.setTab('layers');
  assert.equal(el('tabStates').hidden, true);
  assert.equal(el('leftFoot').hidden, true);
});
test('setTab ignores a tab that does not exist', () => {
  const c = load(['js/tabs.js']);
  c.setTab('fonts');
  assert.equal(c.currentTab(), 'layers');
});
