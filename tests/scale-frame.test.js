const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const near = (a, b, eps) => assert.ok(Math.abs(a - b) < (eps || 0.01), a + ' vs ' + b);

/* ---------- the pure frame ---------- */
test('eight handles: corners and the middles of the sides', () => {
  const c = setup();
  const hs = c.frameHandles({x0:0, y0:0, x1:200, y1:100});
  assert.deepEqual(plain(hs.map(h => [h.id, h.x, h.y])),
    [['nw',0,0],['ne',200,0],['se',200,100],['sw',0,100],['n',100,0],['e',200,50],['s',100,100],['w',0,50]]);
});
test('the anchor is the opposite corner or side, or the middle with Option', () => {
  const c = setup(), r = {x0:0, y0:0, x1:200, y1:100};
  assert.deepEqual(plain(c.handleAnchor(r, 'nw', false)), {x:200, y:100});
  assert.deepEqual(plain(c.handleAnchor(r, 'e', false)), {x:0, y:50});
  assert.deepEqual(plain(c.handleAnchor(r, 's', false)), {x:100, y:0});
  assert.deepEqual(plain(c.handleAnchor(r, 'se', true)), {x:100, y:50});
});
test('a corner follows the diagonal, a side only its own axis', () => {
  const c = setup(), a = {x:0, y:0};
  assert.equal(c.handleFactor('se', a, {x:100, y:50}, {x:200, y:100}), 2);
  assert.equal(c.handleFactor('e', a, {x:100, y:50}, {x:150, y:900}), 1.5);
  assert.equal(c.handleFactor('s', a, {x:100, y:50}, {x:-900, y:25}), 0.5);
  assert.equal(c.handleFactor('se', a, a, {x:5, y:5}), 1);
});
test('a press takes a corner before a side, a side along its line, nothing inside', () => {
  const c = setup(), r = {x0:0, y0:0, x1:200, y1:100};
  assert.equal(c.pickFrameHandle(r, {x:8, y:8}, 16, 6).id, 'nw');
  assert.equal(c.pickFrameHandle(r, {x:100, y:96}, 16, 6).id, 's');
  assert.equal(c.pickFrameHandle(r, {x:60, y:3}, 16, 6).id, 'n');
  assert.equal(c.pickFrameHandle(r, {x:100, y:50}, 16, 6), null);
  assert.equal(c.pickFrameHandle(r, {x:300, y:50}, 16, 6), null);
});
test('factors are held between 10% and 1000%, and whole percent with Snapping', () => {
  const c = setup();
  assert.equal(c.clampFactor(-2, 0.1, 10, false), 0.1);
  assert.equal(c.clampFactor(50, 0.1, 10, false), 10);
  assert.equal(c.clampFactor(1.23456, 0.1, 10, true), 1.23);
});

/* ---------- on the canvas ---------- */
const make = () => {
  const c = two(setup()); c.unitsPerPx = () => 1; c.drawOverlay = () => {};
  c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.S.snap = false;
  return c;
};
const ev = (p, extra) => Object.assign({clientX:p.x, clientY:p.y}, extra);
/* press handle id of the selection, drag it by (dx, dy) */
function drag(c, id, dx, dy, extra){
  const r = c.scaleScreenRect(c.selected()), h = c.frameHandles(r).filter(x => x.id === id)[0];
  const hit = c.overlayHit({x:h.x, y:h.y});
  assert.equal(hit && hit.key, 'scale-' + id);
  const s = hit.start(ev(h, extra));
  s.move(ev({x:h.x + dx, y:h.y + dy}, extra));
  return {s, r};
}
const drawn = (c, order) => {
  const out = [];
  const keep = c.svgEl;
  c.svgEl = (tag, attrs) => { out.push(attrs); return {textContent:''}; };
  try { c.OVERLAY_LAYERS.filter(l => l.order === order)[0].draw({}); } finally { c.svgEl = keep; }
  return out;
};

test('Select shows the outline of a layer but no scale handles; Scale shows the frame and its handles', () => {
  const c = make(); c.selectLayer('b');
  assert.equal(c.overlayHit(c.frameHandles(c.scaleScreenRect(['b']))[2]), null, 'no handle to take in Select');
  assert.equal(drawn(c, 72).length, 0);
  assert.ok(drawn(c, 70).some(a => a['data-field'] !== undefined), 'the outline stays');
  assert.ok(!drawn(c, 70).some(a => a['data-size'] !== undefined), 'no size corners');
  c.setTool('scale');
  const marks = drawn(c, 72);
  assert.ok(marks.some(a => a['data-scale-frame'] !== undefined));
  assert.ok(marks.filter(a => a['data-scale']).length >= 4);
  assert.equal(drawn(c, 70).length, 0, 'one frame, not two');
});
test('dragging a corner keeps the opposite corner on screen; one undo step', () => {
  const c = make(); c.setSelection(['b']); c.setTool('scale');
  const n = c.UNDO.length, size = c.layerLines(c.layerRecord('b'))[0].scale;
  const {s, r} = drag(c, 'se', 60, 30);
  const now = c.scaleScreenRect(['b']);
  near(now.x0, r.x0); near(now.y0, r.y0);
  assert.ok(now.x1 > r.x1 + 20);
  s.end({});
  assert.equal(c.UNDO.length, n + 1);
  assert.ok(c.layerLines(c.layerRecord('b'))[0].scale > size);
  c.undo(); c.recompute();
  assert.equal(c.layerLines(c.layerRecord('b'))[0].scale, size);
  assert.deepEqual(plain(c.scaleScreenRect(['b'])), plain(r));
});
test('a side keeps the opposite side and scales evenly', () => {
  const c = make(); c.setSelection(['b']); c.setTool('scale');
  const {s, r} = drag(c, 'w', -50, 0);
  const now = c.scaleScreenRect(['b']);
  near(now.x1, r.x1); near((now.y0 + now.y1) / 2, (r.y0 + r.y1) / 2);
  const f = (now.x1 - now.x0) / (r.x1 - r.x0);
  near((now.y1 - now.y0) / (r.y1 - r.y0), f);
  s.end({});
});
test('with Option the middle stays; pressing or letting go of Option mid-drag switches at once', () => {
  const c = make(); c.setSelection(['b']); c.setTool('scale');
  const {s, r} = drag(c, 'se', 60, 30, {altKey:true});
  let now = c.scaleScreenRect(['b']);
  near((now.x0 + now.x1) / 2, (r.x0 + r.x1) / 2); near((now.y0 + now.y1) / 2, (r.y0 + r.y1) / 2);
  c.onScaleAlt({key:'Alt', type:'keyup', preventDefault(){}});
  now = c.scaleScreenRect(['b']);
  near(now.x0, r.x0); near(now.y0, r.y0);
  c.onScaleAlt({key:'Alt', type:'keydown', preventDefault(){}});
  now = c.scaleScreenRect(['b']);
  near((now.x0 + now.x1) / 2, (r.x0 + r.x1) / 2);
  s.end({});
  assert.equal(c.SCALE_DRAG, null);
});
test('Escape (cancel) puts everything back and leaves no step', () => {
  const c = make(); c.setSelection(['b']); c.setTool('scale');
  const n = c.UNDO.length, place = plain(c.layerPlace('b'));
  const {s, r} = drag(c, 'nw', -40, -40);
  s.cancel(); c.recompute();
  assert.equal(c.UNDO.length, n);
  assert.deepEqual(plain(c.layerPlace('b')), place);
  assert.deepEqual(plain(c.scaleScreenRect(['b'])), plain(r));
});
test('the readout shows the percent', () => {
  const c = make(); c.setSelection(['l1', 'b']); c.setTool('scale');
  const {s} = drag(c, 'se', 80, 40);
  assert.match(c.READOUT, /Scale <b>\d+%<\/b>/);
  s.end({});
});
test('a press away from the handles selects and moves as with Select', () => {
  const c = make(); c.setSelection(['b']); c.setTool('scale');
  const r = c.scaleScreenRect(['b']);
  const hit = c.overlayHit({x:(r.x0 + r.x1) / 2, y:(r.y0 + r.y1) / 2});
  assert.ok(!hit || !/^scale/.test(hit.key));
});
test('several items: the far corner of their common frame stays', () => {
  const c = make(); c.setSelection(['l1', 'b']); c.setTool('scale');
  const {s, r} = drag(c, 'nw', -30, -30);
  const now = c.scaleScreenRect(['l1', 'b']);
  near(now.x1, r.x1); near(now.y1, r.y1);
  s.end({});
});
test('a block scales its gap too, and its far corner stays', () => {
  const c = make(); c.SEL = [];
  const id = c.groupItems(['l1', 'b']); c.blockById(id).gap = 20; c.recompute();
  c.setSelection([id]); c.setTool('scale');
  const {s, r} = drag(c, 'ne', 40, -40);
  const now = c.scaleScreenRect([id]);
  near(now.x0, r.x0, 0.6); near(now.y1, r.y1, 0.6);
  assert.ok(c.blockById(id).gap > 20);
  s.end({});
});
test('a member of an auto layout block keeps its place from the block', () => {
  const c = make(); c.SEL = [];
  const id = c.groupItems(['l1', 'b']); c.blockById(id).auto = true; c.recompute();
  c.setSelection(['b'], id); c.setTool('scale');
  const writes = [], keep = c.setPlace;
  c.setPlace = (uid, x, y) => { if(uid === 'b' && !c.SETTLING) writes.push(uid); return keep(uid, x, y); };
  const {s} = drag(c, 'se', 40, 40);
  s.end({});
  c.setPlace = keep;
  assert.deepEqual(writes, []);
  assert.ok(c.layerLines(c.layerRecord('b'))[0].scale > 50);
});
test('a member of a bent block keeps its far corner close on screen', () => {
  const c = make(); c.SEL = [];
  const id = c.groupItems(['l1', 'b']); c.recompute();
  c.blockById(id).h.c10 = [1, -0.3]; c.render();
  c.setSelection(['b'], id); c.setTool('scale');
  const {s, r} = drag(c, 'se', 30, 30);
  s.move(ev({x:r.x1 + 31, y:r.y1 + 31}));          /* a second move refines the correction */
  const now = c.scaleScreenRect(['b']);
  near(now.x0, r.x0, 1.5); near(now.y0, r.y0, 1.5);
  s.end({});
});
