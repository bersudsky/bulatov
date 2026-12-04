const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];
const straight = () => ({c00:[0,0], t1:[1/3,0], t2:[2/3,0], c10:[1,0], r1:[1,1/3], r2:[1,2/3], c11:[1,1],
  b2:[2/3,1], b1:[1/3,1], c01:[0,1], l2:[0,2/3], l1:[0,1/3]});
const curved = () => Object.assign(straight(), {t1:[0.3,-0.4]});
const corners = ['c00','c10','c11','c01'];

test('a curved shape is straightened and the 12 points are kept beside it', () => {
  const c = setup();
  const s = c.migrateStateShape({lines:[{text:'a'}], h:curved()});
  const r = s.layers[0];
  assert.deepEqual(plain(Object.keys(r.h)), corners);
  assert.deepEqual(plain([r.h.c10, r.curved]), [[1,0], curved()]);
  assert.deepEqual(plain(r.skew), {x:0, y:0});
  assert.deepEqual(plain(c.migrateStateShape(plain(s))), plain(s));
});
test('straight 12 points leave nothing behind, also when the corners were moved', () => {
  const c = setup();
  const h = straight();
  h.c10 = [1,-0.6]; h.t1 = [1/3,-0.2]; h.t2 = [2/3,-0.4]; h.r1 = [1,-0.6+1.6/3]; h.r2 = [1,-0.6+3.2/3];
  const r = c.migrateStateShape({lines:[{text:'a'}], h:h}).layers[0];
  assert.deepEqual(plain([Object.keys(r.h), r.h.c10, 'curved' in r]), [corners,[1,-0.6],false]);
});
test('every layer and the plane are straightened', () => {
  const c = setup();
  const s = c.migrateStateShape({layers:[{uid:'a', lines:[], h:straight()}, {uid:'b', lines:[], h:curved()}],
    plane:{on:true, h:curved()}});
  assert.deepEqual(plain([Object.keys(s.layers[0].h).length, Object.keys(s.layers[1].h).length,
    Object.keys(s.blocks[0].h).length, s.blocks[0].curved.t1, s.blocks[0].skew]), [4,4,4,[0.3,-0.4],{x:0,y:0}]);
});
test('settings of version 11 become version 13', () => {
  const c = setup();
  const s = c.migrateSettings({v:11, layers:[{uid:'a', lines:[], h:curved()}], layer:'a'});
  assert.equal(s.v, 13);
  assert.equal(c.STRAIGHTENED > 0, true);
});
test('kept originals survive saving, duplication and states', () => {
  const c = two(setup(EXTRA));
  const id = c.groupItems(['l1','b']);
  c.layerRecord('l1').curved = curved(); c.blockById(id).curved = curved();
  assert.deepEqual(plain(c.packState().layers[0].curved), curved());
  const st = c.presetSnapshot();
  assert.deepEqual(plain(st.blocks[0].curved), curved());
  const d = c.duplicateLayer('l1');
  assert.deepEqual(plain(d.curved), curved());
  delete c.blockById(id).curved;
  c.PRESETS = [{name:'s', state:st}]; c.applyPreset(0);
  assert.deepEqual(plain([c.blockById(id).curved, c.layerRecord('l1').curved]), [curved(), curved()]);
});
test('sets are migrated too', () => {
  const c = two(setup(EXTRA));
  const list = c.migratePresets([{name:'s', items:[{state:{lines:[{text:'a'}], h:curved()}}]}]);
  assert.equal(Object.keys(list[0].items[0].state.layers[0].h).length, 4);
});
