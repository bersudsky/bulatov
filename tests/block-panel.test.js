const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/block-panel.js','js/export.js','js/presets.js'];
const make = () => two(setup(EXTRA));

test('the list offers Block and lights it for members', () => {
  const c = make(); assert.equal((c.layerRowsHTML().match(/data-act="block"/g)||[]).length, 2);
  c.toggleBlockAction('l1');
  assert.equal((c.layerRowsHTML().match(/lyrblk on/g)||[]).length, 1);
});
test('the Block row shows only while there is a member, the hint only with Plane off', () => {
  const c = make(), el = id => c.document.getElementById(id);
  c.syncBlockUI(); assert.equal(el('blockRow').hidden, true);
  c.toggleBlockAction('l1'); c.syncBlockUI();
  assert.deepEqual([el('blockRow').hidden, el('blockHint').hidden, el('resetHandles').disabled], [false,false,true]);
  c.togglePlane(); c.syncBlockUI();
  assert.deepEqual([el('blockHint').hidden, el('resetHandles').disabled], [true,false]);
});
test('a state holds the block; one saved before it opens with none', () => {
  const c = make(); c.toggleBlockAction('l1'); c.toggleBlockAction('b');
  const st = c.presetSnapshot(), old = JSON.parse(JSON.stringify(st));
  delete old.block; old.layers.forEach(r => delete r.stack);
  c.PRESETS = [{name:'old', state:old}, {name:'new', state:st}];
  c.applyPreset(0); assert.equal(c.blockMembers().length, 0);
  c.applyPreset(1); assert.equal(c.blockMembers().length, 2);
});
test('a mirrored set with Plane off moves the block as one unit', () => {
  const c = make();
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.layerRecord('b'))), {uid:'f', x:600}));
  c.toggleBlockAction('l1'); c.toggleBlockAction('b');
  const [orig, flipped] = c.mirrorItems();
  const m = st => st.layers.filter(r => r.stack);
  assert.equal(flipped.state.block.align, orig.state.block.align);
  assert.notEqual(flipped.state.block.x, orig.state.block.x);
  assert.deepEqual(plain(m(flipped.state).map(r => r.h)), plain(m(orig.state).map(r => r.h)));
  /* вариант применяется как нарисован: расстановка его не сдвигает */
  const want = m(flipped.state).map(r => [r.uid, Math.round(r.x*100)/100, Math.round(r.y*100)/100]);
  c.PRESETS = [{name:'set', items:[orig, flipped]}]; c.applyPreset(0, 1);
  const got = c.packState().layers.filter(r => r.stack).map(r => [r.uid, Math.round(r.x*100)/100, Math.round(r.y*100)/100]);
  assert.deepEqual(plain(got), plain(want));
});
