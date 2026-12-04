/* Selection arithmetic: lists of item ids and rectangles on screen. Pure. */
"use strict";

/* ---------- арифметика выделения ---------- */
function toggled(list, id){
  return list.indexOf(id) < 0 ? list.concat([id]) : list.filter(function(x){ return x !== id; });
}
function rectOf(a, b){
  return {x0:Math.min(a.x,b.x), y0:Math.min(a.y,b.y), x1:Math.max(a.x,b.x), y1:Math.max(a.y,b.y)};
}
/* пересекаются ли отрезки ab и cd */
function segmentsCross(a, b, c, d){
  function side(p, q, r){ return Math.sign((q.x-p.x)*(r.y-p.y) - (q.y-p.y)*(r.x-p.x)); }
  return side(a,b,c)*side(a,b,d) < 0 && side(c,d,a)*side(c,d,b) < 0;
}
function pointInside(p, poly){
  var inside = false;
  for(var i=0, j=poly.length-1; i<poly.length; j=i++){
    var a = poly[i], b = poly[j];
    if((a.y > p.y) !== (b.y > p.y) && p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y) + a.x) inside = !inside;
  }
  return inside;
}
/* задевает ли прямоугольник многоугольник: вершиной внутри, пересечением сторон или целиком внутри него */
function polyTouchesRect(poly, r){
  if(!poly.length) return false;
  if(poly.some(function(p){ return p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1; })) return true;
  var corners = [{x:r.x0,y:r.y0}, {x:r.x1,y:r.y0}, {x:r.x1,y:r.y1}, {x:r.x0,y:r.y1}];
  if(pointInside(corners[0], poly)) return true;
  return poly.some(function(a, i){
    var b = poly[(i+1) % poly.length];
    return corners.some(function(c, k){ return segmentsCross(a, b, c, corners[(k+1)%4]); });
  });
}
