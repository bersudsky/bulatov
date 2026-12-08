/* Layer above the canvas: screen coordinates, drawing, and who gets a pointer press. */
"use strict";

/* ---------- слой поверх холста ---------- */
/* #overlay не ловит события сам: всё приходит на #svg, поэтому колесо и щипок
   работают без пересылки. Единицы слоя — экранные пиксели */
var overlayEl = document.getElementById('overlay');

/* та же посадка, что у viewBox с preserveAspectRatio по умолчанию */
function screenMap(){
  var cw = svg.clientWidth||1000, ch = svg.clientHeight||600;
  var k = Math.min(cw/view.w, ch/view.h);
  return {k:k, x:(cw-view.w*k)/2 - view.x*k, y:(ch-view.h*k)/2 - view.y*k};
}
function canvasToScreen(x, y){ var m=screenMap(); return {x:x*m.k+m.x, y:y*m.k+m.y}; }
function screenToCanvas(x, y){ var m=screenMap(); return {x:(x-m.x)/m.k, y:(y-m.y)/m.k}; }
function overlayPoint(ev){
  var r = svg.getBoundingClientRect();
  return {x:ev.clientX-r.left, y:ev.clientY-r.top};
}

function svgEl(tag, attrs, parent){
  var e = document.createElementNS(NS, tag);
  for(var k in attrs) e.setAttribute(k, attrs[k]);
  if(parent) parent.appendChild(e);
  return e;
}
var OVERLAY_LAYERS = [], OVERLAY_TOOLS = [];
/* where 'text' — инструмент набора и раскладки: на изогнутой половине его нет */
function overlayHere(item){ return item.where !== 'text' || textHere(); }
function overlayLayer(order, draw, where){
  OVERLAY_LAYERS.push({order:order, draw:draw, where:where});
  OVERLAY_LAYERS.sort(function(a,b){ return a.order-b.order; });
}
/* перерисовывает только слой — буквы не трогает */
function drawOverlay(){ eachPane(drawPaneOverlay); }
function drawPaneOverlay(){
  overlayEl.innerHTML = '';
  OVERLAY_LAYERS.filter(overlayHere).forEach(function(l){ l.draw(svgEl('g', {}, overlayEl)); });
}

/* инструмент: hit(p) -> null | {key, cursor, hover(), leave(), start(ev) -> session|null}
   session: {move(ev), end(ev), cancel()} */
function overlayTool(priority, hit, where){
  OVERLAY_TOOLS.push({priority:priority, hit:hit, where:where});
  OVERLAY_TOOLS.sort(function(a,b){ return b.priority-a.priority; });
}
var overlaySession = null, overlayHover = null;
function overlayHit(p, minPriority){
  for(var i=0;i<OVERLAY_TOOLS.length;i++){
    if(OVERLAY_TOOLS[i].priority < (minPriority||0)) break;
    if(!overlayHere(OVERLAY_TOOLS[i])) continue;
    var h = OVERLAY_TOOLS[i].hit(p);
    if(h) return h;
  }
  return null;
}
function setHover(h){
  if((h && h.key) === (overlayHover && overlayHover.key)) return;
  if(overlayHover && overlayHover.leave) overlayHover.leave();
  overlayHover = h;
  svg.style.cursor = h ? h.cursor : '';
  if(h && h.hover) h.hover();
  drawOverlay();
}
function overlayPointerDown(ev, minPriority){
  if(ev.button) return false;
  var h = overlayHit(overlayPoint(ev), minPriority);
  if(!h) return false;
  setHover(h);
  overlaySession = h.start(ev) || null;
  svg.setPointerCapture(ev.pointerId);
  drawOverlay();
  return true;
}
function overlayPointerMove(ev, busy){
  if(overlaySession){ overlaySession.move(ev); return true; }
  if(busy) return false;                    /* идёт чужое перетаскивание — без подсказок */
  var overKey = ev.target.getAttribute && ev.target.getAttribute('data-key');
  var overPoint = overKey && pointOwnsPress(ev, overKey);
  hoverPoint(overPoint ? overKey : null);
  setHover(overlayHit(overlayPoint(ev), overPoint ? 100 : 0));
  return false;
}
function overlayPointerUp(ev){
  if(!overlaySession) return false;
  var s = overlaySession; overlaySession = null;
  s.end(ev);
  setHover(null);
  drawOverlay();
  return true;
}
function overlayCancel(){
  if(!overlaySession) return false;
  var s = overlaySession; overlaySession = null;
  s.cancel();
  setHover(null);
  drawOverlay();
  return true;
}
function isInteracting(){ return overlaySession !== null; }
canvasOn('pointerleave', function(){ if(!overlaySession) setHover(null); });
