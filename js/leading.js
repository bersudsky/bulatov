/* On-canvas leading: hover between two rows, grab the indicator, drag. */
"use strict";

/* ---------- интерлиньяж на холсте ---------- */
/* стык — просвет между соседними рядами. Внутри поля им управляет L.gap, между полями L.space */
function leadingJunctions(rows){
  var out = [];
  for(var i=1;i<rows.length;i++){
    out.push({lower:i, li:rows[i].li, prop: rows[i-1].li===rows[i].li ? 'gap' : 'space'});
  }
  return out;
}
/* ниже опорного ряда интервал растёт вниз, выше — вверх */
function leadingDirection(lower, anchorRow){ return lower > anchorRow ? 1 : -1; }
/* один gap двигает все переносы поля: на этот ряд приходится столько шагов,
   сколько таких стыков между опорным рядом и захваченным */
function leadingSteps(junctions, grabbed, anchorRow){
  if(grabbed.prop !== 'gap') return 1;
  var below = grabbed.lower > anchorRow;
  return junctions.filter(function(j){
    if(j.prop !== 'gap' || j.li !== grabbed.li) return false;
    return below ? (j.lower > anchorRow && j.lower <= grabbed.lower)
                 : (j.lower >= grabbed.lower && j.lower <= anchorRow);
  }).length || 1;
}
function leadingValue(start, dy, size, dir, steps, shift){
  var unit = shift ? 10 : 1;
  var delta = Math.round(dir*dy/size*100/steps/unit)*unit;
  if(!delta) return start;
  /* значение вне диапазона не прыгает к границе, пока его не потянули */
  return Math.max(Math.min(0,start), Math.min(Math.max(300,start), start+delta));
}
/* полоса в неискажённых координатах: от базовой верхнего ряда до прописных нижнего.
   Узкая или вывернутая заменяется полосой minH вокруг середины */
function leadingZone(rows, lower, minH){
  var up = rows[lower-1], low = rows[lower];
  var a = up.y, b = low.y - low.capK*low.size*low.vs, mid = (a+b)/2;
  if(b - a < minH) return {top:mid-minH/2, bottom:mid+minH/2, mid:mid};
  return {top:a, bottom:b, mid:mid};
}
function pointInPolygon(p, poly){
  var inside = false;
  for(var i=0, j=poly.length-1; i<poly.length; j=i++){
    var a=poly[i], b=poly[j];
    if((a.y>p.y) !== (b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside = !inside;
  }
  return inside;
}

/* ---------- на холсте ---------- */
var leadingActive = null;      /* номер нижнего ряда стыка под курсором */

function anchorRowOf(rows){
  for(var i=0;i<rows.length;i++) if(rows[i].li === S.main) return i;
  return 0;
}
/* точка неискажённой раскладки -> куда она попала на холсте */
function warpedPoint(u, y){
  var bb = geo.bb, q = warpUV(u, (y-bb.y)/bb.h);
  return {x:bb.x+q[0]*bb.w, y:bb.y+q[1]*bb.h};
}
function warpedLine(y){
  var pts = [];
  for(var i=0;i<=32;i++){
    var w = shownPoint(warpedPoint(i/32, y));
    pts.push(canvasToScreen(w.x, w.y));
  }
  return pts;
}
function pathOf(pts){
  return pts.map(function(p,i){ return (i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1); }).join('');
}
/* во сколько раз искажение растягивает вертикаль в этой точке */
function localStretch(u, v){
  var k = Math.abs(warpUV(u, v+0.01)[1] - warpUV(u, v-0.01)[1]) / 0.02;
  return (isFinite(k) && k >= 0.2) ? k : 1;
}
function leadingRows(){
  if(!font || !geo.bb || S.kernMode || !layerFocused()) return null;
  return lineLayout();
}
function leadingAt(p){
  var rows = leadingRows(); if(!rows) return null;
  var best = null, minH = 8*unitsPerPx();
  leadingJunctions(rows).forEach(function(j){
    var z = leadingZone(rows, j.lower, minH);
    var poly = warpedLine(z.top).concat(warpedLine(z.bottom).reverse());
    if(!pointInPolygon(p, poly)) return;
    var d = Math.min.apply(null, warpedLine(z.mid).map(function(q){ return Math.hypot(q.x-p.x, q.y-p.y); }));
    if(!best || d < best.d) best = {d:d, junction:j};
  });
  return best && best.junction;
}
function leadingSession(grabbed, ev){
  var rows = lineLayout(), before = undoSnapshot(grabbed);
  var anchor = anchorRowOf(rows), junctions = leadingJunctions(rows);
  var dir = leadingDirection(grabbed.lower, anchor), steps = leadingSteps(junctions, grabbed, anchor);
  var L = S.lines[grabbed.li], start = L[grabbed.prop];
  var size = rows[grabbed.lower].size, flat = screenFlattener(), p0 = flat(overlayPoint(ev));
  /* масштаб берётся один раз: во время перетаскивания рамка и огибающая меняются */
  var u = Math.max(0, Math.min(1, (screenToCanvas(p0.x,p0.y).x - geo.bb.x)/geo.bb.w));
  var stretch = localStretch(u, (leadingZone(rows, grabbed.lower, 0).mid - geo.bb.y)/geo.bb.h);
  var value = start;
  leadingActive = grabbed.lower;
  function done(){
    leadingActive = null;
    document.getElementById('hudDrag').textContent = '';
    refreshLeadingChips();
    render();                                   /* без refit(): вид не меняется */
  }
  return {
    move: function(e){
      var dy = (flat(overlayPoint(e)).y - p0.y)*unitsPerPx()/stretch;
      var next = leadingValue(start, dy, size, dir, steps, e.shiftKey);
      if(next === value) return;
      value = L[grabbed.prop] = next;
      document.getElementById('hudDrag').innerHTML = 'LEADING <b>'+next+'%</b>';
      refreshLeadingChips();
      render();
    },
    end: function(){
      if(value !== start) pushUndo(before);
      done();
    },
    cancel: function(){
      if(value !== start) restoreSnapshot(before);
      done();
    }
  };
}
overlayTool(60, function(p){
  var j = leadingAt(p); if(!j) return null;
  return {key:'lead-'+j.lower, cursor:'ns-resize',
    hover: function(){ leadingActive = j.lower; },
    leave: function(){ leadingActive = null; },
    start: function(ev){ return leadingSession(j, ev); }};
}, 'text');

function drawBadge(g, x, y, text, pal){
  var w = text.length*7 + 16;
  svgEl('rect', {x:x, y:y-11, width:w, height:22, rx:8, fill:pal.leading}, g);
  svgEl('text', {x:x+w/2, y:y+4, 'text-anchor':'middle', 'font-size':12, 'font-weight':600,
                 fill: pal.light ? '#ffffff' : '#10241d'}, g).textContent = text;
  return w;
}
overlayLayer(60, function(g){
  if(leadingActive === null) return;
  var rows = leadingRows(); if(!rows || !rows[leadingActive]) return;
  var junctions = leadingJunctions(rows), cur = junctions[leadingActive-1];
  var pal = chrome(), minH = 8*unitsPerPx();
  /* внутри поля меняются все его переносы — показываем это */
  junctions.forEach(function(j){
    var same = j.lower===cur.lower || (cur.prop==='gap' && j.prop==='gap' && j.li===cur.li);
    if(!same) return;
    svgEl('path', {d:pathOf(warpedLine(leadingZone(rows, j.lower, minH).mid)), fill:'none',
      stroke:pal.leading, 'stroke-width':1.5, 'stroke-dasharray':'5 4',
      opacity: j.lower===cur.lower ? 1 : 0.55, 'data-leading':j.lower}, g);
  });
  var z = leadingZone(rows, cur.lower, minH);
  var mid = warpedLine(z.mid)[16];
  svgEl('rect', {x:mid.x-18, y:mid.y-5, width:36, height:10, rx:5, fill:pal.leading}, g);

  var L = S.lines[cur.li], up = rows[cur.lower-1], low = rows[cur.lower];
  var a = up.y, b = low.y - low.capK*low.size*low.vs;
  var wa = warpedPoint(0.5, a), wb = warpedPoint(0.5, b);
  var px = Math.round(Math.hypot(wb.x-wa.x, wb.y-wa.y)) * (b < a ? -1 : 1);
  var w = drawBadge(g, mid.x+28, mid.y, L[cur.prop]+'%', pal);
  drawBadge(g, mid.x+28+w+4, mid.y, px+' px', pal);
}, 'text');
