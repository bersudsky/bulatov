const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/layers.js','js/undo.js','js/bend.js','js/editor.js','js/font-library.js','js/block-math.js','js/carry-over.js','js/storage.js','js/fonts-panel.js','js/google-catalog.js'];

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

/* превью: имя семейства, набранное его же шрифтом; образец грузится маленьким файлом только с нужными буквами */
test('the preview text is the family name, plus a Cyrillic sample when the family has Cyrillic', () => {
  const c = setup();
  assert.equal(c.gfPreviewText(FONTS[1]), 'Anton');
  assert.equal(c.gfPreviewText(FONTS[2]), 'Lobster Привет');
});
test('the preview request asks Google for just those letters, with spaces and Cyrillic escaped', () => {
  const c = setup();
  const url = c.gfPreviewUrl({n:'Noto Serif CJK', s:[]});
  assert.equal(url, 'https://fonts.googleapis.com/css2?family=Noto+Serif+CJK&text=Noto%20Serif%20CJK&display=swap');
  assert.ok(c.gfPreviewUrl(FONTS[2]).includes('text=Lobster%20%D0%9F'));
});
test('a family is requested once, however often its row scrolls into view', () => {
  const c = setup();
  const links = [];
  c.document.createElement = () => ({});
  c.document.head = {appendChild: l => links.push(l.href)};
  assert.equal(c.gfPreview(FONTS[1]), true);
  assert.equal(c.gfPreview(FONTS[1]), false);
  assert.equal(c.gfPreview(FONTS[2]), true);
  assert.equal(links.length, 2);
  assert.match(links[0], /family=Anton/);
});
test('rows draw the name in its own typeface and show the Cyrillic sample after it', () => {
  const c = setup();
  c.LIB = [];
  const html = c.gfRowsHTML([FONTS[2], FONTS[1]], {cats:CATS, state:{}, armed:null});
  assert.match(html, /data-fname="Lobster"/);
  assert.match(html, /<span class="gfn" style="font-family:&quot;Lobster&quot;,var\(--ui\)">Lobster<\/span>/);
  assert.match(html, /<span class="gfs" style="font-family:&quot;Lobster&quot;,var\(--ui\)">Привет<\/span>/);
  const anton = html.split('<div class="lrow gfrow"').filter(r => r.includes('data-fname="Anton"'))[0];
  assert.ok(!anton.includes('gfs'), 'no sample for a Latin-only family');
});
