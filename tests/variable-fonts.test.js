const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont, variableFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js'];

const AXES = [{tag:'wght', name:'Weight', min:100, def:400, max:900}, {tag:'wdth', name:'Width', min:75, def:100, max:125}];
const INSTANCES = [{name:'Light', coords:{wght:300, wdth:100}}, {name:'Regular', coords:{wght:400, wdth:100}},
                   {name:'Bold', coords:{wght:700, wdth:100}}, {name:'Bold Italic', coords:{wght:700, wdth:100, slnt:-10}}];
function setup(){
  const c = load(FILES);
  c.opentype = {parse: buf => {
    const t = Buffer.from(buf).toString();
    if(t.startsWith('VAR')) return variableFont({family:'Flex', style:'Regular', weight:400}, {axes:AXES, instances:INSTANCES});
    const [family, style, weight] = t.split('|');
    return fakeFont(1000, 700, {family, style, weight:+weight});
  }};
  c.add = text => c.registerFont(new TextEncoder().encode(text).buffer, 'f.ttf');
  return c;
}
const widths = c => c.lineLayout().map(r => Array.from(r.text).length); /* только чтобы взять ряды */

test('a variable font records axes and named instances; a static one has none', () => {
  const c = setup();
  const v = c.add('VAR1'), s = c.add('Solo|Regular|400');
  assert.deepEqual(plain(v.axes.map(a => [a.tag, a.name, a.min, a.def, a.max])),
    [['wght','Weight',100,400,900], ['wdth','Width',75,100,125]]);
  assert.deepEqual(plain(v.instances.map(i => i.name)), ['Light','Regular','Bold','Bold Italic']);
  assert.deepEqual(plain(s.axes), []);
  assert.deepEqual(plain(c.LIB.filter(m => m.id === v.id)[0].axes.length), 2);
});
test('coordinates are always complete and clamped to the axis range', () => {
  const c = setup();
  const v = c.add('VAR1');
  assert.deepEqual(plain(c.effectiveCoords(v, null)), {wght:400, wdth:100});
  assert.deepEqual(plain(c.effectiveCoords(v, {wght:2000})), {wght:900, wdth:100});
  assert.equal(c.effectiveCoords(c.add('Solo|Regular|400'), {wght:700}), null);
});
test('each named instance becomes a style of the family, with its coordinates', () => {
  const c = setup();
  c.add('VAR1');
  const fam = c.groupFamilies(c.LIB)[0];
  assert.deepEqual(plain(fam.styles.map(s => s.label)), ['Light','Regular','Bold','Bold Italic']);
  assert.deepEqual(plain(fam.styles[2].axes), {wght:700, wdth:100});
  assert.equal(fam.styles[3].italic, true);
});
test('a style value carries the font and the coordinates, and reads back', () => {
  const c = setup();
  const v = c.add('VAR1'), fam = c.groupFamilies(c.LIB)[0];
  const value = c.styleValue(fam.styles[2]);
  assert.deepEqual(plain(c.parseStyleValue(value)), {id:v.id, axes:{wght:700, wdth:100}});
  assert.deepEqual(plain(c.parseStyleValue(v.id)), {id:v.id, axes:null});
  assert.equal(c.pickStyle(fam.styles, {weight:650, italic:false}), c.styleValue(fam.styles[2]));
});
test('the style list marks the instance that matches, or Custom when none does', () => {
  const c = setup();
  const v = c.add('VAR1');
  const html = (axes) => c.styleSelectHTML(v.id, axes, 'data-f="fontStyle"');
  assert.match(html({wght:700, wdth:100}), /selected>Bold<\/option>/);
  assert.match(html(null), /selected>Regular<\/option>/);
  assert.match(html({wght:555}), /selected>Custom<\/option>/);
});
test('rows are laid out with the coordinates of their own field, whatever the other fields use', () => {
  const c = setup();
  const v = c.add('VAR1');
  c.setDefaultFont(v.id);
  c.S.lines = [{text:'AA', scale:100, vscale:100, gap:100, space:120, track:0, font:v.id, axes:{wght:900}},
               {text:'AA', scale:100, vscale:100, gap:100, space:120, track:0, font:v.id, axes:{wght:100}},
               {text:'AA', scale:100, vscale:100, gap:100, space:120, track:0, font:null}];
  c.DEFAULT_AXES = {wght:500};
  c.buildPath();
  const w = c.LAYOUT_X.map(x => Math.round(x.x1 - x.x0));
  /* ширина буквы = (400 + (wght-100)/2) / 1000 кегля; две буквы, кегль 180 */
  const size = c.S.size, expect = wg => Math.round(2 * (400 + (wg-100)/2) / 1000 * size);
  assert.deepEqual(plain(w), [expect(900), expect(100), expect(500)]);
  c.S.lines.reverse(); c.buildPath();
  assert.deepEqual(plain(c.LAYOUT_X.map(x => Math.round(x.x1 - x.x0))), [expect(500), expect(100), expect(900)]);
});
test('a static font in the same layout is unaffected', () => {
  const c = setup();
  const s = c.add('Solo|Regular|400');
  c.setDefaultFont(s.id);
  c.S.lines = [{text:'AA', scale:100, vscale:100, gap:100, space:120, track:0, font:null}];
  c.buildPath();
  assert.equal(Math.round(c.LAYOUT_X[0].x1 - c.LAYOUT_X[0].x0), 180);   /* advance 500 на букву */
});
test('axis chips list the axes of the font, with their range, and none for a static font', () => {
  const c = setup();
  const v = c.add('VAR1');
  const html = c.axisChipsHTML(v, {wght:650}, 'data-f="axis"');
  assert.match(html, /data-tag="wght"[^>]*min="100"[^>]*max="900"[^>]*value="650"/);
  assert.match(html, /data-tag="wdth"[^>]*value="100"/);
  assert.equal(c.axisChipsHTML(c.add('Solo|Regular|400'), null, 'data-f="axis"'), '');
});
test('changing an axis value keeps the other axes and stays inside the range', () => {
  const c = setup();
  const v = c.add('VAR1');
  assert.deepEqual(plain(c.withAxis(v, {wght:700}, 'wdth', 80)), {wght:700, wdth:80});
  assert.deepEqual(plain(c.withAxis(v, null, 'wght', 5000)), {wght:900, wdth:100});
  assert.deepEqual(plain(c.withAxis(v, null, 'wght', 'abc')), {wght:400, wdth:100});
});

/* общий шрифт: оси хранятся рядом с указателем на него */
const memoryStorage = () => { const m = new Map(); return {m, getItem:k => m.has(k) ? m.get(k) : null,
  setItem:(k,v) => m.set(k,String(v)), removeItem:k => m.delete(k), key:i => [...m.keys()][i], get length(){ return m.size; }}; };
function stored(extra){
  const ls = memoryStorage();
  Object.entries(extra||{}).forEach(([k,v]) => ls.m.set(k,v));
  const c = load([...FILES, 'js/layers.js','js/undo.js','js/bend.js','js/editor.js', 'js/block-math.js','js/carry-over.js','js/storage.js', 'js/font-store.js', 'js/font.js', 'js/fonts-panel.js'], {localStorage:ls, atob, btoa});
  c.opentype = {parse: buf => {
    const t = Buffer.from(buf).toString();
    if(t.startsWith('VAR')) return variableFont({family:'Flex', style:'Regular', weight:400}, {axes:AXES, instances:INSTANCES});
    const [family, style, weight] = t.split('|');
    return fakeFont(1000, 700, {family, style, weight:+weight});
  }};
  c.PRESETS = [];
  ['buildLineRows','refit','settle','render','refreshCapChips','renderFontsPanel','showFontCard'].forEach(n => c[n] = () => {});
  c.bytes = t => new TextEncoder().encode(t).buffer;
  return {c, ls};
}
test('default axes are saved with the default font and restored at startup', async () => {
  const {c, ls} = stored();
  const v = c.registerFont(c.bytes('VAR1'), 'f');
  c.S.remember = true;
  await c.fontStore.put({id:v.id, name:'n', size:4, buf:c.bytes('VAR1')});
  c.useAsDefault(v, {wght:700, wdth:100});
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(JSON.parse(ls.m.get('typewarp:defaultAxes')), {wght:700, wdth:100});
  const {c:d} = stored(Object.fromEntries(ls.m));
  d.S.remember = true;
  await d.fontStore.put({id:v.id, name:'n', size:4, buf:d.bytes('VAR1')});
  await d.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.deepEqual(plain(d.DEFAULT_AXES), {wght:700, wdth:100});
});
test('choosing a plain font as default clears the axes', async () => {
  const {c, ls} = stored({'typewarp:defaultAxes':'{"wght":700}'});
  c.S.remember = true;
  c.useAsDefault(c.registerFont(c.bytes('Solo|Regular|400'), 'f'), null);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(c.DEFAULT_AXES, null);
  assert.equal(ls.m.has('typewarp:defaultAxes'), false);
});
test('library entries saved by older versions are read once at startup', async () => {
  const {c, ls} = stored();
  const v = c.registerFont(c.bytes('VAR1'), 'f');
  const old = {id:v.id, name:'Flex', family:'Flex', style:'Regular', weight:400, italic:false, size:4};   /* до осей и до чтения имён по платформам */
  const {c:d} = stored({'typewarp:library':JSON.stringify([old])});
  d.S.remember = true;
  await d.fontStore.put({id:v.id, name:'n', size:4, buf:d.bytes('VAR1')});
  await d.bootFonts(Promise.resolve(true), Promise.resolve(true));
  assert.equal(d.LIB[0].axes.length, 2);
  assert.equal(JSON.parse(d.localStorage.getItem('typewarp:library'))[0].axes.length, 2);
});
test('the default font panel shows the style list and axis chips for the default font', () => {
  const {c} = stored();
  c.S.lines = [{text:'x'}];
  const v = c.registerFont(c.bytes('VAR1'), 'f');
  c.setDefaultFont(v.id); c.setDefaultAxes({wght:700});
  assert.match(c.defaultPickHTML(), /data-pick="style"[^>]*>[\s\S]*selected>Bold</);
  assert.match(c.defaultPickHTML(), /data-pick="axis" data-tag="wght"/);
});
test('a letter falls back to its own glyph when the reader cannot do the font substitutions', () => {
  const c = setup();
  const v = c.add('VAR1');
  const calls = [];
  v.font.getPath = () => { throw new Error('substFormat: 2 is not yet supported'); };
  v.font.charToGlyph = () => ({getPath:(x, y, size, opts) => { calls.push(opts.variation); return {commands:[{type:'M',x:x,y:y}]}; }});
  const cmds = c.charCommands(v, 'A', 5, 0, 100, {wght:700, wdth:100});
  assert.deepEqual(plain(cmds), [{type:'M', x:5, y:0}]);
  assert.deepEqual(plain(calls), [{wght:700, wdth:100}]);
});
test('the font card draws its sample at the default font coordinates, letter by letter', () => {
  const {c} = stored();
  require('vm').runInContext(require('fs').readFileSync(__dirname + '/../js/font.js', 'utf8'), c);   /* stored() заглушает карточку */
  const v = c.registerFont(c.bytes('VAR1'), 'f');
  const els = [];
  c.document.createElementNS = () => { const e = {attrs:{}, setAttribute(k, val){ this.attrs[k] = val; }, appendChild(){}}; els.push(e); return e; };
  const sampleSvg = {setAttribute(k, val){ sampleSvg[k] = val; }, appendChild(el){ sampleSvg.child = el; }, innerHTML:''};
  const byId = c.document.getElementById.bind(c.document);
  c.document.getElementById = id => id === 'fontSample' ? sampleSvg : byId(id);
  c.setDefaultFont(v.id); c.setDefaultAxes({wght:900});
  c.showFontCard('Flex');
  assert.ok(sampleSvg.viewBox, 'the sample has a view box');
  assert.match(els[0].attrs.d, /^M/);
  /* буква шире при wght 900, чем при 100: ширина образца берётся из координат */
  const w900 = +sampleSvg.viewBox.split(' ')[2];
  c.setDefaultAxes({wght:100}); c.showFontCard('Flex');
  assert.ok(+sampleSvg.viewBox.split(' ')[2] < w900);
});
test('changing the default axis rebuilds the field blocks, so their style lists agree', () => {
  const {c} = stored();
  const v = c.registerFont(c.bytes('VAR1'), 'f');
  c.setDefaultFont(v.id);
  let rebuilt = 0; c.buildLineRows = () => { rebuilt++; };
  c.fontPickHost.addEventListener = (type, fn) => { c['on_' + type] = fn; };
  c.setDefaultAxes({wght:700});
  c.defaultAxisChanged();
  assert.equal(rebuilt, 1);
});
