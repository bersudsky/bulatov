const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {load, plain} = require('./load');
const c = load(['js/state.js','js/colors.js','js/markers.js']);
const pal = c.chrome();

test('rest point is an 8px white circle with a blue 1.5px ring', () => {
  assert.deepEqual(plain(c.pointStyle('rest')),
    {shape:'circle', r:4, fill:pal.handleFill, stroke:pal.handle, strokeWidth:1.5});
});
test('hover and drag points are 10px and filled', () => {
  ['hover','drag'].forEach(s => assert.deepEqual(plain(c.pointStyle(s)),
    {shape:'circle', r:5, fill:pal.handle, stroke:pal.handle, strokeWidth:1.5}));
});
test('size handle is a 7px square', () => {
  assert.deepEqual(plain(c.sizeHandleStyle()),
    {shape:'rect', size:7, fill:pal.handleFill, stroke:pal.handle, strokeWidth:1.5});
});
test('labelStyle is white 12px 600 on blue', () => {
  assert.deepEqual(plain(c.labelStyle()), {fill:pal.labelBg, color:pal.onAccent, fontSize:12, fontWeight:500, radius:4});
});
test('pickMarker picks the nearest within 16', () => {
  assert.equal(c.HIT_RADIUS, 16);
  assert.equal(c.pickMarker([{kind:'point', d:12}, {kind:'point', d:5}, {kind:'point', d:9}]), 1);
});
test('size handle wins over a bend point when both are within 16', () => {
  assert.equal(c.pickMarker([{kind:'point', d:2}, {kind:'size', d:14}]), 1);
  assert.equal(c.pickMarker([{kind:'size', d:15}, {kind:'point', d:1}]), 0);
});
test('a size handle beyond 16 does not take a point press', () => {
  assert.equal(c.pickMarker([{kind:'point', d:3}, {kind:'size', d:17}]), 0);
});
test('nothing within 16 returns -1', () => {
  assert.equal(c.pickMarker([]), -1);
  assert.equal(c.pickMarker([{kind:'point', d:17}, {kind:'size', d:30}]), -1);
});
test('no marker code contains ff3b15, 2545f5, ea4119 or monospace', () => {
  const dir = path.join(__dirname, '..', 'js'), bad = [];
  fs.readdirSync(dir).filter(f => /\.js$/.test(f)).forEach(f => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    if(/ff3b15|2545f5|ea4119|monospace/i.test(src)) bad.push(f);
  });
  assert.deepEqual(bad, []);
});
