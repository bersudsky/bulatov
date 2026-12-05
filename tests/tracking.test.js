const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');
const FILES = ['js/state.js','js/layers.js','js/undo.js','js/bend.js','js/editor.js','js/geometry.js','js/font-library.js','js/metrics.js','js/layout.js',
  'js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js','js/handles.js',
  'js/controls.js','js/reorder.js','js/lines-panel.js','js/block-math.js','js/carry-over.js','js/storage.js'];
function setup(){
  const c = load(FILES);
  c.opentype = {parse:() => fakeFont(1000,700)};
  c.setDefaultFont(c.registerFont(new TextEncoder().encode('A').buffer,'a').id);
  c.buildLineRows = () => {}; c.render = () => {}; c.refit = () => {};
  c.S.lines = [{text:'AA', scale:100, vscale:100, gap:100, space:120, track:0},
               {text:'BB', scale:100, vscale:100, gap:100, space:120, track:50}];
  return c;
}
test('each field is laid out with its own tracking, beyond 10', () => {
  const c = setup();
  assert.deepEqual(plain(c.lineLayout().map(r => r.track)), [0,50]);
});
test('the common Tracking control sets every field', () => {
  const c = setup(); c.setAllTracking(-25);
  assert.equal(c.S.track, -25);
  assert.deepEqual(plain(c.S.lines.map(l => l.track)), [-25,-25]);
});
test('old saves give every field the shared tracking; own values are kept', () => {
  const c = setup();
  assert.deepEqual(plain(c.migrateStateShape({track:3, lines:[{},{track:40}]}).layers[0].lines.map(l => l.track)), [3,40]);
  assert.equal(c.migrateStateShape({lines:[{}]}).layers[0].lines[0].track, 0);
});
test('a tracking chip is in the field block, without limits', () => {
  const html = require('fs').readFileSync(__dirname + '/../js/lines-panel.js','utf8');
  assert.match(html, /data-f="track" type="number" step="0\.1" value=/);
  const index = require('fs').readFileSync(__dirname + '/../index.html','utf8');
  assert.ok(!/id="trackN"[^>]*(min|max)=/.test(index));
});
