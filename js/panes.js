/* Two canvases side by side while the flat editor is open: which one is current, their views, the divider. */
"use strict";

/* ---------- половины ---------- */
/* инструменты читают общие svg, overlayEl и view. Здесь они переставляются на нужную половину;
   ничего из того, что сохраняет packState(), половина не меняет */
var PANES = {
  main:{svg:svg, overlay:overlayEl, view:null, box:document.getElementById('paneMain')},
  bent:{svg:document.getElementById('svgBent'), overlay:document.getElementById('overlayBent'),
        view:{x:-500,y:-300,w:1000,h:600}, box:document.getElementById('paneBent')}
};
var CURRENT = 'main';      /* на ком сейчас работают инструменты */
var ACTIVE = 'main';       /* где нажимали или крутили последним: клавиши идут туда */

function currentPane(){ return CURRENT; }
function activePane(){ return ACTIVE; }
function paneIds(){ return editorOpen() ? ['main','bent'] : ['main']; }
function setPane(id){
  if(id === CURRENT) return;
  PANES[CURRENT].view = view;
  CURRENT = id;
  var p = PANES[id];
  svg = p.svg; overlayEl = p.overlay; view = p.view;
}
function usePane(id){ ACTIVE = id; setPane(id); markActivePane(); }
function withPane(id, fn){
  var home = CURRENT;
  setPane(id);
  try{ return fn(); } finally{ setPane(home); }
}
function eachPane(fn){ paneIds().forEach(function(id){ withPane(id, fn); }); }
/* событие холста идёт в своей половине, после него текущей снова становится активная */
function paneEvent(id, ev, fn){
  if(ev.type === 'pointerdown' || ev.type === 'wheel' || ev.type === 'gesturestart') usePane(id);
  try{ withPane(id, function(){ fn(ev); }); } finally{ setPane(ACTIVE); }
}

/* ---------- разметка ---------- */
function dividerSplit(pos, size){ return Math.min(0.75, Math.max(0.25, pos/size)); }
function panesStacked(width){ return width < 700; }
function markActivePane(){
  ['main','bent'].forEach(function(id){ PANES[id].box.classList.toggle('active', ACTIVE === id); });
}
/* до любых измерений: размеры половин зависят от того, открыт ли редактор */
function applyPanes(){
  var on = editorOpen(), stage = document.querySelector('.stage');
  if(!on && ACTIVE !== 'main') usePane('main');
  stage.classList.toggle('split', on);
  stage.classList.toggle('stacked', on && panesStacked(stage.clientWidth));
  if(stage.style.setProperty) stage.style.setProperty('--split', (S.editor.split*100)+'%');
  /* кнопки масштаба левой половины: в разделённом виде внутри неё, иначе в общем ряду */
  var zoom = document.getElementById('zoomGrp');
  var home = on ? PANES.main.box : document.getElementById('nav');
  if(zoom.parentNode !== home) home.appendChild(zoom);
  markActivePane();
}

attachCanvas(PANES.bent.svg, 'bent');
(function(){
  var divider = document.getElementById('paneDivider'), held = false;
  divider.addEventListener('pointerdown', function(ev){
    if(ev.button) return;
    ev.preventDefault(); held = true; divider.setPointerCapture(ev.pointerId);
  });
  divider.addEventListener('pointermove', function(ev){
    if(!held) return;
    var stage = document.querySelector('.stage'), r = stage.getBoundingClientRect();
    S.editor.split = panesStacked(stage.clientWidth)
      ? dividerSplit(ev.clientY-r.top, r.height) : dividerSplit(ev.clientX-r.left, r.width);
    render(false);
  });
  function release(){ if(held){ held = false; render(); } }
  divider.addEventListener('pointerup', release);
  divider.addEventListener('pointercancel', release);
})();
