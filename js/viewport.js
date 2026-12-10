/* Zoom, pan, keyboard shortcuts, window resize. */
"use strict";

/* ---------- масштаб и панорама ---------- */
function unitsPerPx(){ return view.w / Math.max(svg.clientWidth,1); }
function updateZoomLabel(){
  var el=document.getElementById('zoomVal' + (currentPane() === 'bent' ? 'Bent' : ''));
  if(el) el.textContent = Math.round(100/unitsPerPx()) + '%';
}
function zoomAt(cx, cy, f){
  var scale = 1/unitsPerPx(), ns = scale*f;
  if(ns < 0.02) ns = 0.02;
  if(ns > 80) ns = 80;
  f = ns/scale;
  if(Math.abs(f-1) < 1e-6) return;
  var nw = view.w/f, nh = view.h/f;
  view.x = cx - (cx-view.x)*(nw/view.w);
  view.y = cy - (cy-view.y)*(nh/view.h);
  view.w = nw; view.h = nh;
}
function zoomCenter(f){ var c=viewCenter(); zoomAt(c.x, c.y, f); render(false); }
function zoomTo(scale){
  var f = scale/(1/unitsPerPx()), c = viewCenter();
  zoomAt(c.x, c.y, f); render(false);
}
canvasOn('wheel', function(ev){
  ev.preventDefault();
  var m = (ev.deltaMode===1 ? 16 : (ev.deltaMode===2 ? svg.clientHeight : 1));
  if(ev.ctrlKey || ev.metaKey){
    var p = toSvg(ev);
    zoomAt(p.x, p.y, Math.pow(1.0025, -ev.deltaY*m));
  } else {
    var u = unitsPerPx();
    if(ev.shiftKey && !ev.deltaX) view.x += ev.deltaY*m*u;
    else { view.x += ev.deltaX*m*u; view.y += ev.deltaY*m*u; }
  }
  render(false);
}, {passive:false});
/* Safari не превращает щипок на трекпаде в колесо с ctrl, а шлёт свои события; без них
   масштабировалась бы вся страница */
var pinched = 1;
canvasOn('gesturestart', function(ev){ ev.preventDefault(); pinched = 1; });
canvasOn('gesturechange', function(ev){
  ev.preventDefault();
  var p = isFinite(ev.clientX) ? toSvg(ev) : viewCenter();
  zoomAt(p.x, p.y, ev.scale/pinched);
  pinched = ev.scale;
  render(false);
});

/* у каждой половины свои кнопки; нажатие делает её активной */
[['main',''],['bent','Bent']].forEach(function(pair){
  function on(id, fn){
    document.getElementById(id + pair[1]).addEventListener('click', function(){ usePane(pair[0]); fn(); });
  }
  on('zoomIn', function(){ zoomCenter(1.25); });
  on('zoomOut', function(){ zoomCenter(1/1.25); });
  on('zoomVal', function(){ zoomTo(1); });
  on('fit', function(){ recompute(); fitView(); render(false); });
});
/* ---------- Escape ---------- */
function escapeState(){
  return {menu:popoverOpen() || !!fontMenu || !!addMenuEl || !!guidePop, typing:typingActive(), kern:!!S.kernMode,
          tool:TOOL !== 'select', split:editorOpen(), guide:guideSel !== null, entered:!!entered(),
          selected:selected().length > 0};
}
/* one press leaves one thing, in the order of escapeAction(). False: nothing was open */
function pressEscape(){
  var act = escapeAction(escapeState());
  if(act === 'menu'){ closePopover(); closeFontMenu(false); closeAddMenu(); closeGuidePopup(false); }
  else if(act === 'typing') finishTyping();
  else if(act === 'kern') setKernMode(false);
  else if(act === 'tool') setTool('select');
  else if(act === 'split') closeEditor();
  else if(act === 'guide') deselectGuide();
  else if(act) stepOut();
  return !!act;
}
document.addEventListener('keydown', function(ev){
  if(ev.key==='Escape' && overlayCancel()){ ev.preventDefault(); return; }
  var t=ev.target.tagName;
  if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT') return;   /* в полях — обычная отмена ввода */
  if(ev.key==='Escape'){ if(!(ev.target.closest && ev.target.closest('dialog')) && pressEscape()) ev.preventDefault(); return; }
  if((ev.key==='Delete'||ev.key==='Backspace') && !(ev.target.closest && ev.target.closest('dialog')) &&
     (deleteSelectedGuide() || deleteSelection())){ ev.preventDefault(); return; }
  var history = undoKey(ev);
  if(history){ ev.preventDefault(); if(history === 'redo') redo(); else undo(); return; }
  if((ev.metaKey||ev.ctrlKey) && !ev.altKey && itemKey(ev)){ ev.preventDefault(); return; }
  if(ev.metaKey||ev.ctrlKey) return;
  var tool = toolKey(ev);
  if(tool){ ev.preventDefault(); setTool(tool); return; }
  if(!ev.altKey && nudgeLayer(ev.key, ev.shiftKey, ev.repeat)){ ev.preventDefault(); return; }
  if(ev.shiftKey && ev.code==='KeyG'){
    ev.preventDefault(); toggleBothLayers(); return;
  }
  if(ev.shiftKey && ev.code==='KeyR'){         /* code, а не key: в русской раскладке тоже */
    ev.preventDefault();
    S.rulers = !S.rulers;
    document.getElementById('rulers').checked = S.rulers;
    render(false);
    return;
  }
  if(ev.key==='='||ev.key==='+') { zoomCenter(1.25); }
  else if(ev.key==='-'||ev.key==='_') { zoomCenter(1/1.25); }
  else if(ev.key==='0') { fitView(); render(false); }
  else if(ev.key==='1') { zoomTo(1); }
  else return;
  ev.preventDefault();
});

window.addEventListener('resize',function(){ if(font) render(false); });
