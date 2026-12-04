const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js','js/block-panel.js'];
const one = () => { const c = two(setup(EXTRA)); c.S.mode = 'mesh'; c.recompute(); return c; };
const deg = r => r*180/Math.PI;
const close = (a, b, eps) => assert.ok(Math.abs(a-b) < (eps || 1e-6), a+' != '+b);
/* углы на экране: стойка от вертикали, базовая от горизонтали */
const lean = c => { const a = c.hPos('c00'), b = c.hPos('c01'); return deg(Math.atan2(a[0]-b[0], b[1]-a[1])); };
const rise = c => { const a = c.hPos('c01'), b = c.hPos('c11'); return deg(Math.atan2(a[1]-b[1], b[0]-a[0])); };

[[20,0],[0,13],[20,13],[-15,-8]].forEach(([x,y]) => {
  test('skew '+x+', '+y+' gives those angles on screen', () => {
    const c = one(); c.S.skew = {x:x, y:y}; c.recompute();
    close(lean(c), x); close(rise(c), y);
  });
});
test('skew keeps the centre and the parallelogram, and the letters follow it', () => {
  const c = one(); const flat = plain(c.geo.warped);
  c.S.skew = {x:20, y:13}; c.recompute();
  const b = c.geo.bb, p = c.warpUV(0.5, 0.5);
  close(p[0], 0.5); close(p[1], 0.5);
  const cx = b.x+b.w/2, cy = b.y+b.h/2, q = flat[0][0], w = c.geo.warped[0][0];
  close(w[0], q[0] - (q[1]-cy)*Math.tan(20*Math.PI/180));
  close(w[1], q[1] - (q[0]-cx)*Math.tan(13*Math.PI/180));
});
test('unskew inverts skew', () => {
  const c = one(), box = {x:0, y:0, w:700, h:90}, s = {x:44, y:44};
  const q = c.skewUV(s, box, 0.2, 0.9), p = c.unskewUV(s, box, q[0], q[1]);
  close(p[0], 0.2, 1e-4); close(p[1], 0.9, 1e-4);
});
test('changing the text keeps the angles', () => {
  const c = one(); c.S.skew = {x:20, y:13}; c.recompute();
  c.S.lines[0].text = 'AAAAAAAAAA'; c.recompute();
  close(lean(c), 20); close(rise(c), 13);
});
test('skew leaves the stored points alone', () => {
  const c = one(); c.S.h.c10 = [1.1,-0.4]; c.recompute();
  const h = plain(c.S.h);
  c.S.skew = {x:20, y:13}; c.recompute(); c.S.skew = {x:0, y:0}; c.recompute();
  assert.deepEqual(plain(c.S.h), h);
});
['mesh','persp'].forEach(mode => {
  test('a corner dragged over skew lands under the pointer, '+mode, () => {
    const c = one(); c.S.mode = mode; c.S.skew = {x:20, y:13}; c.S.snap = false; c.recompute();
    const at = c.hPos('c10');
    const h = c.pointTarget({x:at[0]+30, y:at[1]-45});
    c.S.h.c10 = h; c.recompute();
    const now = c.hPos('c10');
    close(now[0], at[0]+30); close(now[1], at[1]-45);
  });
});
test('a block member lies flat whatever its skew', () => {
  const c = one(); const d = c.geo.d;
  c.S.skew = {x:20, y:13}; c.S.blocks = [{id:'k', auto:false, gap:20, align:'center', x:0, top:0}]; c.S.blk = 'k'; c.recompute();
  assert.deepEqual(plain(c.warpUV(0, 0)), [0,0]);
});
/* блок из обоих слоёв выделен: изгиб — его */
function grouped(c){
  const id = c.groupItems(['l1','b']); c.setSelection([id]); c.settleBends(c.visibleShapes());
  return c.blockById(id);
}
test('a block has its own skew and its members lie flat', () => {
  const c = one(); c.S.skew = {x:30, y:0}; const b = grouped(c); c.selectLayer('l1');
  assert.deepEqual(plain(c.warpUV(0, 0)), [0,0]);
  b.skew = {x:20, y:13}; c.recompute(); c.settleBends(c.visibleShapes());
  const r = c.bendBox(b.id), p = c.blockMapper(b, r)([r.x, r.y]);
  close(p[0], r.x + r.h/2*Math.tan(20*Math.PI/180));
  close(p[1], r.y + r.w/2*Math.tan(13*Math.PI/180));
  c.screenToCanvas = (x, y) => ({x:x, y:y}); c.canvasToScreen = (x, y) => ({x:x, y:y});
  const back = c.flatCanvas({x:p[0], y:p[1]});
  close(back.x, r.x, 0.01); close(back.y, r.y, 0.01);
});
test('exported SVG carries the skew', () => {
  const c = one(); const a = c.svgString();
  c.S.skew = {x:20, y:0}; c.recompute();
  assert.notEqual(c.svgString(), a);
});
test('a block corner dragged over skew lands under the pointer', () => {
  const c = one(); const b = grouped(c); c.S.snap = false;
  b.skew = {x:20, y:13}; c.recompute(); c.settleBends(c.visibleShapes());
  const at = c.hPos('c10');
  b.h.c10 = c.pointTarget({x:at[0]+30, y:at[1]-45});
  const now = c.hPos('c10');
  close(now[0], at[0]+30); close(now[1], at[1]-45);
});
