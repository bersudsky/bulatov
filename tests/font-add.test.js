const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain, appFiles} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = appFiles();

function memoryStorage(){
  const m = new Map();
  return {m, getItem:k => m.has(k) ? m.get(k) : null, setItem:(k,v) => m.set(k,String(v)),
          removeItem:k => m.delete(k), key:i => [...m.keys()][i], get length(){ return m.size; }};
}
function setup(){
  const ls = memoryStorage();
  const c = load(FILES, {localStorage:ls, atob, btoa});
  c.opentype = {parse: buf => {
    const t = Buffer.from(buf).toString();
    if(t === 'broken') throw new Error('bad');
    const [family, style, weight, it] = t.split('|');
    return fakeFont(1000, 700, {family, style, weight:+weight, italic:it === 'i'});
  }};
  c.PRESETS = [];
  ['buildLineRows','refit','settle','render','refreshCapChips','drawOverlay'].forEach(n => c[n] = () => {});
  c.file = (name, text) => ({name, arrayBuffer: async () => new TextEncoder().encode(text).buffer});
  return {c, ls};
}

test('several files are added at once; the Regular one becomes the default font', async () => {
  const {c} = setup();
  const r = await c.addFontFiles([c.file('b.ttf','A|Bold|700|'), c.file('r.ttf','A|Regular|400|'), c.file('i.ttf','A|Italic|400|i')],
                                 {asDefault:true});
  assert.equal(c.LIB.length, 3);
  assert.equal(r.entries.length, 3);
  assert.equal(c.FONTS[c.DEFAULT_FONT_ID].style, 'Regular');
});
test('adding files from a field gives that field the Regular one and leaves the default alone', async () => {
  const {c} = setup();
  const def = await c.addFontFiles([c.file('d.ttf','D|Regular|400|')], {asDefault:true});
  const L = {text:'x', scale:100, font:null};
  c.S.lines = [L];
  let set = null; c.setLineFont = (i, id) => { set = [i, id]; };
  const r = await c.addFontFiles([c.file('b.ttf','F|Bold|700|'), c.file('r.ttf','F|Regular|400|')], {field:L});
  assert.equal(c.FONTS[set[1]].style, 'Regular');
  assert.equal(c.DEFAULT_FONT_ID, def.entries[0].id);
  assert.equal(c.LIB.length, 3);
});
test('with no default font yet, the first added files become it even from a plain add', async () => {
  const {c} = setup();
  await c.addFontFiles([c.file('r.ttf','A|Regular|400|')], {});
  assert.ok(c.DEFAULT_FONT_ID);
});
test('an unreadable file is reported and the others are still added', async () => {
  const {c} = setup();
  const r = await c.addFontFiles([c.file('bad.woff2','broken'), c.file('r.ttf','A|Regular|400|')], {asDefault:true});
  assert.deepEqual(plain(r.failed), ['bad.woff2']);
  assert.equal(r.entries.length, 1);
});
test('added fonts and the index are stored, so a reload finds them', async () => {
  const {c, ls} = setup();
  c.S.remember = true;
  await c.addFontFiles([c.file('r.ttf','A|Regular|400|')], {asDefault:true});
  assert.equal(JSON.parse(ls.m.get('typewarp:library')).length, 1);
  assert.equal([...ls.m.keys()].filter(k => k.startsWith('typewarp:font:')).length, 1);
  assert.ok(ls.m.get('typewarp:defaultFont'));
});

test('a family can be removed with all its styles, except the one holding the default font', async () => {
  const {c, ls} = setup();
  c.S.remember = true;
  await c.addFontFiles([c.file('a.ttf','Keep|Regular|400|')], {asDefault:true});
  await c.addFontFiles([c.file('1.ttf','Drop|Regular|400|'), c.file('2.ttf','Drop|Bold|700|')], {});
  assert.equal(await c.removeFamily('keep'), false);
  assert.equal(await c.removeFamily('drop'), true);
  assert.deepEqual(plain(c.LIB.map(m => m.family)), ['Keep']);
  assert.equal(Object.keys(c.FONTS).length, 1);
  assert.equal([...ls.m.keys()].filter(k => k.startsWith('typewarp:font:')).length, 1);
  assert.equal(JSON.parse(ls.m.get('typewarp:library')).length, 1);
});
test('the font menu gives library families a trash button, except the default, and a used one asks twice', async () => {
  const {c} = setup();
  await c.addFontFiles([c.file('a.ttf','Aa|Regular|400|'), c.file('c.ttf','Bb|Regular|400|')], {asDefault:true});
  const html = armed => c.fontMenuHTML({families:c.allFamilies(), libKeys:c.LIB.map(m => c.familyKey(m.family)),
    current:null, query:'', defaultKey:'aa', armed});
  assert.ok(!html(null).includes('data-rm="aa"'));
  assert.ok(html(null).includes('data-rm="bb"'));
  assert.ok(html('bb').includes('>Remove?<'));
  assert.ok(!html(null).includes('>Remove?<'));
});
test('fonts added from the Text group of several layers or a block go to them, not to the default font', async () => {
  const {c} = setup();
  const def = await c.addFontFiles([c.file('d.ttf','D|Regular|400|')], {asDefault:true});
  c.S.lines = [{text:'x', scale:100, font:null}];
  c.fontRowMany = true;
  assert.equal(c.fontAddTarget(), 'selection');
  let got = null; c.setSelectionFont = id => { got = id; };
  await c.addFieldFonts(c.fontAddTarget(), [c.file('b.ttf','F|Bold|700|'), c.file('r.ttf','F|Regular|400|')]);
  assert.equal(c.FONTS[got].style, 'Regular');
  assert.equal(c.DEFAULT_FONT_ID, def.entries[0].id);
  c.fontRowMany = false;
  assert.equal(c.fontAddTarget(), c.S.lines[0]);
});
