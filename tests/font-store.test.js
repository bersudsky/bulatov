const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');

function memoryStorage(init){
  const m = new Map(Object.entries(init||{}));
  return {m, getItem:k => m.has(k) ? m.get(k) : null, setItem:(k,v) => m.set(k,String(v)),
          removeItem:k => m.delete(k), key:i => [...m.keys()][i], get length(){ return m.size; }};
}
const LEGACY = JSON.stringify({name:'old.ttf', size:3, b64:Buffer.from('abc').toString('base64')});
function setup(init){
  const ls = memoryStorage(init);
  const c = load(['js/state.js','js/font-library.js','js/storage.js','js/font-store.js'],
                 {localStorage:ls, atob, btoa});
  return {c, ls};
}

test('unusedFontIds keeps fonts used by fields, states, set variants and the default', () => {
  const {c} = setup();
  const unused = c.unusedFontIds(['a','b','c','d','e'], [{font:'a'}],
    [{state:{lines:[{font:'b'}]}}, {items:[{state:{lines:[{font:'c'}]}}]}], 'd');
  assert.deepEqual(plain(unused), ['e']);
});
for(const [label, put] of [['returns false', async () => false],
                           ['rejects', async () => { throw new Error('quota'); }]]){
  test('legacy font is kept when the new write ' + label, async () => {
    const {c, ls} = setup({'typewarp:font':LEGACY});
    c.fontStore.put = put;
    const rec = await c.migrateLegacyFont();
    assert.equal(ls.m.has('typewarp:font'), true);
    assert.equal(rec.name, 'old.ttf');          /* всё равно пригоден в этой сессии */
  });
}
test('legacy font moves to the new store and becomes the default', async () => {
  const {c, ls} = setup({'typewarp:font':LEGACY});
  let written;
  c.fontStore.put = async r => { written = r; return true; };
  await c.migrateLegacyFont();
  assert.equal(ls.m.has('typewarp:font'), false);
  assert.equal(ls.m.get('typewarp:defaultFont'), written.id);
});
test('without IndexedDB the font goes to the old storage and survives reload', async () => {
  const {c} = setup();
  const buf = new TextEncoder().encode('abc').buffer;
  assert.equal(await c.fontStore.put({id:'x', name:'n', size:3, buf}), true);
  assert.deepEqual(plain(await c.fontStore.ids()), ['x']);
  assert.equal((await c.fontStore.get('x')).name, 'n');
});

function bootable(){
  const {c} = setup();
  const removed = [];
  c.PRESETS = [];
  ['refreshCapChips','buildLineRows','showFontCard','refit','render'].forEach(n => c[n] = () => {});
  c.fontStore.ids = async () => ['orphan'];
  c.fontStore.get = async () => null;
  c.fontStore.remove = async id => { removed.push(id); };
  return {c, removed};
}
test('cleanup removes orphans after both reads succeed', async () => {
  const {c, removed} = bootable();
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(removed, ['orphan']);
});
for(const [label, a, b] of [['settings',false,true], ['states',true,false]]){
  test('cleanup is skipped when ' + label + ' could not be read', async () => {
    const {c, removed} = bootable();
    await c.bootFonts(Promise.resolve(a), Promise.resolve(b));
    assert.deepEqual(removed, []);
  });
}
test('cleanup is skipped when the default font pointer could not be read', async () => {
  const {c, removed} = bootable();
  c.fontStore.getDefault = async () => { throw new Error('read'); };
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(removed, []);
});

function fakeDB(){
  const m = new Map();
  return {m, transaction(){
    const tx = {};
    const done = result => { setTimeout(() => tx.oncomplete(), 0); return {result}; };
    tx.objectStore = () => ({
      put:r => { m.set(r.id, r); return done(r.id); }, get:id => done(m.get(id)),
      getAllKeys:() => done([...m.keys()]), delete:id => { m.delete(id); return done(); }});
    return tx;
  }};
}
test('a font left in the old storage is still found and removed once IndexedDB works again', async () => {
  const {c, ls} = setup();
  const buf = new TextEncoder().encode('abc').buffer;
  await c.fontStore.put({id:'x', name:'n', size:3, buf});          /* IndexedDB ещё нет */
  c.idbPromise = Promise.resolve(fakeDB());
  assert.equal((await c.fontStore.get('x')).name, 'n');
  assert.deepEqual(plain(await c.fontStore.ids()), ['x']);
  await c.fontStore.clear();
  assert.equal(ls.m.has('typewarp:font:x'), false);
});

for(const [label, a, b] of [['settings',false,true], ['states',true,false]]){
  test('after ' + label + ' failed to load once, later starts do not delete fonts either', async () => {
    const {c, removed} = bootable();
    await c.bootFonts(Promise.resolve(a), Promise.resolve(b));
    await c.bootFonts(Promise.resolve(true), Promise.resolve(true));   /* следующий запуск */
    assert.deepEqual(removed, []);
  });
}
test('Clear lifts the cleanup hold', async () => {
  const {c, ls} = setup();
  const {c:b, removed} = bootable();
  await b.bootFonts(Promise.resolve(false), Promise.resolve(true));
  await b.fontStore.clear(); removed.length = 0;
  await b.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(removed, ['orphan']);
});
test('inside a Claude artifact fonts stay in window.storage even if IndexedDB opens', async () => {
  const m = new Map();
  const storage = {get:async k => m.has(k) ? {value:m.get(k)} : null, set:async (k,v) => { m.set(k,v); },
    delete:async k => { m.delete(k); }, list:async p => ({keys:[...m.keys()].filter(k => k.startsWith(p))})};
  let opened = false;
  const c = load(['js/state.js','js/font-library.js','js/storage.js','js/font-store.js'],
    {storage, atob, btoa, indexedDB:{open(){ opened = true; return {}; }}});
  const ok = await Promise.race([
    c.fontStore.put({id:'x', name:'n', size:3, buf:new TextEncoder().encode('abc').buffer}),
    new Promise(r => setTimeout(() => r('hung'), 300))]);
  assert.equal(ok, true);
  assert.equal(opened, false);
  assert.equal(m.has('typewarp:font:x'), true);
});
