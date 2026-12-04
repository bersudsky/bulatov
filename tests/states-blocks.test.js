const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const {SAVES} = require('./fixtures/saves-v12');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/block-panel.js','js/layers-panel.js','js/export.js','js/presets.js'];

/* два слоя в изогнутом блоке и свободный третий */
function make(){
  const c = two(setup(EXTRA)); c.SEL = [];
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid:'c', x:-600, y:-400}));
  c.recompute();
  c.id = c.groupItems(['l1','b']);
  const b = c.blockById(c.id); b.mode = 'mesh'; b.h.c10 = [1,-0.5]; b.skew = {x:8, y:0};
  c.setSelection([]); c.S.expFrame = false;
  return c;
}
const shape = c => JSON.stringify([c.S.blocks.map(b => [b.h, b.skew, b.mode, b.auto]), c.orderList()]);
const apply = (c, state) => { c.PRESETS = c.migratePresets([{name:'s', state:JSON.parse(JSON.stringify(state))}]); c.applyPreset(0); };

test('a state keeps blocks and their bends', () => {
  const c = make(), svg = c.svgString(), st = c.presetSnapshot(), was = shape(c);
  c.ungroup(c.id); apply(c, st);
  assert.equal(shape(c), was);
  assert.equal(c.svgString(), svg);
});
test('an old state with a Plane applies as a block', () => {
  const c = make(); const old = SAVES.planeFree(); delete old.v;
  apply(c, old);
  assert.deepEqual(plain([c.S.blocks.length, c.S.blocks[0].auto, c.orderList().map(i => i.blk)]), [1,false,['b1','b1']]);
});
test('applying a state without blocks clears them', () => {
  const c = make(); apply(c, SAVES.plain());
  assert.deepEqual(plain([c.S.blocks, c.orderList().map(i => i.blk)]), [[], ['','']]);
});
test('applying a state undoes back to the blocks', () => {
  const c = make(), was = shape(c); apply(c, SAVES.plain()); c.undo();
  assert.equal(shape(c), was);
});
test('a mirrored set flips the bend of a block and moves it as one', () => {
  const c = make(); const items = c.mirrorItems(), a = items[0].state, m = items[1].state;
  assert.deepEqual(plain([m.blocks[0].h.c00, m.blocks[0].skew]), [[0,-0.5], {x:-8,y:0}]);
  const dx = ['l1','b'].map(u => m.layers.find(r => r.uid === u).x - a.layers.find(r => r.uid === u).x);
  assert.ok(Math.abs(dx[0] - dx[1]) < 1e-9);
  assert.ok(Math.abs(dx[0]) > 1);
});
test('mirroring twice gives the same composition', () => {
  const c = make(), svg = c.svgString();
  apply(c, c.mirrorItems()[1].state);
  assert.notEqual(c.svgString(), svg);
  apply(c, c.mirrorItems()[1].state);
  const nums = s => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number);
  const got = nums(c.svgString()), want = nums(svg);
  assert.equal(got.length, want.length);
  got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.05, i + ': ' + v + ' vs ' + want[i]));
});
test('Reset all keeps blocks and the auto switch and straightens them', () => {
  const c = make(); c.setAuto(c.id, true); c.resetAllSettings();
  assert.deepEqual(plain(c.S.blocks.map(b => [b.id, b.auto, b.h.c10, b.skew])), [[c.id, true, [1,0], {x:0,y:0}]]);
});
test('a state icon shows one outline for a block, bent', () => {
  const c = make(), bent = c.presetIcon(c.presetSnapshot(), 4, c.layerBoxes());
  c.blockById(c.id).h.c10 = [1,0];
  const straight = c.presetIcon(c.presetSnapshot(), 4, c.layerBoxes());
  assert.notEqual(bent, straight);
  assert.equal((bent.match(/Z/g) || []).length, 2);
});
