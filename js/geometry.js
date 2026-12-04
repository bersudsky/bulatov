/* Envelope math: the four corners (bilinear or homography) and the skew over them. */
"use strict";

/* ---------- геометрия ---------- */
function bez(p0,p1,p2,p3,t){
  var m=1-t, a=m*m*m, b=3*m*m*t, c=3*m*t*t, d=t*t*t;
  return [a*p0[0]+b*p1[0]+c*p2[0]+d*p3[0], a*p0[1]+b*p1[1]+c*p2[1]+d*p3[1]];
}
/* билинейная интерполяция по углам */
function bilin(h,u,v){
  var iu=1-u, iv=1-v;
  return [iu*iv*h.c00[0]+u*iv*h.c10[0]+u*v*h.c11[0]+iu*v*h.c01[0],
          iu*iv*h.c00[1]+u*iv*h.c10[1]+u*v*h.c11[1]+iu*v*h.c01[1]];
}
/* гомография единичного квадрата в четырёхугольник — как Free Distort */
function computeH(h){
  var p0=h.c00, p1=h.c10, p2=h.c11, p3=h.c01;
  var sx=p0[0]-p1[0]+p2[0]-p3[0], sy=p0[1]-p1[1]+p2[1]-p3[1];
  if(Math.abs(sx)<1e-9 && Math.abs(sy)<1e-9){
    return {a:p1[0]-p0[0], b:p3[0]-p0[0], c:p0[0],
            d:p1[1]-p0[1], e:p3[1]-p0[1], f:p0[1], g:0, k:0};
  }
  var dx1=p1[0]-p2[0], dx2=p3[0]-p2[0], dy1=p1[1]-p2[1], dy2=p3[1]-p2[1];
  var den=dx1*dy2-dy1*dx2;
  if(Math.abs(den)<1e-12) return null;
  var g=(sx*dy2-sy*dx2)/den, k=(dx1*sy-dy1*sx)/den;
  return {a:p1[0]-p0[0]+g*p1[0], b:p3[0]-p0[0]+k*p3[0], c:p0[0],
          d:p1[1]-p0[1]+g*p1[1], e:p3[1]-p0[1]+k*p3[1], f:p0[1], g:g, k:k};
}
function applyH(M,u,v){
  var w=M.g*u+M.k*v+1;
  if(Math.abs(w)<1e-6) w = w<0 ? -1e-6 : 1e-6;
  return [(M.a*u+M.b*v+M.c)/w, (M.d*u+M.e*v+M.f)/w];
}
/* гомография корректна только на выпуклом четырёхугольнике */
function isConvex(h){
  var p=[h.c00,h.c10,h.c11,h.c01], s=0;
  for(var i=0;i<4;i++){
    var a=p[i], b=p[(i+1)%4], c=p[(i+2)%4];
    var cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if(Math.abs(cr)<1e-12) continue;
    var sg = cr>0 ? 1 : -1;
    if(s===0) s=sg; else if(sg!==s) return false;
  }
  return true;
}
var HMAT=null;
function envelopeMatrix(h, mode){ return (mode==='persp' && isConvex(h)) ? computeH(h) : null; }
function updateMatrix(){ HMAT = envelopeMatrix(S.h, S.mode); }
/* четыре угла: с матрицей — перспектива, без неё — равномерно вдоль рёбер */
function mapEnvelope(h, M, u, v){ return M ? applyH(M,u,v) : bilin(h,u,v); }

/* ---------- наклон ---------- */
/* ложится поверх углов, вокруг середины рамки box. Точки — в долях рамки, углы заданы на экране,
   поэтому в доли они переводятся через стороны рамки */
function skewTerms(skew, box){
  var x = Math.tan(((skew && skew.x) || 0)*Math.PI/180), y = Math.tan(((skew && skew.y) || 0)*Math.PI/180);
  return {x:x, y:y, a:x*box.h/box.w, b:y*box.w/box.h};
}
function skewUV(skew, box, u, v){
  var k = skewTerms(skew, box);
  return [u - (v-0.5)*k.a, v - (u-0.5)*k.b];
}
/* обратно: определитель 1 - tg x * tg y не ноль, пока оба угла меньше 45 градусов */
function unskewUV(skew, box, u, v){
  var k = skewTerms(skew, box), den = 1 - k.x*k.y, du = u-0.5, dv = v-0.5;
  return [0.5 + (du + k.a*dv)/den, 0.5 + (dv + k.b*du)/den];
}
/* вся огибающая: углы, потом наклон */
function mapShape(h, M, skew, box, u, v){
  var q = mapEnvelope(h, M, u, v);
  return skewUV(skew, box, q[0], q[1]);
}
/* изгиб рабочего слоя; в блоке слои лежат плоско, их форма не трогается. box — рамка,
   в долях которой взяты u и v. Из этого строятся фигуры слоёв */
function ownWarpUV(u,v,box){
  return S.blk ? [u,v] : mapShape(S.h, HMAT, S.skew, box || geo.bb, u, v);
}
/* то же там, где его видят инструменты: на плоской половине прямо */
function warpUV(u,v,box){ return paneRole() === 'flat' ? [u,v] : ownWarpUV(u,v,box); }
