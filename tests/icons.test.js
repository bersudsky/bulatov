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
const css = f => fs.readFileSync(path.join(root, 'css', f), 'utf8');
test('sprite strokes are 1.25: 16px in panels, 18px on the island', () => {
  assert.ok(/\.ico\s*\{[^}]*stroke-width:\s*1\.25/.test(css('base.css')));
  assert.ok(/\.ico\s*\{[^}]*width:\s*var\(--icon-size\)/.test(css('base.css')));
  assert.ok(/\.nav \.ico\s*\{[^}]*width:\s*var\(--icon-nav\)/.test(css('base.css')));
  assert.equal(/stroke-width/.test(html.split('<!-- icons:start -->')[1].split('<!-- icons:end -->')[0]), false, 'no symbol sets its own stroke');
});
test('split view and duplicate use different symbols', () => {
  const split = html.match(/id="btnPlane"[^>]*>.*?href="#i-([a-z0-9-]+)"/)[1];
  const dup = fs.readFileSync(path.join(root, 'js/layers-panel.js'), 'utf8').match(/data-act="dup".*?icon\('([a-z0-9-]+)'\)/)[1];
  assert.notEqual(split, dup);
  assert.equal(split, 'split');
  assert.equal(dup, 'duplicate');
  assert.notEqual(dup, 'copy', 'Copy SVG keeps copy');
});

test('Converge, Group and the block alignment icons keep their own drawing size', () => {
  const box = n => html.match(new RegExp('<symbol id="i-'+n+'" viewBox="([^"]+)"'))[1];
  assert.equal(box('converge'), '0 0 18 18');
  assert.equal(box('group'), '0 0 18 18');
  ['left', 'center', 'right'].forEach(a => assert.equal(box('block-'+a), '0 0 16 16'));
  assert.equal(box('eye'), '0 0 24 24', 'Lucide icons stay on the 24 grid');
});
