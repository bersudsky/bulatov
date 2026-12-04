/* The plane: one envelope around the whole flat composition, and whose shape is being edited. */
"use strict";

/* ---------- плоскость ---------- */
/* пока плоскость включена, слои лежат плоско, а изгиб один на всех. S.plane.h записаны в долях
   общей рамки видимых слоёв, S.plane.frame — {w,h} той рамки: он сохраняется вместе с точками */
var PLANE_BOX = null;

/* on — композиция гнётся плоскостью; open — слева открыт плоский редактор. В настройках,
   сохранённых до появления open, редактор открыт */
function planeOn(){ return !!(S.plane && S.plane.on); }
/* без плоскости гнуть можно только выделенный свободный слой: участник блока лежит прямо */
function flatMember(){ return !planeOn() && !(layerFocused() && !S.stack); }
/* есть ли на этой половине точки: плоскости на изогнутой стороне, иначе выделенного слоя */
function pointsHere(){ return paneRole() === 'bent' || (!planeOn() && !flatMember()); }
function planeOpen(){ return planeOn() && S.plane.open !== false; }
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
    var q = mapShape(h, M, S.plane.skew, b, (p[0]-b.x)/b.w, (p[1]-b.y)/b.h);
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
function bendShape(shape, rough){
  var map = planeMapper();
  var warped = shape.warped.map(function(sp){ return sp.map(map); });
  return {uid:shape.uid, ink:shape.ink, subs:shape.subs, warped:warped,
          d:rough ? polyPath(warped) : curveFrom(shape.subs, warped, Math.max(PLANE_BOX.h*0.0012, 0.005))};
}

/* ---------- чью форму правят ---------- */
/* 'normal' — обычный холст, 'flat' — плоская половина, 'bent' — изогнутая композиция:
   правая половина или единственный холст при закрытом редакторе */
function paneRole(){
  if(!planeOn()) return 'normal';
  return planeOpen() && currentPane() !== 'bent' ? 'flat' : 'bent';
}
/* ---------- холст с изгибом без редактора ---------- */
/* при закрытом редакторе набирать и раскладывать больше негде: инструменты работают прямо по
   изогнутым буквам. Считают они по-прежнему плоскими, переводя точки туда и обратно */
function bentCanvas(){ return planeOn() && !planeOpen(); }
function textHere(){ return paneRole() !== 'bent' || bentCanvas(); }
/* плоская точка холста -> где она видна */
function shownPoint(p){
  if(!bentCanvas() || !PLANE_BOX) return p;
  var q = planePoint([p.x, p.y]);
  return {x:q[0], y:q[1]};
}
/* обратный перевод по нынешней плоскости. Снимается один раз: перенос слоя и тяга интерлиньяжа
   меняют рамку плоскости, а отсчитывать надо от той, при которой нажали */
function screenFlattener(){
  if(!bentCanvas() || !PLANE_BOX) return function(p){ return p; };
  var map = planeMapper(), h = Math.max(PLANE_BOX.w, PLANE_BOX.h)*1e-5;
  return function(p){
    var t = screenToCanvas(p.x, p.y), x = t.x, y = t.y;
    for(var i=0;i<20;i++){                                   /* Ньютон: якобиан по разностям */
      var q = map([x, y]), ex = q[0]-t.x, ey = q[1]-t.y;
      if(Math.abs(ex) + Math.abs(ey) < h) break;
      var a = map([x+h, y]), b = map([x, y+h]);
      var ax = (a[0]-q[0])/h, ay = (a[1]-q[1])/h, bx = (b[0]-q[0])/h, by = (b[1]-q[1])/h;
      var det = ax*by - bx*ay;
      if(!det) break;
      x -= (ex*by - ey*bx)/det; y -= (ey*ax - ex*ay)/det;
    }
    return canvasToScreen(x, y);
  };
}
function flatPoint(p){ return screenFlattener()(p); }
function flatCanvas(p){ var s = flatPoint(p); return screenToCanvas(s.x, s.y); }

/* огибающая под рукой: плоскости на изогнутой стороне, иначе выбранного слоя. h меняют на месте.
   warp даёт видимое место вместе с наклоном */
function envelope(){
  if(paneRole() !== 'bent') return {h:S.h, skew:S.skew, box:geo.bb, mode:S.mode, warp:warpUV};
  var h = S.plane.h, M = envelopeMatrix(h, S.plane.mode);
  return {h:h, skew:S.plane.skew, box:PLANE_BOX, mode:S.plane.mode,
          warp:function(u,v){ return mapShape(h, M, S.plane.skew, PLANE_BOX, u, v); }};
}
/* рамку плоскости — по нынешним плоским слоям; без включённой плоскости делать нечего */
function syncPlane(){ return planeOn() ? planeRecompute(visibleShapes()) : null; }
/* изогнутые фигуры для холста: пока тянут, ломаной; готовые кривые помнятся до перемены */
var BENT_CACHE = {};
function bentShapes(shapes, rough){
  if(!syncPlane()) return [];
  return shapes.map(function(s){
    var key = JSON.stringify([S.plane.h, S.plane.skew, S.plane.mode, PLANE_BOX, s.ink]) + s.d;
    var hit = BENT_CACHE[s.uid];
    if(hit && hit.key === key) return hit.shape;
    var shape = bendShape(s, rough);
    if(!rough) BENT_CACHE[s.uid] = {key:key, shape:shape};
    return shape;
  });
}
function switchPlane(change){
  finishTyping(); resetSelection();
  deselectGuide();                              /* выделение принадлежало прежней половине */
  change();
  usePane('main'); applyPanes();
  recompute(); syncPlane(); syncUI(); refit();
}
/* создать плоскость и открыть редактор — или снять её: слои возвращают свои формы,
   точки плоскости остаются до следующего раза */
function setPlane(on){
  switchPlane(function(){ S.plane.on = !!on; if(on) S.plane.open = true; });
}
function releasePlane(){ setPlane(false); }
/* редактор открыли или закрыли: изгиб остаётся */
function setPlaneOpen(open){ switchPlane(function(){ S.plane.open = !!open; }); }
/* кнопка Plane: в первый раз создаёт плоскость, дальше открывает и закрывает редактор */
function togglePlane(){
  if(!planeOn()) setPlane(true); else setPlaneOpen(!planeOpen());
}
/* плоскость из сохранённого состояния: переключатель, точки, режим и рамка. Направляющие и
   разделитель остаются свои. В старом состоянии плоскости нет — она только выключается */
function assignPlane(p){
  var on = !!(p && p.on);
  if(on !== planeOn() && typeof deselectGuide === 'function') deselectGuide();
  S.plane.on = on;
  if(!p) return;
  ['h','skew','curved','mode','frame'].forEach(function(k){
    if(p[k] !== undefined) S.plane[k] = JSON.parse(JSON.stringify(p[k]));
  });
}
function planeSnapshot(){ return JSON.stringify({op:'plane', h:S.plane.h, frame:S.plane.frame}); }
/* отмена шага плоскости при выключенной плоскости включает её: иначе перемены не видно */
function restorePlane(u){
  S.plane.h = u.h; S.plane.frame = u.frame;
  if(!planeOn()) setPlane(true);
  else { syncPlane(); render(); }
}
