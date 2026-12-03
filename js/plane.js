/* The plane: one envelope around the whole flat composition. Math and data, no interface. */
"use strict";

/* ---------- плоскость ---------- */
/* пока плоскость включена, слои лежат плоско, а изгиб один на всех. S.plane.h записаны в долях
   общей рамки видимых слоёв, S.plane.frame — {w,h} той рамки: он сохраняется вместе с точками */
var PLANE_BOX = null;

function planeOn(){ return !!(S.plane && S.plane.on); }
function planeBox(shapes){ return unionRect(shapes.map(function(s){ return s.bb; })); }
function planeCurrentBox(){ return PLANE_BOX; }
/* null — гнуть нечего: точки остаются как были */
function planeRecompute(shapes){
  PLANE_BOX = planeBox(shapes);
  if(!PLANE_BOX) return null;
  S.plane.h = refitHandles(S.plane.h, S.plane.frame, PLANE_BOX);
  S.plane.frame = {w:PLANE_BOX.w, h:PLANE_BOX.h};
  return PLANE_BOX;
}
/* перевод плоской точки холста в изогнутую; матрица считается один раз на весь обход */
function planeMapper(){
  var b = PLANE_BOX, h = S.plane.h, M = envelopeMatrix(h, S.plane.mode);
  return function(p){
    var q = mapEnvelope(h, M, (p[0]-b.x)/b.w, (p[1]-b.y)/b.h);
    return [b.x+q[0]*b.w, b.y+q[1]*b.h];
  };
}
function planePoint(p){ return PLANE_BOX ? planeMapper()(p) : p; }
function planeBounds(){
  if(!PLANE_BOX) return null;
  var b = PLANE_BOX, map = planeMapper(), pts = [];
  for(var i=0;i<=32;i++){
    var x = b.x + b.w*i/32, y = b.y + b.h*i/32;
    pts.push(map([x, b.y]), map([x, b.y+b.h]), map([b.x, y]), map([b.x+b.w, y]));
  }
  var xs = pts.map(function(p){ return p[0]; }), ys = pts.map(function(p){ return p[1]; });
  var nx = Math.min.apply(null, xs), ny = Math.min.apply(null, ys);
  return {x:nx, y:ny, w:Math.max(Math.max.apply(null, xs)-nx, 1), h:Math.max(Math.max.apply(null, ys)-ny, 1)};
}
/* плоская фигура слоя, пропущенная через плоскость */
function bendShape(shape){
  var map = planeMapper();
  var warped = shape.warped.map(function(sp){ return sp.map(map); });
  return {uid:shape.uid, ink:shape.ink, subs:shape.subs, warped:warped,
          d:curveFrom(shape.subs, warped, Math.max(PLANE_BOX.h*0.0012, 0.005))};
}
