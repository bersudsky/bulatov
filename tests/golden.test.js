const test = require('node:test'), assert = require('node:assert/strict');
const {open, paths} = require('./golden-setup');
const {SAVES} = require('./fixtures/saves-v12');
const GOLDEN = require('./fixtures/golden-v12.json');

for(const name of Object.keys(SAVES)) test('today\'s save "' + name + '" exports as before', async () => {
  const got = paths(await open(SAVES[name]())), want = GOLDEN[name];
  assert.deepEqual(got.map(p => [p.fill, p.n.length]), want.map(p => [p.fill, p.n.length]));
  got.forEach((p, i) => p.n.forEach((v, j) =>
    assert.ok(Math.abs(v - want[i].n[j]) <= 0.02, name + ' path ' + i + ' #' + j + ': ' + v + ' vs ' + want[i].n[j])));
});
