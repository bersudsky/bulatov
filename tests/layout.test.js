const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const {fakeFont} = require('./fakes');

function setup(){
  const c = load(['js/state.js','js/util.js','js/font-library.js','js/metrics.js','js/layout.js']);
  const fonts = {A:fakeFont(1000,700), B:fakeFont(2048,1000)};
  c.opentype = {parse(buf){ const f = fonts[Buffer.from(buf).toString()]; if(!f) throw new Error('bad'); return f; }};
  const bytes = s => new TextEncoder().encode(s).buffer;
  const a = c.registerFont(bytes('A'),'a.ttf'), b = c.registerFont(bytes('B'),'b.ttf');
  c.setDefaultFont(a.id);
  return {c, a, b, bytes};
}
test('fontId depends on content only', () => {
  const {c, a, bytes} = setup();
  assert.equal(c.fontId(bytes('A')), a.id);
  assert.notEqual(c.fontId(bytes('A')), c.fontId(bytes('B')));
});
test('a broken file throws and leaves the registry unchanged', () => {
  const {c, bytes} = setup();
  const before = Object.keys(c.FONTS).length;
  assert.throws(() => c.registerFont(bytes('junk'),'x.txt'));
  assert.equal(Object.keys(c.FONTS).length, before);
});
test('each row uses the metrics of its field font', () => {
  const {c, b} = setup();
  c.S.size = 100;
  c.S.lines = [{text:'A', scale:100, vscale:100, gap:120, space:120},
               {text:'B', scale:100, vscale:80,  gap:120, space:120, font:b.id}];
  c.S.softLead = 120;
  const rows = c.lineLayout();
  assert.equal(rows[0].capK, 0.7);
  assert.equal(rows[1].capK, 1000/2048);
  assert.ok(Math.abs(rows[1].y - (120 - (1000/2048)*100*0.2)) < 1e-9);
  assert.ok(Math.abs(c.metricExtents().top - (-70)) < 1e-9);
});
test('unknown font id falls back to the default and is reported missing', () => {
  const {c, a} = setup();
  assert.equal(c.fontFor({font:'nope'}).id, a.id);
  assert.equal(c.isFontMissing({font:'nope'}), true);
  assert.equal(c.isFontMissing({font:null}), false);
});
test('empty and blank fields give finite positions', () => {
  const {c} = setup();
  c.S.lines = [{text:'', scale:100, gap:100}, {text:'   ', scale:100, gap:100}];
  c.lineLayout().forEach(r => assert.ok(Number.isFinite(r.y)));
  assert.equal(c.metricExtents(), null);
  c.S.capBox = false;
  assert.equal(c.metricExtents(), null);
});
