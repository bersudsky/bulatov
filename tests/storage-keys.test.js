const test = require('node:test'), assert = require('node:assert/strict');
const {open} = require('./golden-setup');
const {SAVES} = require('./fixtures/saves-v12');
const wait = ms => new Promise(r => setTimeout(r, ms));

test('new version reads today\'s save and writes only the new name', async () => {
  const c = await open(SAVES.plain()), old = c.store['typewarp:state'];
  c.scheduleSave(); await wait(800);
  assert.equal(c.store['typewarp:state'], old);
  assert.equal(JSON.parse(c.store['typewarp:state2']).layers.length, 2);
});
test('a new save wins over the old one', async () => {
  const c = await open(SAVES.plain());
  c.store['typewarp:state2'] = JSON.stringify(SAVES.block());
  await c.restore();
  assert.equal(c.S.layers.length, 3);
});
test('Clear marks the canvas as cleared and leaves the old save and the states', async () => {
  const c = await open(SAVES.plain());
  c.store['typewarp:state2'] = '{}'; c.store['typewarp:presets'] = '[]';
  c.fontStore = {clear(){}}; c.renderFontsPanel = () => {};
  c.forgetAll();
  assert.deepEqual(Object.keys(c.store).sort(), ['typewarp:presets', 'typewarp:state', 'typewarp:state2']);
  assert.equal(JSON.parse(c.store['typewarp:state2']).cleared, true);
});
test('states are read from the old list and written only to the new one', async () => {
  const c = await open(SAVES.plain());
  const old = JSON.stringify([{name:'one', state:SAVES.plain(), ar:2}]);
  c.store['typewarp:presets'] = old;
  await c.loadPresets();
  c.removePreset(0);
  assert.equal(c.store['typewarp:presets'], old);
  assert.equal(c.store['typewarp:presets2'], '[]');
  await c.loadPresets();
  assert.equal(c.PRESETS.length, 0);
});
