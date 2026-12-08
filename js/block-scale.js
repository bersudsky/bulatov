/* Scaling a whole block: every member's type size and place, the gap and the block's own anchor, around the block's centre. */
"use strict";

var SCALE_MIN = 10, SCALE_MAX = 1000;       /* percent of the current size, one step */

/* what one step changes: block anchor and gap, every member's place and every field's size */
function blockScaleSnapshot(id){
  ensureLayers(); stowLayer();
  var b = blockById(id);
  return JSON.stringify({op:'blockscale', id:id, sel:selected(), inside:entered(),
    block:{x:b.x, top:b.top, gap:b.gap},
    layers:blockMembers(id).map(function(r){
      return {uid:r.uid, x:r.x, y:r.y, scales:layerLines(r).map(function(L){ return L.scale; })};
    })});
}
function restoreBlockScale(u){
  ensureLayers(); stowLayer();
  var b = blockById(u.id); if(!b) return;
  b.x = u.block.x; b.top = u.block.top; b.gap = u.block.gap;
  u.layers.forEach(function(w){
    var r = layerRecord(w.uid); if(!r) return;
    setPlace(w.uid, w.x, w.y);
    layerLines(r).forEach(function(L, i){ if(i < w.scales.length) L.scale = w.scales[i]; });
  });
  SEL = u.sel; INSIDE = u.inside;
}
/* f times bigger around the centre of the block's frame. False: nothing to scale */
function scaleBlock(id, f){
  var b = blockById(id), bounds = b && blockBounds(id);
  if(!bounds || !(f > 0) || f === 1) return false;
  finishTyping();
  var step = blockScaleSnapshot(id);
  var cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.top + bounds.bottom) / 2;
  b.x = scaleAbout(cx, b.x, f); b.top = scaleAbout(cy, b.top, f); b.gap = b.gap * f;
  blockMembers(id).forEach(function(r){
    var p = layerPlace(r.uid);
    setPlace(r.uid, scaleAbout(cx, p.x, f), scaleAbout(cy, p.y, f));
    layerLines(r).forEach(function(L){ L.scale = scaledSize(L.scale, f); });
  });
  pushUndo(step);
  recompute();
  return true;
}

/* ---------- the field on the island ---------- */
var navScale = document.getElementById('navScale');
var navScaleWrap = document.getElementById('navScaleWrap');
/* shown only for a selected block: the item the tool acts on */
function syncBlockScale(){
  var on = !!focusBlock();
  navScaleWrap.hidden = !on;
  if(!on || document.activeElement === navScale) return;
  navScale.value = 100;
}
function applyBlockScale(){
  var id = focusBlock(), v = parseFloat(navScale.value);
  navScale.value = 100;
  if(!id || isNaN(v)) return;
  v = Math.max(SCALE_MIN, Math.min(SCALE_MAX, v));
  if(scaleBlock(id, v / 100)) settle();
}
navScale.addEventListener('change', applyBlockScale);
navScale.addEventListener('keydown', function(ev){
  if(ev.key === 'Enter'){ ev.preventDefault(); applyBlockScale(); navScale.blur(); }
  if(ev.key === 'Escape'){ navScale.value = 100; navScale.blur(); }
  ev.stopPropagation();                      /* typing a number must not trigger canvas shortcuts */
});
