const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

test('the first layer is made from today\'s settings', () => {
  const c = setup(); c.ensureLayers();
  assert.equal(c.S.layers.length, 1);
  assert.equal(c.S.layer, c.S.layers[0].uid);
});
test('switching layers many times leaves envelope points exactly unchanged', () => {
  const c = two(setup());
  c.S.h.c10 = [1.2,-0.4]; c.recompute();
  const a = JSON.stringify(c.S.h);
  for(let i=0;i<5;i++){ c.openLayer('b'); c.recompute(); c.openLayer('l1'); c.recompute(); }
  assert.equal(JSON.stringify(c.S.h), a);
  assert.equal(c.layerRecord('b').ink, '#ff0000');
});
test('position moves the layout: anchor baseline at y, column middle at x', () => {
  const c = setup(); c.S.x = 500; c.S.y = 300; c.recompute();
  assert.equal(c.lineLayout()[0].y, 300);
  const xs = c.LAYOUT_X;
  assert.ok(Math.abs((Math.min(...xs.map(r=>r.x0)) + Math.max(...xs.map(r=>r.x1)))/2 - 500) < 1e-9);
});
test('the ruler zero is a fixed canvas point', () => {
  const c = setup(); c.S.x = 500; c.recompute();
  assert.deepEqual(plain(c.rulerZero()), {x:0, y:0});
});
test('a version 10 snapshot becomes one layer, once', () => {
  const c = setup();
  const old = {v:10, ink:'#123456', mode:'mesh', h:c.defaultHandles(), main:0, track:3,
               lines:[{text:'A', scale:100, gap:100}]};
  const s = c.migrateSettings(JSON.parse(JSON.stringify(old)));
  assert.equal(s.v, 11);
  assert.deepEqual(plain([s.layers.length, s.layers[0].ink, s.layers[0].mode, s.layers[0].track,
    s.layers[0].lines[0].text, s.layers[0].x, s.layers[0].y]), [1,'#123456','mesh',3,'A',0,0]);
  assert.equal(s.layers[0].lines[0].track, 3);
  assert.equal('lines' in s, false);
  assert.deepEqual(plain(c.migrateStateShape(JSON.parse(JSON.stringify(s)))), plain(s));
});
test('packState saves the selected layer as it is now', () => {
  const c = setup(); c.ensureLayers(); c.recompute(); c.S.lines[0].text = 'NEW';
  const p = c.packState();
  assert.equal(p.layers[0].lines[0].text, 'NEW');
  assert.deepEqual(['lines' in p, 'frame' in p.layers[0]], [false, false]);
});
test('loading a saved composition checks out its selected layer', () => {
  const c = two(setup());
  const saved = JSON.parse(JSON.stringify(c.packState())); saved.layer = 'b';
  const d = setup(); Object.keys(saved).forEach(k => { if(k in d.S) d.S[k] = saved[k]; });
  d.adoptLayers();
  assert.deepEqual(plain([d.S.layer, d.S.x, d.S.ink, d.S.lines[0].text]), ['b',300,'#ff0000','BBBBBB']);
});
test('fonts of every layer and of layered states count as in use', () => {
  const c = two(setup(['js/font-store.js']));
  c.layerRecord('b').lines[0].font = 'z';
  const ids = c.referencedFontIds(c.allLines(), [{state:{layers:[{lines:[{font:'b'}]}]}}]);
  assert.deepEqual(plain(ids.sort()), ['b','z']);
});
