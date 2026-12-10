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

const allCss = () => fs.readdirSync(path.join(root, 'css')).map(f => [f, css(f)]);
test('Inter comes from jsDelivr and leads the interface font stack', () => {
  assert.ok(/<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net\/npm\/@fontsource-variable\/inter@[0-9.]+\/index\.css">/.test(html));
  assert.ok(/--ui:\s*"Inter Variable"/.test(css('base.css')));
});
test('no stylesheet sets font-weight other than 400 or 500', () => {
  allCss().forEach(([f, s]) => [...s.matchAll(/font-weight:\s*([^;}\s]+)/g)].forEach(m =>
    assert.ok(m[1] === '400' || m[1] === '500', f+': '+m[0])));
});
test('no text-transform:uppercase and no tracked caps in the stylesheets', () => {
  allCss().forEach(([f, s]) => {
    assert.equal(/text-transform:\s*uppercase/.test(s), false, f);
    assert.equal(/letter-spacing:\s*\.[0-9]+em/.test(s), false, f);
  });
});
test('number inputs use tabular figures', () => {
  assert.ok(/\.num\s*\{[^}]*font-variant-numeric:\s*tabular-nums/.test(allCss().map(x => x[1]).join('\n')));
});
test('section titles are sentence case in index.html', () => {
  const titles = [...html.matchAll(/<h2[^>]*>([^<]+)</g)].map(m => m[1].trim());
  assert.ok(titles.length > 5);
  titles.forEach(t => assert.ok(/^[A-Z][a-z ]+$/.test(t), t));
});
test('no all-caps words in the interface text of index.html', () => {
  const body = html.split('<!-- icons:end -->')[1].replace(/<[^>]+>/g, ' ');
  const caps = (body.match(/\b[A-Z]{3,}\b/g) || []).filter(w => !['SVG','PNG','OFL','UFL'].includes(w));
  assert.deepEqual(caps, []);
});
