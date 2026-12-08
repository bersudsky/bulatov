const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/layers.js','js/bend.js','js/editor.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js','js/handles.js',
  'js/controls.js','js/reorder.js','js/lines-panel.js','js/selection-math.js','js/selection.js','js/block.js','js/layers-view.js','js/multi-edit.js','js/block-math.js','js/carry-over.js','js/storage.js'];
function setup(){
  const c = load(FILES);
  c.opentype = {parse:() => fakeFont(1000,700)};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);
  c.buildLineRows = () => {}; c.render = () => {}; c.refit = () => {}; c.finishTyping = () => {};
  c.S.lines = [{text:'AA', scale:100, vscale:100, gap:100, space:120, track:0},
               {text:'BB', scale:100, vscale:100, gap:100, space:120, track:50}];
  return c;
}
test('each field is laid out with its own tracking, beyond 10', () => {
  const c = setup();
  assert.deepEqual(plain(c.lineLayout().map(r => r.track)), [0,50]);
});
test('track edits the selected field only', () => {
  const c = setup(); c.ensureLayers();
  c.SEL = [c.S.layer];
  c.editSelected('track', -25);
  assert.deepEqual(plain(c.S.lines.map(l => l.track)), [-25, 50]);
  assert.equal(c.S.track, 0);
});
test('a new layer takes the track of the layer it was made from', () => {
  const c = setup();
  c.S.lines[0].track = 12;
  const r = c.addLayer(400);
  assert.equal(c.S.lines[0].track, 12);
  assert.equal(r.lines[0].track, 12);
});
test('an old save with a global track still opens with the same letter positions', () => {
  const c = setup();
  c.S.track = 3; c.S.lines = [{text:'AA', scale:100, vscale:100, gap:100, space:120}];
  const before = plain(c.lineLayout().map(r => r.track));
  const moved = c.migrateStateShape({track:3, lines:[{text:'AA', scale:100, vscale:100, gap:100, space:120}]});
  c.S.track = 0; c.S.lines = moved.layers[0].lines;
  assert.deepEqual(plain(c.lineLayout().map(r => r.track)), before);
  assert.deepEqual(before, [3]);
});
test('the global tracking, spacing and stretch controls are gone; four field inputs replace them', () => {
  const index = require('fs').readFileSync(__dirname + '/../index.html','utf8');
  ['trackN', 'softLeadN', 'vsAllN'].forEach(id => assert.ok(!index.includes('id="' + id + '"'), id));
  ['fCap', 'fLead', 'fTrack', 'fStretch'].forEach(id => assert.ok(index.includes('id="' + id + '"'), id));
  assert.ok(!/id="fTrack"[^>]*(min|max)=/.test(index));
});
test('old saves give every field the shared tracking; own values are kept', () => {
  const c = setup();
  assert.deepEqual(plain(c.migrateStateShape({track:3, lines:[{},{track:40}]}).layers.slice().reverse().map(r => r.lines[0].track)), [3,40]);
  assert.equal(c.migrateStateShape({lines:[{}]}).layers[0].lines[0].track, 0);
});
