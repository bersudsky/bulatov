const test = require('node:test'), assert = require('node:assert/strict');
const {open, paths} = require('./golden-setup');
const {SAVES} = require('./fixtures/saves-v12');
const GOLDEN = require('./fixtures/golden-v12.json');

/* участники блока теперь стоят в списке подряд: свободный слой, лежавший между ними, уходит под
   блок. Буквы те же, меняется только очерёдность контуров */
const MOVED = {block:[1,0,2], planeMixed:[1,0,2]};
for(const name of Object.keys(SAVES)) test('today\'s save "' + name + '" exports as before', async () => {
  const got = paths(await open(SAVES[name]()));
  const want = MOVED[name] ? MOVED[name].map(i => GOLDEN[name][i]) : GOLDEN[name];
  assert.deepEqual(got.map(p => [p.fill, p.n.length]), want.map(p => [p.fill, p.n.length]));
  got.forEach((p, i) => p.n.forEach((v, j) =>
    assert.ok(Math.abs(v - want[i].n[j]) <= 0.02, name + ' path ' + i + ' #' + j + ': ' + v + ' vs ' + want[i].n[j])));
});
