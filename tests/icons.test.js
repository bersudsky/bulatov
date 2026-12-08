const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {load} = require('./load');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const jsFiles = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js'));
const symbols = [...html.matchAll(/<symbol id="i-([a-z0-9-]+)"/g)].map(m => m[1]);

test('every icon the markup and scripts use has a symbol in the sprite', () => {
  const used = new Set([...html.matchAll(/href="#i-([a-z0-9-]+)"/g)].map(m => m[1]));
  jsFiles.forEach(f => {
    const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
    [...src.matchAll(/\bicon\('([a-z0-9-]+)'/g)].forEach(m => used.add(m[1]));
  });
  const missing = [...used].filter(n => !symbols.includes(n));
  assert.deepEqual(missing, []);
});
test('icon() returns a use of the symbol with the class', () => {
  const c = load(['js/icons.js']);
  const s = c.icon('eye', 'x');
  assert.ok(s.includes('href="#i-eye"'));
  assert.ok(s.includes('class="ico x"'));
  assert.ok(c.icon('eye').includes('class="ico"'));
});
test('names in tools/icons.json equal the symbols of the sprite', () => {
  const names = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'tools/icons.json'), 'utf8'))).sort();
  assert.deepEqual(names, symbols.slice().sort());
});
test('the sprite carries the Lucide licence line', () => {
  assert.ok(html.includes('Lucide icons, ISC licence'));
});
