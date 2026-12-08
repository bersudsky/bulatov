const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont, variableFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js'];

const AXES = [{tag:'wght', name:'Weight', min:100, def:400, max:900}];
const INSTANCES = [{name:'Light', coords:{wght:300}}, {name:'Regular', coords:{wght:400}}, {name:'Extra Bold', coords:{wght:800}}];
/* содержимое файла описывает шрифт: «Семейство|Начертание|вес»; VAR — вариативный, BLANK — без контуров */
function parse(buf){
  const t = Buffer.from(buf).toString();
  if(t === 'junk') throw new Error('not a font');
  const [family, style, weight] = t.split('|');
  const f = t.startsWith('VAR') ? variableFont({family:'Flex', style:'Regular', weight:400}, {axes:AXES, instances:INSTANCES})
                                : fakeFont(1000, 700, {family, style, weight:+weight || 400});
  const commands = t.startsWith('BLANK') ? [] : [{type:'M', x:0, y:0}];
  f.glyphs = {length:3, get:() => ({path:{commands}, getBoundingBox:() => ({x1:0, y1:0, x2:500, y2:700})})};
  return f;
}
const bytes = t => new TextEncoder().encode(t).buffer;
function face(family, style, content, size){
  const buf = bytes(content === undefined ? family+'|'+style : content);
  return {family, style, fullName:family+' '+style, postscriptName:(family+'-'+style).replace(/ /g, ''),
          blob: async () => ({size: size || buf.byteLength, arrayBuffer: async () => buf})};
}
function setup(faces, state){
  const said = [], stored = [];
  const c = load(FILES.concat('js/local-fonts.js'), {
    memSay: t => said.push(t), kb: n => n+' B', STORE:{}, saveLibrary: async () => true,
    storeFont: async e => { stored.push(e.id); return true; },
    renderFontsPanel(){}, refreshStyleRows(){}, refreshFontMenu(){},
    navigator: {permissions:{query: async () => ({state: state || 'granted'})}},
    queryLocalFonts: async () => faces || []
  });
  c.opentype = {parse};
  c.add = t => c.registerFont(bytes(t), 'file.ttf');
  c.said = said; c.stored = stored;
  return c;
}
const labels = f => plain(f.styles.map(s => s.label));
const family = (c, name) => c.allFamilies().filter(f => f.family === name)[0];

/* ---------- починка cmap ---------- */
/* минимальный sfnt с одной таблицей cmap; records — [platform, encoding, format] */
function sfnt(records){
  const head = 12 + 16, table = 4 + records.length*8 + records.length*2;
  const buf = new ArrayBuffer(head + table), v = new DataView(buf);
  v.setUint32(0, 0x00010000); v.setUint16(4, 1);
  [...'cmap'].forEach((ch, i) => v.setUint8(12+i, ch.charCodeAt(0)));
  v.setUint32(20, head); v.setUint32(24, table);
  v.setUint16(head+2, records.length);
  records.forEach(([p, e, f], i) => {
    const at = head + 4 + i*8, sub = 4 + records.length*8 + i*2;
    v.setUint16(at, p); v.setUint16(at+2, e); v.setUint32(at+4, sub); v.setUint16(head+sub, f);
  });
  return buf;
}
function records(buf){
  const v = new DataView(buf), o = v.getUint32(20), out = [];
  for(let i=0;i<v.getUint16(o+2);i++){ const at = o+4+i*8; out.push([v.getUint16(at), v.getUint16(at+2), v.getUint16(o+v.getUint32(at+4))]); }
  return out;
}
test('cmap records the reader cannot take are dropped, the rest stay; the original is untouched', () => {
  const c = setup();
  const buf = sfnt([[0,3,4], [1,0,6], [3,10,12], [1,0,0]]);
  assert.deepEqual(records(c.readableCmap(buf)), [[0,3,4], [3,10,12], [1,0,0]]);
  assert.equal(records(buf).length, 4);
});
test('nothing to repair, nothing readable left, or not an sfnt: no repaired copy', () => {
  const c = setup();
  assert.equal(c.readableCmap(sfnt([[0,3,4]])), null);
  assert.equal(c.readableCmap(sfnt([[1,0,6]])), null);
  assert.equal(c.readableCmap(bytes('junk')), null);
});
test('a font that fails to parse is tried again repaired; its id stays that of the file', () => {
  const c = setup();
  const buf = sfnt([[0,3,4], [1,0,6]]);
  c.opentype = {parse: b => { if(records(b).length > 1) throw new Error('format 6'); return fakeFont(1000, 700, {family:'Mac', style:'Regular'}); }};
  assert.equal(c.registerFont(buf, 'm.ttf').id, c.fontId(buf));
});

/* ---------- библиотека и установленные ---------- */
test('a rejected font joins neither the registry nor the library', () => {
  const c = setup();
  assert.throws(() => c.registerFont(bytes('A|Regular'), 'a', () => false), /rejected/);
  assert.equal(c.LIB.length, 0);
});
test('the family name given by the computer survives reading the file again', () => {
  const c = setup();
  const e = c.add('Inner|Regular');
  c.libraryAdopt(e, 'Outer', 'Outer-Regular');
  assert.equal(e.family, 'Outer');
  delete c.FONTS[e.id];
  assert.equal(c.add('Inner|Regular').family, 'Outer');
  assert.equal(c.LIB[0].family, 'Outer');
  assert.deepEqual(plain(c.LIB[0].ps), ['Outer-Regular']);
});
test('style names give weight, slant and width', () => {
  const c = setup();
  const t = s => { const r = c.localTraits(s); return [r.weight, r.italic, r.wide]; };
  assert.deepEqual(t('Regular'), [400, false, false]);
  assert.deepEqual(t('UltraLight Italic'), [200, true, false]);
  assert.deepEqual(t('Extra Bold'), [800, false, false]);
  assert.deepEqual(t('Semi-bold Oblique'), [600, true, false]);
  assert.deepEqual(t('Condensed Black'), [900, false, true]);
  assert.deepEqual(t('Thin'), [100, false, false]);
  assert.deepEqual(t('W3'), [300, false, false]);
});
test('installed faces group into families, by weight, upright and normal width first', () => {
  const c = setup();
  const g = c.localFamilies([face('Zed','Regular'), face('Ab','Bold'), face('Ab','Condensed'), face('Ab','Italic'), face('Ab','Regular')]);
  assert.deepEqual(plain(g.map(f => f.family)), ['Ab','Zed']);
  assert.deepEqual(labels(g[0]), ['Regular','Condensed','Italic','Bold']);
  assert.equal(c.pickStyle(g[0].styles, {weight:400, italic:false}), 'local:Ab-Regular');
});
test('a family both in the library and installed is listed once, without repeated styles', async () => {
  const c = setup([face('Ab','Regular'), face('Ab','Bold'), face('Zed','Regular')]);
  c.add('Ab|Regular');
  await c.loadLocalFonts();
  assert.deepEqual(plain(c.allFamilies().map(f => f.family)), ['Ab','Zed']);
  assert.deepEqual(labels(family(c, 'Ab')), ['Regular','Bold']);
  assert.equal(family(c, 'Ab').styles[1].local, 'Ab-Bold');
});

/* ---------- доступ ---------- */
test('with access the list loads; a field picker offers the installed styles', async () => {
  const c = setup([face('Ab','Regular'), face('Ab','Bold')]);
  const e = c.add('Ab|Regular'); c.setDefaultFont(e.id);
  await c.loadLocalFonts();
  assert.equal(c.LOCAL_STATUS, 'ready');
  assert.match(c.fieldFontHTML({font:null}), /<option value="local:Ab-Bold">Bold/);
});
test('an empty list means a dismissed prompt or a refusal, told apart by the permission', async () => {
  const dismissed = setup([], 'prompt');
  await dismissed.loadLocalFonts();
  assert.equal(dismissed.LOCAL_STATUS, 'prompt');
  assert.equal(dismissed.localNote().button, true);
  const refused = setup([], 'denied');
  await refused.loadLocalFonts();
  assert.equal(refused.LOCAL_STATUS, 'denied');
  assert.equal(refused.localNote().button, false);
  assert.match(refused.localNote().text, /blocked/);
});
test('a failed request leaves the button in place', async () => {
  const c = setup([], 'prompt');
  c.queryLocalFonts = async () => { const e = new Error('User activation is required.'); e.name = 'SecurityError'; throw e; };
  await c.loadLocalFonts();
  assert.equal(c.LOCAL_STATUS, 'prompt');
  c.queryLocalFonts = async () => { throw new Error('boom'); };
  await c.loadLocalFonts();
  assert.equal(c.LOCAL_STATUS, 'error');
  assert.equal(c.localNote().button, true);
});
test('on startup the list loads only when access is already granted', async () => {
  const granted = setup([face('Ab','Regular')], 'granted');
  await granted.initLocalFonts();
  assert.equal(granted.LOCAL_STATUS, 'ready');
  const asks = setup([face('Ab','Regular')], 'prompt');
  await asks.initLocalFonts();
  assert.equal(asks.LOCAL_STATUS, 'prompt');
  assert.equal(asks.INSTALLED.length, 0);
});
test('without the API the note points to adding files', async () => {
  const c = setup();
  c.queryLocalFonts = undefined;
  await c.initLocalFonts();
  assert.equal(c.LOCAL_STATUS, 'unsupported');
  assert.deepEqual(plain(c.localNote()), {text:'Installed fonts need Chrome or Edge on a computer. Here, add font files, several at once.', button:false});
});

/* ---------- выбор ---------- */
test('picking a face reads it, stores its bytes and keeps the computer family name', async () => {
  const c = setup([face('Shown','Regular','Inner|Regular')]);
  await c.loadLocalFonts();
  const r = await c.useLocalFace('Shown-Regular');
  assert.equal(r.axes, null);
  assert.equal(c.FONTS[r.id].family, 'Shown');
  assert.deepEqual(plain(c.stored), [r.id]);
  assert.equal(c.allFamilies().length, 1);
  assert.equal(family(c, 'Shown').styles[0].id, r.id);
});
test('a file already in the library keeps its family name', async () => {
  const c = setup([face('Shown','Regular','Inner|Regular')]);
  c.add('Inner|Regular');
  await c.loadLocalFonts();
  const r = await c.useLocalFace('Shown-Regular');
  assert.equal(c.FONTS[r.id].family, 'Inner');
});
test('a named style of a variable font gives its coordinates; the file joins once', async () => {
  const c = setup([face('Flex','Light','VAR'), face('Flex','ExtraBold','VAR')]);
  await c.loadLocalFonts();
  const bold = await c.useLocalFace('Flex-ExtraBold');
  const light = await c.useLocalFace('Flex-Light');
  assert.deepEqual(plain(bold.axes), {wght:800});
  assert.deepEqual(plain(light.axes), {wght:300});
  assert.equal(bold.id, light.id);
  assert.equal(c.LIB.length, 1);
  assert.deepEqual(labels(family(c, 'Flex')), ['Light','Regular','Extra Bold']);
});
test('a face that cannot be used adds nothing and says why', async () => {
  const gone = face('Gone','Regular');
  gone.blob = async () => { throw new Error('removed'); };
  const c = setup([gone, face('Junk','Regular','junk'), face('Blank','Regular','BLANK|Regular'), face('Huge','Regular','Huge|Regular', 100e6+1)]);
  await c.loadLocalFonts();
  for(const [ps, why] of [['Gone-Regular', /Can’t read/], ['Junk-Regular', /Can’t read/],
                          ['Blank-Regular', /no letter outlines/], ['Huge-Regular', /too large/], ['Nope', /no longer/]]){
    assert.equal(await c.useLocalFace(ps), null);
    assert.match(c.said[c.said.length-1], why);
  }
  assert.equal(c.LIB.length, 0);
  assert.equal(c.stored.length, 0);
});
test('a name from the computer is escaped in messages', async () => {
  const c = setup([face('<b>x','Regular','junk')]);
  await c.loadLocalFonts();
  await c.useLocalFace('<b>x-Regular');
  assert.ok(!c.said[c.said.length-1].includes('<b>'));
});

/* ---------- выбор из панели ---------- */
test('choosing an installed family reads the closest face and gives it to the field', async () => {
  const c = setup([face('Ab','Bold'), face('Ab','Regular')]);
  c.setDefaultFont(c.add('Base|Regular').id);
  await c.loadLocalFonts();
  const given = [];
  c.setFieldFont = (L, id, axes) => given.push([c.FONTS[id].style, axes]);
  await c.chooseFieldFamily({font:null}, 'ab');
  assert.deepEqual(plain(given), [['Regular', null]]);
});
test('before any font is added, an installed one can be chosen as the default', async () => {
  const c = load(FILES.concat('js/local-fonts.js', 'js/fonts-panel.js'));
  assert.match(c.defaultPickHTML(), /data-act="fontmenu"[\s\S]*Add a font/);
  c.INSTALLED = c.localFamilies([face('Ab','Regular')]);
  assert.match(c.defaultPickHTML(), /data-act="fontmenu"[\s\S]*Choose a font/);
});
test('the first font picked from a field also becomes the default, so something is drawn', async () => {
  const c = setup([face('Ab','Regular'), face('Cd','Regular')]);
  c.STORE = null; c.showFontCard = () => {};
  vmUseAsDefault(c);
  await c.loadLocalFonts();
  c.setFieldFont = () => {};
  await c.chooseFieldFamily({font:null}, 'ab');
  assert.equal(c.FONTS[c.DEFAULT_FONT_ID].family, 'Ab');
  await c.chooseFieldFamily({font:null}, 'cd');
  assert.equal(c.FONTS[c.DEFAULT_FONT_ID].family, 'Ab');
});
/* useAsDefault живёт в font.js, а тот при загрузке вешается на окно — берём только саму запись */
function vmUseAsDefault(c){ c.useAsDefault = (e, axes) => { c.setDefaultFont(e.id); c.setDefaultAxes(axes); }; }
test('after Clear emptied the library, picking the same face lists it again', async () => {
  const c = setup([face('Ab','Regular')]);
  await c.loadLocalFonts();
  await c.useLocalFace('Ab-Regular');
  c.LIB = [];
  await c.useLocalFace('Ab-Regular');
  assert.equal(c.LIB.length, 1);
});
test('picking an installed face hashes the file once, however large the library', async () => {
  const c = setup([face('Ab','Regular')]);
  await c.loadLocalFonts();
  for(let i = 0; i < 20; i++) c.LIB.push({id:'x'+i, family:'X'+i, style:'Regular', weight:400, italic:false, size:1});
  let hashed = 0; const hash = c.fontId; c.fontId = b => { hashed++; return hash(b); };
  await c.useLocalFace(Object.keys(c.LOCAL_FACES)[0]);
  assert.ok(hashed <= 2, 'hashed '+hashed+' times');
});
