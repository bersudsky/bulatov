/* Click a text field on the canvas, then drag a corner marker to scale its type size. */
"use strict";

/* ---------- размер поля мышью ---------- */
var selectedField = null;      /* само поле, а не номер: переживает перестановку */

function selectedIndex(){ return selectedField ? S.lines.indexOf(selectedField) : -1; }

/* прямоугольник поля в неискажённой раскладке: от прописных первого ряда до базовой последнего */
function fieldBox(rows, xs, li, pad){
  var box = null;
  rows.forEach(function(r, i){
    if(r.li !== li || !r.text.trim() || !xs[i]) return;
    var top = r.y - r.capK*r.size*r.vs;
    if(!box) box = {x0:xs[i].x0, x1:xs[i].x1, top:top, bottom:r.y};
    else box = {x0:Math.min(box.x0,xs[i].x0), x1:Math.max(box.x1,xs[i].x1),
                top:Math.min(box.top,top), bottom:Math.max(box.bottom,r.y)};
  });
  return box && {x0:box.x0-pad, x1:box.x1+pad, top:box.top-pad, bottom:box.bottom+pad};
}
/* проекция курсора на диагональ от центра поля: буквы растут пропорционально */
function resizeFactor(c, p0, p){
  var dx = p0.x-c.x, dy = p0.y-c.y, d = dx*dx+dy*dy;
  return d ? ((p.x-c.x)*dx + (p.y-c.y)*dy)/d : 1;
}
/* высота прописных не меньше 4 px: с прилипанием — целые, без него — сотые.
   Пока округлённое значение не изменилось, ничего не трогаем */
function resizedCap(start, factor, snap){
  var q = snap ? 1 : 100;
  function round(v){ return Math.round(v*q)/q; }
  var cap = Math.max(4, round(start*factor));
  return cap === round(start) ? start : cap;
}

/* ---------- на холсте ---------- */
/* точка раскладки (x, y) -> экран, с учётом искажения */
function fieldPoint(x, y){
  var w = shownPoint(warpedPoint((x-geo.bb.x)/geo.bb.w, y));
  return canvasToScreen(w.x, w.y);
}
function boxPoints(b, point){
  var pts = [], n = 16, i;
  function lerp(a, z, t){ return a + (z-a)*t; }
  for(i=0;i<n;i++) pts.push(point(lerp(b.x0,b.x1,i/n), b.top));
  for(i=0;i<n;i++) pts.push(point(b.x1, lerp(b.top,b.bottom,i/n)));
  for(i=0;i<n;i++) pts.push(point(lerp(b.x1,b.x0,i/n), b.bottom));
  for(i=0;i<n;i++) pts.push(point(b.x0, lerp(b.bottom,b.top,i/n)));
  return pts;
}
function boxOutline(b){ return boxPoints(b, fieldPoint); }
/* отступ 12px отделяет маркеры от точек искажения */
function currentBox(li, padPx){
  if(!font || !geo.bb || S.kernMode || li < 0 || !layerFocused()) return null;
  return fieldBox(lineLayout(), LAYOUT_X, li, padPx*unitsPerPx());
}
function sizeCorners(b){
  return [{id:'tl', p:fieldPoint(b.x0,b.top),    cursor:'nwse-resize'},
          {id:'tr', p:fieldPoint(b.x1,b.top),    cursor:'nesw-resize'},
          {id:'br', p:fieldPoint(b.x1,b.bottom), cursor:'nwse-resize'},
          {id:'bl', p:fieldPoint(b.x0,b.bottom), cursor:'nesw-resize'}];
}
function fieldAt(p){
  var found = null;
  if(!S.kernMode) S.lines.forEach(function(L, li){
    var b = currentBox(li, 2);
    if(b && pointInPolygon(p, boxOutline(b))) found = L;
  });
  return found;
}
/* щелчок по тексту выделяет поле, щелчок мимо — снимает */
function selectFieldAt(p){
  var found = fieldAt(p);
  if(found !== selectedField) selectField(found);
}
function selectField(L){
  selectedField = L;
  drawOverlay();
}
function deselectField(){
  if(!selectedField) return false;
  selectedField = null; drawOverlay();
  return true;
}
function sizeSession(corner, ev){
  var li = selectedIndex(), L = S.lines[li];
  var before = undoSnapshot({li:li, prop:'scale'});
  var startScale = L.scale, startCap = lineCapExact(L), b = currentBox(li, 12);
  var centre = fieldPoint((b.x0+b.x1)/2, (b.top+b.bottom)/2), p0 = overlayPoint(ev);
  function done(){
    document.getElementById('hudDrag').textContent = '';
    render();                                   /* без refit(): вид не меняется */
  }
  return {
    move: function(e){
      var cap = resizedCap(startCap, resizeFactor(centre, p0, overlayPoint(e)), S.snap);
      var next = cap === startCap ? startScale : capPxToScale(cap, L);
      if(next === L.scale) return;
      L.scale = next;
      document.getElementById('hudDrag').innerHTML = 'SIZE <b>'+Math.round(cap*100)/100+' px</b>';
      render();
    },
    end: function(){
      if(L.scale !== startScale) pushUndo(before);
      done();
    },
    cancel: function(){
      if(L.scale !== startScale) restoreSnapshot(before);
      done();
    }
  };
}
/* ближайший угловой маркер выделенного поля: {c, d} с d в пикселях экрана; null — маркеров нет */
function nearestSizeCorner(p){
  if(typingActive() || !textHere()) return null;    /* во время набора размер не тянут */
  var b = currentBox(selectedIndex(), 12); if(!b) return null;
  var best = null;
  sizeCorners(b).forEach(function(c){
    var d = Math.hypot(c.p.x-p.x, c.p.y-p.y);
    if(!best || d < best.d) best = {c:c, d:d};
  });
  return best;
}
overlayTool(90, function(p){
  var n = nearestSizeCorner(p);
  if(!n || n.d > HIT_RADIUS) return null;
  var hit = n.c;
  return {key:'size-'+hit.id, cursor:hit.cursor, start:function(ev){ return sizeSession(hit.id, ev); }};
}, 'text');
overlayLayer(70, function(g){
  var li = selectedIndex(), b = currentBox(li, 12); if(!b) return;
  var pts = boxOutline(b);
  var pal = chrome();
  svgEl('path', {d:pathOf(pts)+'Z', fill:'none', stroke:pal.frame, 'stroke-width':1, 'data-field':li}, g);
  if(typingActive()) return;                    /* при наборе остаётся только рамка */
  var corners = sizeCorners(b);
  var sh = sizeHandleStyle();
  corners.forEach(function(c){
    svgEl('rect', {x:c.p.x-sh.size/2, y:c.p.y-sh.size/2, width:sh.size, height:sh.size, fill:sh.fill,
                   stroke:sh.stroke, 'stroke-width':sh.strokeWidth, 'data-size':c.id}, g);
  });
  drawBadge(g, corners[2].p.x+10, corners[2].p.y+14, lineCapPx(S.lines[li])+' px', pal);
}, 'text');
