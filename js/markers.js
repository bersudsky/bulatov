/* Canvas markers: how bend points, size handles and readout labels look, and which one a press reaches. Pure. */
"use strict";

/* a press reaches a marker within this many screen pixels of its centre */
var HIT_RADIUS = 16;

/* rest: white ring; hover and drag: filled, a little larger */
function pointStyle(state){
  var pal = chrome(), on = state === 'hover' || state === 'drag';
  return {shape:'circle', r:on ? 5 : 4, fill:on ? pal.handle : pal.handleFill, stroke:pal.handle, strokeWidth:1.5};
}
function sizeHandleStyle(){
  var pal = chrome();
  return {shape:'rect', size:7, fill:pal.handleFill, stroke:pal.handle, strokeWidth:1.5};
}
/* readout pill: white text on the handle blue */
function labelStyle(){
  var pal = chrome();
  return {fill:pal.labelBg, color:pal.onAccent, fontSize:12, fontWeight:600, radius:4};
}
/* index of the marker a press picks: the nearest within HIT_RADIUS, but a size handle beats any bend
   point; -1 when nothing is in reach. candidates: [{kind:'point'|'size', d}] with d in screen px */
function pickMarker(candidates){
  var best = -1;
  candidates.forEach(function(c, i){
    if(c.d > HIT_RADIUS) return;
    if(best < 0){ best = i; return; }
    var b = candidates[best];
    if(c.kind !== b.kind ? c.kind === 'size' : c.d < b.d) best = i;
  });
  return best;
}
