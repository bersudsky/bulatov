/* Points of the warped letters that guides can stick to: font nodes and the tips of curves. */
"use strict";

/* ---------- точки букв ---------- */
/* узлы шрифта плюс крайние точки кривых по оси axis: после искажения вершина
   круглой буквы часто уже не в узле. Вершину между выборками уточняем параболой */
function letterPoints(subs, warped, axis){
  var a = axis === 'x' ? 0 : 1, o = 1 - a, out = [];
  function add(main, other){ out.push(a === 0 ? {x:main, y:other} : {x:other, y:main}); }
  subs.forEach(function(sp, i){
    var pts = warped[i];
    sp.segs.forEach(function(sg){
      add(pts[sg.a][a], pts[sg.a][o]);
      add(pts[sg.b][a], pts[sg.b][o]);
      for(var k=sg.a+1; k<sg.b; k++){
        var v0 = pts[k-1][a], v1 = pts[k][a], v2 = pts[k+1][a];
        if((v1-v0)*(v1-v2) <= 0) continue;
        var t = (v0-v2) / (2*(v0 - 2*v1 + v2));
        add(v1 - (v0-v2)*t/4, pts[k][o] + t*(pts[k+1][o]-pts[k-1][o])/2);
      }
    });
  });
  /* конец одного сегмента — начало следующего: одинаковые точки оставляем по одной */
  var seen = {};
  return out.filter(function(p){
    var key = p.x.toFixed(4)+' '+p.y.toFixed(4);
    return seen[key] ? false : (seen[key] = true);
  });
}
/* то же для наклонной линии: вершины кривых меряются поперёк неё. Поворачиваем контуры
   так, чтобы линия легла горизонтально, и возвращаем точки обратно */
function letterPointsAt(subs, warped, angle){
  var d = dirOf(angle), n = {x:-d.y, y:d.x};
  var turned = warped.map(function(pts){
    return pts.map(function(p){ return [p[0]*d.x + p[1]*d.y, p[0]*n.x + p[1]*n.y]; });
  });
  return letterPoints(subs, turned, 'y').map(function(q){
    return {x:q.x*d.x + q.y*n.x, y:q.x*d.y + q.y*n.y};
  });
}
/* точка буквы не дальше tol от линии под углом angle через p; из равных — ближняя вдоль неё */
function letterPointNearLine(subs, warped, angle, p, tol){
  var d = dirOf(angle), n = {x:-d.y, y:d.x};
  function turn(q){ return {x:q.x*d.x + q.y*d.y, y:q.x*n.x + q.y*n.y, at:q}; }
  var hit = nearestLetterPoint(letterPointsAt(subs, warped, angle).map(turn), 'y', turn(p), tol);
  return hit && hit.at;
}
/* ближайшая по оси; из стоящих на одной высоте — та, что ближе к курсору по другой оси */
function nearestLetterPoint(points, axis, p, tol){
  var other = axis === 'x' ? 'y' : 'x', best = null, bestD = Infinity, bestSide = Infinity;
  points.forEach(function(q){
    var d = Math.abs(q[axis]-p[axis]), side = Math.abs(q[other]-p[other]);
    if(d > tol) return;
    if(d < bestD-1e-3 || (d <= bestD+1e-3 && side < bestSide)){ best = q; bestD = d; bestSide = side; }
  });
  return best;
}
/* контуры под рукой: выбранный слой там, где он виден, а справа от редактора все слои вместе */
function stickOutlines(){
  var role = paneRole();
  if(role === 'flat') return {subs:geo.subs, warped:geo.subs.map(function(sp){ return sp.pts; })};
  if(role === 'normal' && !bentCanvas()) return {subs:geo.subs, warped:geo.warped};
  var shapes = visibleShapes();
  if(role === 'normal') shapes = shapes.filter(function(s){ return s.uid === S.layer; });
  var out = {subs:[], warped:[]};
  composeShapes(shapes, false).forEach(function(s){
    out.subs = out.subs.concat(s.subs); out.warped = out.warped.concat(s.warped);
  });
  return out;
}
