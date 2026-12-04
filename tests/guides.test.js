const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/layers.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/geometry.js','js/handles.js','js/overlay.js','js/panes.js','js/rulers.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js'];
const c = load(FILES);

const guides = [{id:1, axis:'x', pos:10}, {id:2, axis:'y', pos:50}];
const zero = {x:100, y:0};
const snap = (pt, allow) => plain(c.snapPointToGuides(pt, guides, zero, 6, allow));

test('each axis snaps to the nearest guide within tolerance', () => {
  assert.deepEqual(snap({x:113,y:47}, {x:true,y:true}), {x:110,y:50,sx:true,sy:true});
  assert.deepEqual(snap({x:120,y:47}, {x:true,y:true}), {x:120,y:50,sx:false,sy:true});
});
test('a locked axis does not snap', () => {
  assert.deepEqual(snap({x:113,y:47}, {x:false,y:true}), {x:113,y:50,sx:false,sy:true});
});
test('undo restores points together with the frame size they were measured in', () => {
  const c = load(FILES);
  c.render = () => {}; c.buildLineRows = () => {}; c.PREV = {w:100, h:50};
  const before = c.undoSnapshot(), h0 = JSON.stringify(c.S.h);
  c.S.h.c10 = [2, -1]; c.PREV = {w:100, h:90};
  c.restoreSnapshot(before);
  assert.equal(JSON.stringify(c.S.h), h0);
  assert.deepEqual(plain(c.PREV), {w:100, h:50});
});
test('undo restores guides even when the number of fields has changed', () => {
  const c = load(FILES);
  c.render = () => {}; c.buildLineRows = () => {}; c.PREV = null;
  c.S.rulerGuides = [{id:1, axis:'x', pos:5}];
  const before = c.undoSnapshot();
  c.S.rulerGuides = []; c.S.lines.push({text:'z', gap:77});
  c.restoreSnapshot(before);
  assert.equal(c.S.rulerGuides.length, 1);
  assert.equal(c.S.lines[1].gap, 77);
});
