const test = require('node:test'), assert = require('node:assert/strict');
const {setup, plain} = require('./layers-setup');
const near = (a, b) => assert.ok(Math.abs(a-b) < 1e-6, a+' ≠ '+b);
const both = {x:true, y:true};
const old = [{id:1, axis:'x', pos:400}, {id:2, axis:'y', pos:300}];
const slant = {id:3, x:0, y:0, angle:45};

function app(guides){
  const c = setup(['js/layers-view.js']);
  c.S.rulerGuides = guides;
  return c;
}

test('the old per-axis targets of a layer take only ordinary guides', () => {
  const c = app(old.concat(slant, {id:4, x:5, y:6, rays:[{id:1,angle:20,grip:1},{id:2,angle:160,grip:1}]}));
  assert.deepEqual(plain(c.layerSnapTargets()), {x:[0,400], y:[0,300]});
});
test('a moved layer puts a point onto a slanted line, and first of all onto a crossing', () => {
  const c = app([slant]);
  const s = c.layerGuideShift([{x:104,y:-100}], 6, both); near(s.dx, -2); near(s.dy, -2);
  c.S.rulerGuides = [slant, {id:1, axis:'x', pos:100}];
  const k = c.layerGuideShift([{x:103,y:-101}], 6, both); near(k.dx, -3); near(k.dy, 1);
});
test('a layer moved along one direction changes only that coordinate', () => {
  const c = app([slant]);
  const s = c.layerGuideShift([{x:104,y:-100}], 6, {x:true,y:false}); near(s.dx, -4); assert.equal(s.dy, 0);
});
test('with only ordinary guides a layer snaps per axis, and to the ruler zero, as before', () => {
  const c = app(old);
  assert.deepEqual(plain(c.layerGuideShift([{x:397,y:302}], 6, both)), {dx:3, dy:-2});
  assert.deepEqual(plain(c.layerGuideShift([{x:2,y:100}], 6, both)), {dx:-2, dy:0});
});
test('settings that hold only old guides load unchanged', () => {
  const c = app([]);
  const saved = c.migrateSettings({v:11, rulerGuides:JSON.parse(JSON.stringify(old))});
  assert.deepEqual(plain(saved.rulerGuides), old);
});
test('new guide shapes survive saving and loading', () => {
  const guides = [slant, {id:4, x:5, y:6, rays:[{id:1,angle:20,grip:9},{id:2,angle:160,grip:-9}]}];
  const c = app(guides);
  const payload = c.packState(); payload.v = 11;
  assert.deepEqual(plain(c.migrateSettings(JSON.parse(JSON.stringify(payload))).rulerGuides), plain(guides));
});
test('a dragged envelope point lands on a slanted guide', () => {
  const c = app([slant]);
  const s = c.snapToGuides({x:104,y:-100}, c.S.rulerGuides, c.rulerZero(), 6, both);
  near(s.x, -s.y);
});
