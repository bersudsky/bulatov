/* Small helpers used all over: rectangles, polygons, curves, paths, HTML text. Pure. */
"use strict";

/* ---------- прямоугольники ---------- */
function unionRect(rects){
  var list = rects.filter(Boolean); if(!list.length) return null;
  var x = Math.min.apply(null, list.map(function(r){ return r.x; }));
  var y = Math.min.apply(null, list.map(function(r){ return r.y; }));
  return {x:x, y:y,
          w:Math.max.apply(null, list.map(function(r){ return r.x+r.w; })) - x,
          h:Math.max.apply(null, list.map(function(r){ return r.y+r.h; })) - y};
}
/* циклом: точек длинного слоя больше, чем Math.min принимает аргументов */
function pointsRect(pts){
  var x = Infinity, y = Infinity, r = -Infinity, b = -Infinity;
  for(var i=0;i<pts.length;i++){
    var p = pts[i];
    if(p[0] < x) x = p[0]; if(p[0] > r) r = p[0];
    if(p[1] < y) y = p[1]; if(p[1] > b) b = p[1];
  }
  return {x:x, y:y, w:Math.max(r-x, 1), h:Math.max(b-y, 1)};
}
/* точки по краям единичного квадрата, пропущенные через point(u,v): по ним берут габарит изгиба */
function edgePoints(point){
  var pts = [];
  for(var i=0;i<=32;i++){ var t = i/32; pts.push(point(t,0), point(t,1), point(0,t), point(1,t)); }
  return pts;
}

/* ---------- многоугольники и пути ---------- */
function pointInPolygon(p, poly){
  var inside = false;
  for(var i=0, j=poly.length-1; i<poly.length; j=i++){
    var a=poly[i], b=poly[j];
    if((a.y>p.y) !== (b.y>p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside = !inside;
  }
  return inside;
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
function pathOf(pts){
  return pts.map(function(p,i){ return (i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1); }).join('');
}

/* ---------- кривые ---------- */
/* точка кубической кривой Безье */
function bez(p0,p1,p2,p3,t){
  var m=1-t, a=m*m*m, b=3*m*m*t, c=3*m*t*t, d=t*t*t;
  return [a*p0[0]+b*p1[0]+c*p2[0]+d*p3[0], a*p0[1]+b*p1[1]+c*p2[1]+d*p3[1]];
}

/* ---------- разметка ---------- */
function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/* ---------- клавиши ---------- */
/* an element that takes typed keys for itself: a text field, a list or an editable area. A checkbox
   or a button keeps the focus after a click, but the app's keys (undo, tools, Escape) still work there */
var KEYLESS_INPUTS = ['checkbox', 'button', 'submit', 'reset', 'color', 'file', 'image'];
function textEntry(el){
  if(!el || !el.tagName) return false;
  var t = el.tagName;
  if(t === 'TEXTAREA' || t === 'SELECT') return true;
  if(t !== 'INPUT') return !!el.isContentEditable;
  return KEYLESS_INPUTS.indexOf(String(el.type || 'text').toLowerCase()) < 0;
}
