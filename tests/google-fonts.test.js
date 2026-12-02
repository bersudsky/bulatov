const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/font-library.js','js/storage.js','js/fonts-panel.js','js/google-catalog.js'];

const FONTS = [
  {n:'Roboto', c:3, p:2, d:'ofl/roboto', f:['Roboto-Italic[wdth,wght].ttf','Roboto[wdth,wght].ttf'], z:1019528, v:1, s:['cyrillic','latin']},
  {n:'Anton', c:0, p:30, d:'ofl/anton', f:['Anton-Regular.ttf'], z:180000, v:0, s:['latin']},
  {n:'Lobster', c:0, p:40, d:'ofl/lobster', f:['Lobster-Regular.ttf'], z:120000, v:0, s:['cyrillic','latin']},
  {n:'Noto Serif CJK', c:4, p:900, d:'ofl/notoserifcjk', f:['NotoSerifCJK[wght].ttf'], z:14000000, v:1, s:['latin']},
];
const CATS = ['Display','Handwriting','Monospace','Sans Serif','Serif'];
function setup(){
  const c = load(FILES, {localStorage:null});
  c.GF = {sha:'abc123', cats:CATS, fonts:FONTS};
  c.fetched = [];
  c.fetch = async url => { c.fetched.push(url); return {ok:true, arrayBuffer: async () => new TextEncoder().encode(url).buffer}; };
  c.File = class { constructor(parts, name){ this.parts = parts; this.name = name; } };
  c.added = [];
  c.addFontFiles = async (files, opts) => { c.added.push(files.map(f => f.name)); return {entries:files.map(() => ({})), failed:[]}; };
  return c;
}

test('the list narrows by name, category and Cyrillic support and keeps the popularity order', () => {
  const c = setup();
  const names = f => plain(f.map(x => x.n));
  assert.deepEqual(names(c.gfFilter(FONTS, {query:'', cat:-1, cyrillic:false})), ['Roboto','Anton','Lobster','Noto Serif CJK']);
  assert.deepEqual(names(c.gfFilter(FONTS, {query:'  ANT', cat:-1, cyrillic:false})), ['Anton']);
  assert.deepEqual(names(c.gfFilter(FONTS, {query:'', cat:0, cyrillic:false})), ['Anton','Lobster']);
  assert.deepEqual(names(c.gfFilter(FONTS, {query:'', cat:0, cyrillic:true})), ['Lobster']);
  assert.deepEqual(names(c.gfFilter(FONTS, {query:'o s', cat:-1, cyrillic:false})), ['Noto Serif CJK']);
});
test('file URLs are pinned to the catalog commit and escape brackets and commas', () => {
  const c = setup();
  assert.equal(c.gfUrl('abc123', 'ofl/roboto', 'Roboto[wdth,wght].ttf'),
    'https://cdn.jsdelivr.net/gh/google/fonts@abc123/ofl/roboto/Roboto%5Bwdth%2Cwght%5D.ttf');
});
test('a family is downloaded file by file and handed to the library together', async () => {
  const c = setup();
  const r = await c.gfAdd(FONTS[0]);
  assert.equal(c.fetched.length, 2);
  assert.ok(c.fetched[0].includes('Roboto-Italic%5Bwdth%2Cwght%5D.ttf'));
  assert.deepEqual(plain(c.added), [['Roboto-Italic[wdth,wght].ttf', 'Roboto[wdth,wght].ttf']]);
  assert.equal(r.entries.length, 2);
});
test('if one file cannot be downloaded nothing is added', async () => {
  const c = setup();
  c.fetch = async url => url.includes('Roboto%5B') ? {ok:false, status:404} : {ok:true, arrayBuffer: async () => new ArrayBuffer(3)};
  await assert.rejects(() => c.gfAdd(FONTS[0]), /Roboto\[wdth,wght\]\.ttf/);
  assert.deepEqual(plain(c.added), []);
});
test('a network failure is reported in plain words', async () => {
  const c = setup();
  c.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(() => c.gfAdd(FONTS[1]), /Can.t reach/);
});
test('a large family takes a second press, a small one goes at once', async () => {
  const c = setup();
  assert.equal(c.gfPress(FONTS[3]), 'armed');
  assert.equal(c.added.length, 0);
  assert.equal(c.gfPress(FONTS[3]), 'adding');
  assert.equal(c.gfPress(FONTS[1]), 'adding');
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(plain(c.added.map(a => a[0])), ['NotoSerifCJK[wght].ttf', 'Anton-Regular.ttf']);
});
test('rows show category, variable or style count, size and Cyrillic; added families say so', () => {
  const c = setup();
  c.registerFont = undefined;
  c.LIB = [{id:'x', family:'Anton', style:'Regular', weight:400, italic:false}];
  const html = c.gfRowsHTML(FONTS, {cats:CATS, state:{}, armed:null});
  assert.match(html, /Roboto<\/span>[\s\S]*Sans Serif, variable, Cyrillic, 996 KB/);
  assert.match(html, /Anton<\/span>[\s\S]*Display, 1 style, 176 KB[\s\S]*In library/);
  assert.match(html, /data-name="Lobster"[^>]*>Add</);
  assert.match(html, /data-name="Noto Serif CJK"[^>]*>Add</);
  const armed = c.gfRowsHTML(FONTS, {cats:CATS, state:{}, armed:'Noto Serif CJK'});
  assert.match(armed, /Add 13\.4 MB\?/);
  const busy = c.gfRowsHTML(FONTS, {cats:CATS, state:{Lobster:{status:'adding'}, Roboto:{status:'error', text:'Can’t reach the server.'}}, armed:null});
  assert.match(busy, /data-name="Lobster"[^>]*disabled[^>]*>Adding/);
  assert.match(busy, /Can’t reach the server\./);
});
