/* Общая заготовка для проверок слоёв: приложение без браузера, шрифт с прямоугольником на букву. */
const {load, plain} = require('./load');
const {fakeFont} = require('./fakes');

const FILES = ['js/state.js','js/icons.js','js/colors.js','js/geometry.js','js/font-library.js','js/layers.js','js/selection-math.js','js/selection.js','js/block-math.js','js/block.js','js/bend.js','js/editor.js','js/metrics.js',
  'js/layout.js','js/curves.js','js/render.js','js/overlay.js','js/panes.js','js/rulers.js','js/letter-points.js','js/guide-math.js','js/guides.js','js/guide-popup.js','js/guide-sets.js',
  'js/leading.js','js/resize.js','js/boxes.js','js/layers-view.js','js/item-ops.js','js/marquee.js','js/caret.js','js/typing.js','js/viewport.js','js/handles.js',
  'js/controls.js','js/view-toggles.js','js/reorder.js','js/lines-panel.js','js/carry-over.js','js/storage.js'];

function boxFont(width){
  const f = fakeFont(1000, 700);
  f.charToGlyph = () => ({advanceWidth:width});
  f.getPath = (ch,x,y,size) => { const w = size*width/1000; return {commands:[{type:'M',x:x,y:y},{type:'L',x:x+w,y:y},
    {type:'L',x:x+w,y:y-size*0.7},{type:'L',x:x,y:y-size*0.7},{type:'Z'}]}; };
  return f;
}
const bytes = s => new TextEncoder().encode(s).buffer;

function setup(extra, globals){
  const c = load(FILES.concat((extra || []).filter(f => FILES.indexOf(f) < 0)), globals);
  const narrow = boxFont(500), wide = boxFont(1000);
  c.opentype = {parse: buf => Buffer.from(buf).toString() === 'W' ? wide : narrow};
  c.setDefaultFont(c.registerFont(bytes('A'), 'a').id);
  c.buildLineRows = () => {}; c.syncUI = () => {};
  c.render = () => { c.followSelection(); c.recompute(); if(c.font) c.settleBends(c.visibleShapes()); }; c.refit = () => c.recompute();
  c.S.size = 100; c.S.main = 0;
  c.S.lines = [{text:'A', scale:100, vscale:100, gap:100, space:120, font:null}];
  /* прежние проверки работают со слоем под рукой — он выделен */
  c.ensureLayers(); c.SEL = [c.S.layer];
  c.useWideFont = () => c.setDefaultFont(c.registerFont(bytes('W'), 'w').id);
  /* верхнее ребро рабочего слоя, выделен он или нет */
  const corner = k => { const bb = c.geo.bb, q = c.skewUV(c.S.skew, bb, c.S.h[k][0], c.S.h[k][1]); return [bb.x+q[0]*bb.w, bb.y+q[1]*bb.h]; };
  c.cornerAngle = () => { const a = corner('c00'), b = corner('c10'); return Math.atan2(b[1]-a[1], b[0]-a[0]); };
  return c;
}
/* второй слой «b» поверх первого или в стороне */
function two(c, over){
  c.ensureLayers(); c.S.layers[0].uid = c.S.layer = 'l1'; c.recompute();
  c.S.layers.push(Object.assign({uid:'b', visible:true, frame:null, x:300, y:200, ink:'#ff0000',
    lines:[{text:'BBBBBB', scale:50, vscale:100, gap:100, space:120, font:null}], main:0,
    h:c.defaultHandles(), mode:'mesh', box:'metrics', capBox:true, track:0, softLead:120, vscaleAll:100, kern:true}, over));
  c.recompute();
  c.SEL = ['l1'];
  return c;
}
module.exports = {setup, two, plain};
