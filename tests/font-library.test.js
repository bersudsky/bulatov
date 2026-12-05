const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/util.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js','js/reorder.js','js/lines-panel.js','js/field-fonts.js'];

/* содержимое файла описывает шрифт: «Семейство|Начертание|вес|i» */
function setup(){
  const c = load(FILES);
  c.opentype = {parse: buf => {
    const [family, style, weight, it] = Buffer.from(buf).toString().split('|');
    return fakeFont(1000, 700, {family, style, weight:+weight, italic:it === 'i'});
  }};
  c.add = text => c.registerFont(new TextEncoder().encode(text).buffer, 'file.ttf');
  return c;
}
const ids = (c, list) => list.map(t => c.add(t).id);

test('a font records family, style, weight and slant, and joins the library', () => {
  const c = setup();
  const e = c.add('Oswald|Bold Italic|700|i');
  assert.deepEqual(plain([e.family, e.style, e.weight, e.italic]), ['Oswald','Bold Italic',700,true]);
  assert.equal(c.LIB.length, 1);
  assert.equal(c.LIB[0].id, e.id);
  c.add('Oswald|Bold Italic|700|i');
  assert.equal(c.LIB.length, 1, 'the same file is not listed twice');
});
test('families are sorted by name, styles by weight with upright before slanted', () => {
  const c = setup();
  ids(c, ['Zed|Regular|400|', 'Oswald|Bold|700|', 'Oswald|Italic|400|i', 'Oswald|Light|300|', 'Oswald|Regular|400|']);
  const g = c.groupFamilies(c.LIB);
  assert.deepEqual(plain(g.map(f => f.family)), ['Oswald','Zed']);
  assert.deepEqual(plain(g[0].styles.map(s => s.label)), ['Light','Regular','Italic','Bold']);
});
test('two files with one style name get numbered labels', () => {
  const c = setup();
  c.add('Oswald|Regular|400|'); c.add('Oswald|Regular|400| ');
  assert.deepEqual(plain(c.groupFamilies(c.LIB)[0].styles.map(s => s.label)), ['Regular','Regular (2)']);
});
test('another family opens in the closest style: same slant, nearest weight', () => {
  const c = setup();
  const list = ids(c, ['A|Light|300|', 'A|Regular|400|', 'A|Bold|700|', 'A|Bold Italic|700|i', 'A|Italic|400|i']);
  const styles = c.groupFamilies(c.LIB)[0].styles;
  const idOf = label => styles.filter(s => s.label === label)[0].id;
  assert.equal(c.pickStyle(styles, {weight:600, italic:false}), idOf('Bold'));
  assert.equal(c.pickStyle(styles, {weight:700, italic:true}), idOf('Bold Italic'));
  assert.equal(c.pickStyle(styles, {weight:300, italic:true}), idOf('Italic'));
  assert.equal(c.pickStyle(styles, {weight:400, italic:false}), idOf('Regular'));
});
test('several files added together: the Regular one leads', () => {
  const c = setup();
  const es = ['A|Bold|700|', 'A|Regular|400|', 'A|Italic|400|i'].map(t => c.add(t));
  assert.equal(c.pickRegular(es).style, 'Regular');
});
test('a field picker lists Default font and families; the style list appears only with two or more styles', () => {
  const c = setup();
  const [reg, bold] = ids(c, ['Oswald|Regular|400|', 'Oswald|Bold|700|']);
  c.add('Solo|Regular|400|');
  c.setDefaultFont(reg);
  const html = c.fieldFontHTML({font:null});
  assert.match(html, /<button[^>]*data-f="fontFamily"[^>]*><span>Default font<\/span>/);
  assert.match(c.fieldFontHTML({font:bold}), /data-f="fontFamily"[^>]*><span>Oswald<\/span>/);
  assert.match(html, /data-f="fontStyle"/);
  assert.match(html, new RegExp('<option value="'+bold+'">Bold'));
  const solo = c.LIB.filter(m => m.family === 'Solo')[0].id;
  assert.ok(!c.fieldFontHTML({font:solo}).includes('data-f="fontStyle"'));
});
test('a field whose font is gone shows Missing and keeps its reference', () => {
  const c = setup();
  c.setDefaultFont(c.add('Oswald|Regular|400|').id);
  const html = c.fieldFontHTML({font:'gone', fontName:'Lost Sans'});
  assert.match(html, /<span>Missing: Lost Sans<\/span>/);
  assert.match(html, /class="lfont missing"/);
});
test('a font is labelled by family and style, without "Regular"', () => {
  const c = setup();
  assert.equal(c.fontLabel(c.add('Oswald|Regular|400|')), 'Oswald');
  assert.equal(c.fontLabel(c.add('Oswald|Bold Italic|700|i')), 'Oswald Bold Italic');
});
test('names keyed by platform (opentype.js 2.x) are read too, Windows names first', () => {
  const c = setup();
  c.opentype = {parse: () => fakeFont(1000, 700, {family:'Oswald', style:'Bold', weight:700, byPlatform:true})};
  const e = c.registerFont(new TextEncoder().encode('x').buffer, 'f.ttf');
  assert.deepEqual(plain([e.family, e.style, e.name]), ['Oswald', 'Bold', 'Oswald Bold']);
});
