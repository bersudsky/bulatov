/* Line math for guides: every record as a line, crossings, and snapping to them. Pure functions. */
"use strict";

/* ---------- линии направляющих ---------- */
/* угол: 0 — горизонталь, положительный поднимается вправо; на холсте y растёт вниз */
function wrapAngle(a){ return ((a % 180) + 180) % 180; }
function normAngle(a){
  var r = Math.round(wrapAngle(a)*100)/100;
  return r >= 180 ? 0 : r;
}
function dirOf(angle){
  var a = wrapAngle(angle);
  if(a === 0) return {x:1, y:0};
  if(a === 90) return {x:0, y:-1};
  var r = a*Math.PI/180;
  return {x:Math.cos(r), y:-Math.sin(r)};
}
function angleTo(from, to){ return wrapAngle(Math.atan2(from.y-to.y, to.x-from.x)*180/Math.PI); }

/* записи S.rulerGuides: {id, axis, pos} | {id, x, y, angle} | {id, x, y, rays:[{id, angle, grip}]}.
   plain — обычная направляющая: она липнет по своей оси, как раньше */
function guideLines(guides, zero){
  var out = [];
  function add(g, ray, x, y, angle, plain){
    var d = dirOf(angle);
    out.push({id:g.id, ray:ray, plain:plain, angle:angle, x:x, y:y, dx:d.x, dy:d.y});
  }
  guides.forEach(function(g){
    if(g.rays) g.rays.forEach(function(r){ add(g, r.id, zero.x+g.x, zero.y+g.y, r.angle, false); });
    else if(g.axis) add(g, null, zero.x + (g.axis==='x' ? g.pos : 0), zero.y + (g.axis==='y' ? g.pos : 0),
                        g.axis==='x' ? 90 : 0, true);
    else add(g, null, zero.x+g.x, zero.y+g.y, g.angle, false);
  });
  return out;
}
function projectOnLine(p, line){
  var t = (p.x-line.x)*line.dx + (p.y-line.y)*line.dy;
  var x = line.x + t*line.dx, y = line.y + t*line.dy;
  return {x:x, y:y, d:Math.hypot(x-p.x, y-p.y)};
}
/* где пересекаются любые две; параллельные и совпавшие пересечения не дают */
function crossings(lines){
  var out = [];
  for(var i=0;i<lines.length;i++) for(var j=i+1;j<lines.length;j++){
    var a = lines[i], b = lines[j], den = a.dx*b.dy - a.dy*b.dx;
    if(Math.abs(den) < 1e-6) continue;
    var t = ((b.x-a.x)*b.dy - (b.y-a.y)*b.dx) / den;
    out.push({x:a.x + t*a.dx, y:a.y + t*a.dy});
  }
  return out;
}
function nearestPoint(p, points, tol){
  var best = null, bd = Infinity;
  points.forEach(function(q){
    var d = Math.hypot(q.x-p.x, q.y-p.y);
    if(d <= tol && d < bd){ best = q; bd = d; }
  });
  return best;
}

/* ---------- сдвиги к линиям ---------- */
/* наименьший сдвиг, ставящий одну из точек на одну из линий. С запертой осью точка
   идёт только по свободной, пока не встретит линию */
function shiftToLines(points, lines, tol, allow){
  var best = null;
  points.forEach(function(p){
    lines.forEach(function(l){
      var dx = 0, dy = 0;
      if(allow.x && allow.y){ var q = projectOnLine(p, l); dx = q.x-p.x; dy = q.y-p.y; }
      else if(allow.x){ if(Math.abs(l.dy) < 1e-6) return; dx = l.x + (p.y-l.y)*l.dx/l.dy - p.x; }
      else if(allow.y){ if(Math.abs(l.dx) < 1e-6) return; dy = l.y + (p.x-l.x)*l.dy/l.dx - p.y; }
      else return;
      var d = Math.hypot(dx, dy);
      if(d <= tol && (!best || d < best.d)) best = {dx:dx, dy:dy, d:d};
    });
  });
  return best;
}
function shiftToCrossing(points, targets, tol){
  var best = null;
  points.forEach(function(p){
    var q = nearestPoint(p, targets, tol); if(!q) return;
    var d = Math.hypot(q.x-p.x, q.y-p.y);
    if(!best || d < best.d) best = {dx:q.x-p.x, dy:q.y-p.y, d:d};
  });
  return best;
}
/* ближайшая направляющая в пределах tol, по каждой оси отдельно */
function snapPointToGuides(pt, guides, zero, tol, allow){
  var out = {x:pt.x, y:pt.y, sx:false, sy:false};
  ['x','y'].forEach(function(axis){
    if(!allow[axis]) return;
    var best = null;
    guides.forEach(function(g){
      if(g.axis !== axis) return;
      var at = zero[axis] + g.pos, d = Math.abs(pt[axis]-at);
      if(d <= tol && (best===null || d < best.d)) best = {d:d, at:at};
    });
    if(best){ out[axis] = best.at; out['s'+axis] = true; }
  });
  return out;
}
/* точка искажения: сперва пересечение, затем ближайшее из наклонной линии и обычных направляющих */
function snapToGuides(pt, guides, zero, tol, allow){
  var lines = guideLines(guides, zero);
  if(allow.x && allow.y){
    var cross = nearestPoint(pt, crossings(lines), tol);
    if(cross) return {x:cross.x, y:cross.y, sx:true, sy:true};
  }
  var plain = snapPointToGuides(pt, guides.filter(function(g){ return g.axis; }), zero, tol, allow);
  var slant = shiftToLines([pt], lines.filter(function(l){ return !l.plain; }), tol, allow);
  var plainD = Math.min(plain.sx ? Math.abs(plain.x-pt.x) : Infinity,
                        plain.sy ? Math.abs(plain.y-pt.y) : Infinity);
  if(slant && slant.d < plainD)
    return {x:pt.x+slant.dx, y:pt.y+slant.dy, sx:allow.x, sy:allow.y};
  return plain;
}
