/* The Scale tool's frame in screen pixels: its eight handles, which one a press takes, the point that stays, the factor of a drag. Pure. */
"use strict";

/* handles around the screen rect r = {x0, y0, x1, y1}: corners first, then the middles of the sides.
   u, v: where on the rect (0 left or top, 1 right or bottom) */
var FRAME_HANDLES = [
  {id:'nw', u:0, v:0, cursor:'nwse-resize'}, {id:'ne', u:1, v:0, cursor:'nesw-resize'},
  {id:'se', u:1, v:1, cursor:'nwse-resize'}, {id:'sw', u:0, v:1, cursor:'nesw-resize'},
  {id:'n', u:0.5, v:0, cursor:'ns-resize'}, {id:'e', u:1, v:0.5, cursor:'ew-resize'},
  {id:'s', u:0.5, v:1, cursor:'ns-resize'}, {id:'w', u:0, v:0.5, cursor:'ew-resize'}];
function handleSpec(id){ return FRAME_HANDLES.filter(function(h){ return h.id === id; })[0] || null; }
function isCornerHandle(id){ return id.length === 2; }
function rectAt(r, u, v){ return {x:r.x0 + (r.x1-r.x0)*u, y:r.y0 + (r.y1-r.y0)*v}; }
/* every handle with its screen point */
function frameHandles(r){
  return FRAME_HANDLES.map(function(h){
    var p = rectAt(r, h.u, h.v);
    return {id:h.id, x:p.x, y:p.y, cursor:h.cursor, corner:isCornerHandle(h.id)};
  });
}
/* the point that stays while handle id is dragged: the opposite corner or side, or the middle (Option) */
function handleAnchor(r, id, centred){
  var h = handleSpec(id);
  if(centred || !h) return rectAt(r, 0.5, 0.5);
  return rectAt(r, 1 - h.u, 1 - h.v);
}
/* the handle a press at p takes: a corner within radius, else a side's middle within radius, else a
   side itself within edge pixels of its line. null: none */
function pickFrameHandle(r, p, radius, edge){
  var best = null;
  frameHandles(r).forEach(function(h){
    var d = Math.hypot(h.x - p.x, h.y - p.y);
    if(d > radius) return;
    if(!best || (h.corner !== best.corner ? h.corner : d < best.d)) best = {id:h.id, d:d, cursor:h.cursor};
  });
  if(best) return best;
  var sides = [{id:'n', d:Math.abs(p.y - r.y0), along:p.x >= r.x0 && p.x <= r.x1},
               {id:'s', d:Math.abs(p.y - r.y1), along:p.x >= r.x0 && p.x <= r.x1},
               {id:'w', d:Math.abs(p.x - r.x0), along:p.y >= r.y0 && p.y <= r.y1},
               {id:'e', d:Math.abs(p.x - r.x1), along:p.y >= r.y0 && p.y <= r.y1}];
  sides.forEach(function(s){
    if(s.along && s.d <= edge && (!best || s.d < best.d)) best = {id:s.id, d:s.d, cursor:handleSpec(s.id).cursor};
  });
  return best;
}
/* how many times bigger: handle id started at h0 (screen) and is now at q, the anchor a stays.
   A corner follows the diagonal from the anchor; a side only its own axis */
function handleFactor(id, a, h0, q){
  var dx = h0.x - a.x, dy = h0.y - a.y;
  if(id === 'e' || id === 'w') dy = 0;
  else if(id === 'n' || id === 's') dx = 0;
  var d = dx*dx + dy*dy;
  return d ? ((q.x - a.x)*dx + (q.y - a.y)*dy) / d : 1;
}
/* a factor in [min, max]; with Snapping, whole percent */
function clampFactor(f, min, max, snap){
  f = Math.max(min, Math.min(max, f));
  return snap ? Math.max(min, Math.round(f*100)/100) : f;
}
/* bounding rect of screen points; null for none */
function screenRectOf(pts){
  if(!pts.length) return null;
  var r = {x0:Infinity, y0:Infinity, x1:-Infinity, y1:-Infinity};
  pts.forEach(function(p){
    r.x0 = Math.min(r.x0, p.x); r.x1 = Math.max(r.x1, p.x);
    r.y0 = Math.min(r.y0, p.y); r.y1 = Math.max(r.y1, p.y);
  });
  return r;
}
