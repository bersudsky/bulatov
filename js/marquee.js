/* Dragging a rectangle over empty canvas, panning with Space or the middle button, selection outlines. */
"use strict";

/* ---------- пробел: двигать холст ---------- */
var SPACE = false;
function spaceHeld(){ return SPACE; }
function holdSpace(on){
  SPACE = on;
  document.querySelector('.stage').classList.toggle('spacing', on);
}
document.addEventListener('keydown', function(ev){
  if(ev.code !== 'Space' || ev.metaKey || ev.ctrlKey) return;
  var t = ev.target.tagName;
  if(t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || (ev.target.closest && ev.target.closest('dialog'))) return;
  ev.preventDefault();
  if(t === 'BUTTON') ev.target.blur();           /* иначе пробел нажал бы кнопку */
  holdSpace(true);
});
document.addEventListener('keyup', function(ev){ if(ev.code === 'Space') holdSpace(false); });
addEventListener('blur', function(){ holdSpace(false); });    /* отпустили в другом окне */

/* ---------- рамка выделения ---------- */
var MARQUEE = null;      /* {rect, ids} пока тянут */
/* рамки полей слоя там, где они видны на этой половине */
function screenBoxes(uid){
  var s = layerShape(uid); if(!s) return [];
  return s.boxes.map(function(poly){
    return poly.map(function(q){ var w = shownPoint(q); return canvasToScreen(w.x, w.y); });
  });
}
/* предметы, чьи буквенные рамки задевает прямоугольник экрана. Внутри блока — его участники;
   если не задет ни один из них, выделение идёт снаружи */
function itemsInRect(rect){
  var uids = visibleLayers().map(function(r){ return r.uid; }).filter(function(uid){
    return screenBoxes(uid).some(function(poly){ return polyTouchesRect(poly, rect); });
  });
  var inside = entered();
  if(inside){
    var own = uids.filter(function(uid){ return blockOf(uid) === inside; });
    if(own.length) return {ids:own, inside:inside};
    inside = '';
  }
  var ids = [];
  uids.forEach(function(uid){
    var id = blockOf(uid) || uid;
    if(ids.indexOf(id) < 0) ids.push(id);
  });
  return {ids:ids, inside:inside};
}
/* щелчок без протяжки по пустому снимает выделение; с Shift рамка добавляет */
function marqueeSession(ev){
  var from = overlayPoint(ev), add = ev.shiftKey, base = selected(), at = entered(), moved = false;
  function take(e){
    var found = itemsInRect(rectOf(from, overlayPoint(e)));
    if(add && found.inside === at) found.ids = base.concat(found.ids.filter(function(id){ return base.indexOf(id) < 0; }));
    return found;
  }
  return {
    move: function(e){
      var p = overlayPoint(e);
      if(!moved && Math.hypot(p.x-from.x, p.y-from.y) < 3) return;
      moved = true;
      MARQUEE = {rect:rectOf(from, p), ids:take(e).ids};
      drawOverlay();
    },
    end: function(e){
      MARQUEE = null;
      if(moved){ var found = take(e); setSelection(found.ids, found.inside); }
      else if(!add) setSelection([]);
    },
    cancel: function(){ MARQUEE = null; }
  };
}
function startMarquee(ev){
  finishTyping();
  overlaySession = marqueeSession(ev);
  svg.setPointerCapture(ev.pointerId);
}

/* ---------- обводки ---------- */
/* рамка предмета на экране: общая рамка его слоёв, пропущенная через изгиб */
function itemOutline(id){
  var all = unionRect(itemLayers(id).map(function(uid){ var s = layerShape(uid); return s && s.frame; }));
  if(!all) return null;
  return boxPoints({x0:all.x, x1:all.x+all.w, top:all.y, bottom:all.y+all.h}, function(x, y){
    var w = shownPoint({x:x, y:y}); return canvasToScreen(w.x, w.y);
  });
}
overlayLayer(20, function(g){
  if(!font) return;
  var stroke = chrome().frame, ids = MARQUEE ? MARQUEE.ids : selected();
  function outline(id, dash){
    var pts = itemOutline(id); if(!pts) return;
    svgEl('path', {d:pathOf(pts)+'Z', fill:'none', stroke:stroke, 'stroke-width':1.5,
                   'stroke-dasharray':dash, 'data-item':id}, g);
  }
  /* у одного выделенного слоя уже есть свои точки и рамки */
  if(MARQUEE || !layerFocused()) ids.forEach(function(id){ outline(id, 'none'); });
  if(entered()) outline(entered(), '4 4');
  if(MARQUEE){
    var r = MARQUEE.rect;
    svgEl('rect', {x:r.x0, y:r.y0, width:r.x1-r.x0, height:r.y1-r.y0, fill:'rgba(37,99,245,.12)',
                   stroke:'#2563f5', 'stroke-width':1, 'data-marquee':''}, g);
  }
});
