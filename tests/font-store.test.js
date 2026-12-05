const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');

function memoryStorage(init){
  const m = new Map(Object.entries(init||{}));
  return {m, getItem:k => m.has(k) ? m.get(k) : null, setItem:(k,v) => m.set(k,String(v)),
          removeItem:k => m.delete(k), key:i => [...m.keys()][i], get length(){ return m.size; }};
}
const LEGACY = JSON.stringify({name:'old.ttf', size:3, b64:Buffer.from('abc').toString('base64')});
function setup(init){
  const ls = memoryStorage(init);
  const c = load(['js/state.js','js/util.js','js/layers.js','js/undo.js','js/bend.js','js/editor.js','js/font-library.js','js/metrics.js','js/block-math.js','js/carry-over.js','js/storage.js','js/font-store.js'],
                 {localStorage:ls, atob, btoa});
  c.opentype = {parse: buf => {
    const [family, style, weight] = Buffer.from(buf).toString().split('|');
    return fakeFont(1000, 700, {family, style, weight:+weight});
  }};
  return {c, ls};
}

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

test('inside a Claude artifact fonts stay in window.storage even if IndexedDB opens', async () => {
  const m = new Map();
  const storage = {get:async k => m.has(k) ? {value:m.get(k)} : null, set:async (k,v) => { m.set(k,v); },
    delete:async k => { m.delete(k); }, list:async p => ({keys:[...m.keys()].filter(k => k.startsWith(p))})};
  let opened = false;
  const c = load(['js/state.js','js/util.js','js/layers.js','js/undo.js','js/bend.js','js/editor.js','js/font-library.js','js/block-math.js','js/carry-over.js','js/storage.js','js/font-store.js'],
    {storage, atob, btoa, indexedDB:{open(){ opened = true; return {}; }}});
  const ok = await Promise.race([
    c.fontStore.put({id:'x', name:'n', size:3, buf:new TextEncoder().encode('abc').buffer}),
    new Promise(r => setTimeout(() => r('hung'), 300))]);
  assert.equal(ok, true);
  assert.equal(opened, false);
  assert.equal(m.has('typewarp:font:x'), true);
});

const bytes = text => new TextEncoder().encode(text).buffer;
function booting(extra){
  const {c, ls} = setup(extra);
  const removed = [];
  c.PRESETS = [];
  ['refreshCapChips','buildLineRows','showFontCard','refit','settle','render','renderFontsPanel'].forEach(n => c[n] = () => {});
  const orig = c.fontStore.remove;
  c.fontStore.remove = async id => { removed.push(id); return orig.call(c.fontStore, id); };
  return {c, ls, removed};
}
test('fonts are never deleted at startup, used or not', async () => {
  const {c, removed} = booting();
  await c.fontStore.put({id:'orphan', name:'n', size:3, buf:bytes('Solo|Regular|400')});
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(removed, []);
  assert.deepEqual(plain(await c.fontStore.ids()), ['orphan']);
});
test('stored fonts missing from the index join the library and the index is saved', async () => {
  const {c, ls} = booting();
  await c.fontStore.put({id:'old', name:'n', size:3, buf:bytes('Solo|Bold|700')});
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(plain(c.LIB.map(m => [m.family, m.style])), [['Solo','Bold']]);
  assert.equal(JSON.parse(ls.m.get('typewarp:library'))[0].family, 'Solo');
});
test('the index is read at startup without parsing fonts nobody needs yet', async () => {
  const meta = [{id:'f1', name:'Solo Bold', family:'Solo', style:'Bold', weight:700, italic:false, size:3, axes:[], instances:[], v:2}];
  const {c} = booting({'typewarp:library':JSON.stringify(meta)});
  await c.fontStore.put({id:'f1', name:'n', size:3, buf:bytes('Solo|Bold|700')});
  let parsed = 0; const parse = c.opentype.parse; c.opentype.parse = b => { parsed++; return parse(b); };
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.equal(c.LIB.length, 1);
  assert.equal(parsed, 0);
});
test('a failed index read leaves the saved index alone', async () => {
  const {c, ls} = booting({'typewarp:library':'{broken'});
  await c.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.equal(ls.m.get('typewarp:library'), '{broken');
});
test('a library font is parsed from storage when picked, and forgotten when its file is gone', async () => {
  const {c} = booting();
  const id = c.fontId(bytes('Solo|Bold|700'));
  c.LIB = [{id, name:'x', family:'Solo', style:'Bold', weight:700, italic:false, size:3},
           {id:'gone', name:'y', family:'Solo', style:'Thin', weight:100, italic:false, size:3}];
  await c.fontStore.put({id, name:'n', size:3, buf:bytes('Solo|Bold|700')});
  const e = await c.ensureFont(id);
  assert.equal(e.style, 'Bold');
  assert.equal(await c.ensureFont('gone'), null);
  assert.deepEqual(plain(c.LIB.map(m => m.id)), [id]);
});
test('Clear removes the library index with the fonts', async () => {
  const {c, ls} = booting({'typewarp:library':'[]'});
  await c.fontStore.clear();
  assert.equal(ls.m.has('typewarp:library'), false);
});
test('turning Remember back on writes every font that is in the library, not only the used ones', async () => {
  const {c} = booting();
  const stored = [];
  c.fontStore.put = async r => { stored.push(r.id); return true; };
  const a = c.registerFont(bytes('A|Regular|400'), 'a'), b = c.registerFont(bytes('B|Regular|400'), 'b');
  c.FONT_BYTES[a.id] = {buf:bytes('A|Regular|400')}; c.FONT_BYTES[b.id] = {buf:bytes('B|Regular|400')};
  c.S.remember = true; c.setDefaultFont(a.id);
  c.persistAllFonts();
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(stored.sort(), [a.id, b.id].sort());
});
