/* Saved work is never lost: failed loads, Remember, Clear, a full storage, tab closing. */
const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const {SAVES} = require('./fixtures/saves-v12');
const wait = ms => new Promise(r => setTimeout(r, ms));

function memoryStorage(init){
  const m = new Map(Object.entries(init || {}));
  const ls = {m, refuse: () => false,
    getItem: k => m.has(k) ? m.get(k) : null,
    setItem: (k, v) => { if(ls.refuse(k)) throw new Error('quota'); m.set(k, String(v)); },
    removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length(){ return m.size; }};
  return ls;
}
function app(init){
  const ls = memoryStorage(init);
  const c = setup({localStorage: ls, atob, btoa});
  c.renderFontsPanel = () => {};
  return {c, ls};
}
const save = () => { const s = SAVES.plain(); s.remember = true; return JSON.stringify(s); };
const stored = (ls, k) => ls.m.has(k) ? JSON.parse(ls.m.get(k)) : null;

test('a save that cannot be parsed is set aside before anything is written over it', async () => {
  const {c, ls} = app({'typewarp:state2': '{"v":13,"layers":[{'});
  const layers = c.S.layers.length;
  assert.equal(await c.restore(), false);
  assert.equal(ls.m.get('typewarp:state2.unreadable'), '{"v":13,"layers":[{');
  assert.equal(c.S.layers.length, layers);
  c.scheduleSave(); await wait(800);
  assert.equal(stored(ls, 'typewarp:state2').v, 14);
  assert.equal(ls.m.get('typewarp:state2.unreadable'), '{"v":13,"layers":[{');
});
test('when the copy cannot be made, the unreadable save is not overwritten', async () => {
  const {c, ls} = app({'typewarp:state2': '{broken'});
  ls.refuse = k => k.indexOf('unreadable') >= 0;
  await c.restore();
  c.scheduleSave(); await wait(800);
  assert.equal(ls.m.get('typewarp:state2'), '{broken');
});
test('a second unreadable save does not replace the first copy', async () => {
  const {c, ls} = app({'typewarp:state2': '{two', 'typewarp:state2.unreadable': '{one'});
  await c.restore();
  assert.equal(ls.m.get('typewarp:state2.unreadable'), '{one');
  assert.equal(ls.m.get('typewarp:state2.unreadable2'), '{two');
});
test('one bad layer record is skipped, the others load, and the original is kept', async () => {
  const bad = SAVES.plain(); bad.remember = true; bad.layers.splice(1, 0, null);
  const raw = JSON.stringify(bad);
  const {c, ls} = app({'typewarp:state2': raw});
  assert.equal(await c.restore(), true);
  assert.equal(c.S.layers.length, bad.layers.length - 1);
  assert.equal(ls.m.get('typewarp:state2.unreadable'), raw);
});

test('with Remember off nothing is written, and what was stored stays', async () => {
  const {c, ls} = app({'typewarp:state2': save()});
  await c.restore();
  c.setRemember(false);
  const kept = ls.m.get('typewarp:state2');
  c.S.size = 321; c.scheduleSave(); await wait(800);
  assert.equal(ls.m.get('typewarp:state2'), kept);
});
test('Remember off survives a reload: the work opens and is still not written', async () => {
  const first = app({'typewarp:state2': save()});
  await first.c.restore(); first.c.setRemember(false); await wait(10);
  const {c, ls} = app(Object.fromEntries(first.ls.m));
  await c.restore();
  assert.equal(c.S.remember, false);
  assert.equal(c.S.layers.length, 2);
  const kept = ls.m.get('typewarp:state2');
  c.S.size = 321; c.scheduleSave(); await wait(800);
  assert.equal(ls.m.get('typewarp:state2'), kept);
  c.setRemember(true); await wait(800);
  assert.equal(stored(ls, 'typewarp:state2').size, 321);
  assert.equal(ls.m.has('typewarp:paused'), false);
});
test('unticking Remember keeps the font files', async () => {
  const {c} = app();
  await c.restore();
  await c.fontStore.put({id: 'x', name: 'n', size: 1, buf: new Uint8Array([1]).buffer});
  c.setRemember(false); await wait(10);
  assert.deepEqual(plain(await c.fontStore.ids()), ['x']);
});

test('Clear acts on the second press only', async () => {
  const {c, ls} = app({'typewarp:state2': save()});
  await c.restore();
  assert.equal(c.pressClear(), 'armed');
  assert.equal(stored(ls, 'typewarp:state2').layers.length, 2);
  assert.equal(c.pressClear(), 'cleared');
  assert.equal(stored(ls, 'typewarp:state2').cleared, true);
});
test('after Clear the old version\'s save is still there and does not come back', async () => {
  const old = JSON.stringify(SAVES.plain());
  const first = app({'typewarp:state': old});
  await first.c.restore();
  first.c.forgetAll(); await wait(10);
  assert.equal(first.ls.m.get('typewarp:state'), old);
  const {c} = app(Object.fromEntries(first.ls.m));
  assert.equal(await c.restore(), true);
  assert.equal(c.S.layers.length, 1);
});

test('a full storage is reported', async () => {
  const {c, ls} = app();
  await c.restore();
  ls.refuse = k => k === 'typewarp:state2';
  c.scheduleSave(); await wait(800);
  assert.match(c.memInfo.innerHTML, /not being saved/);
});
test('a pending save is written at once when the page goes away', async () => {
  const {c, ls} = app();
  await c.restore();
  c.S.size = 222; c.scheduleSave(); c.flushSave();
  assert.equal(stored(ls, 'typewarp:state2').size, 222);
});

const state = text => ({lines: [{text, scale: 100, gap: 100}], main: 0});
const list = () => JSON.stringify([{name: 'good', state: state('A')}, {name: 'bad', state: {layers: [null]}},
                                   {name: 'also good', state: state('B')}]);
test('one unreadable State does not take the others with it, and is written back', async () => {
  const {c, ls} = app({'typewarp:presets2': list()});
  assert.equal(await c.loadPresets(), true);
  assert.deepEqual(plain(c.PRESETS.map(p => p.name)), ['good', 'also good']);
  c.removePreset(0);
  assert.deepEqual(stored(ls, 'typewarp:presets2').map(p => p.name), ['also good', 'bad']);
  assert.deepEqual(stored(ls, 'typewarp:presets2')[1].state, {layers: [null]});
});
test('an unreadable States list is set aside before a new one is written', async () => {
  const {c, ls} = app({'typewarp:presets2': '[{"name":'});
  assert.equal(await c.loadPresets(), false);
  assert.equal(ls.m.get('typewarp:presets2.unreadable'), '[{"name":');
  c.persistPresets();
  assert.equal(ls.m.get('typewarp:presets2'), '[]');
});
test('when the States list cannot be copied aside, it is never written over', async () => {
  const {c, ls} = app({'typewarp:presets2': '[{"name":'});
  ls.refuse = k => k.indexOf('unreadable') >= 0;
  await c.loadPresets();
  c.persistPresets();
  assert.equal(ls.m.get('typewarp:presets2'), '[{"name":');
});

test('Reset all settings can be undone', () => {
  const c = two(setup());
  c.S.mode = 'mesh'; c.S.h.c00 = [0.1, -0.2]; c.S.bg = '#123456'; c.recompute();
  c.resetAllSettings();
  assert.notEqual(c.S.bg, '#123456');
  c.undo();
  assert.equal(c.S.bg, '#123456');
  assert.deepEqual(plain(c.S.h.c00), [0.1, -0.2]);
});

test('turning Remember back on writes the default font\'s axes', async () => {
  const {c, ls} = app();
  await c.restore();
  c.setDefaultAxes({wght: 700});
  c.DEFAULT_AXES = {wght: 700};
  c.persistAllFonts(); await wait(10);
  assert.deepEqual(stored(ls, 'typewarp:defaultAxes'), {wght: 700});
});
test('a font that cannot be read just now stays in the library', async () => {
  const {c} = app();
  c.LIB = [{id: 'gone', name: 'y', family: 'Solo', style: 'Thin', weight: 100, italic: false, size: 3}];
  c.fontStore.get = async () => { throw new Error('busy'); };
  assert.equal(await c.ensureFont('gone'), null);
  assert.equal(c.LIB.length, 1);
});
test('fonts left in the old storage move to IndexedDB, and only after the copy reads back', async () => {
  const {c, ls} = app();
  const buf = new TextEncoder().encode('abc').buffer;
  await c.fontStore.put({id: 'x', name: 'n', size: 3, buf});
  const m = new Map();
  c.idbPromise = Promise.resolve({transaction(){
    const tx = {}, done = result => { setTimeout(() => tx.oncomplete(), 0); return {result}; };
    tx.objectStore = () => ({put: r => { m.set(r.id, r); return done(r.id); }, get: id => done(m.get(id)),
      getAllKeys: () => done([...m.keys()]), delete: id => { m.delete(id); return done(); }});
    return tx;
  }});
  await c.fontStore.adoptOld();
  assert.equal(m.get('x').name, 'n');
  assert.equal(ls.m.has('typewarp:font:x'), false);
});

function artifact(init, failing){
  const m = new Map(Object.entries(init));
  return {m, get: async k => { if(failing.includes(k) || !m.has(k)) throw new Error('no'); return {value: m.get(k)}; },
    set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); },
    list: async p => ({keys: [...m.keys()].filter(k => k.startsWith(p))})};
}
test('in an artifact a failed read of the new save is not answered with the old one', async () => {
  const store = artifact({'typewarp:state2': 'x', 'typewarp:state': save()}, ['typewarp:state2']);
  const c = setup({storage: store});
  assert.equal(await c.restore(), false);
  c.scheduleSave(); await wait(800);
  assert.equal(store.m.get('typewarp:state2'), 'x');
});
test('in an artifact with nothing saved yet, saving works', async () => {
  const store = artifact({}, []);
  const c = setup({storage: store});
  assert.equal(await c.restore(), true);
  c.scheduleSave(); await wait(800);
  assert.equal(store.m.has('typewarp:state2'), true);
});

test('the never-drawn TYPE WARP layer of older versions is emptied; anything else is left alone', () => {
  const {c} = app({});
  c.S.lines[0].text = 'TYPE WARP';
  assert.equal(c.dropPlaceholder(), true);
  assert.equal(c.S.lines[0].text, '');
  assert.equal(c.cleanCanvas(), true);
  c.S.lines[0].text = 'My words';
  assert.equal(c.dropPlaceholder(), false);
  assert.equal(c.S.lines[0].text, 'My words');
});
