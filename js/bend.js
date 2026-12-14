/* A bend on each block: its frame, members mapped through it, and whose shape is under the hand. */
"use strict";

/* ---------- изгиб блока ---------- */
/* участник держит свой изгиб, а изгиб блока ложится на всех поверх него. b.h записаны в долях общей рамки видимых
   участников (на любой глубине), b.frame — {w,h} той рамки: он сохраняется вместе с точками.
   Blocks inside blocks: the outermost bent block around a layer bends it; blocks inside a bent block
   are not bent by their own: it is set aside (kept, not shown, no points) until the block
   around them is straight again or Ungroup frees them. Inside a straight block an inner block bends */
var BEND_BOX = {}, BEND_CACHE = {};
function resetBends(){ BEND_BOX = {}; BEND_CACHE = {}; }
function bendFields(b){
  if(!b.h) b.h = defaultHandles();
  if(!b.skew) b.skew = noSkew();
  if(!b.mode) b.mode = 'persp';
  if(b.frame === undefined) b.frame = null;
  return b;
}
function straightenBlock(b){
  b.h = defaultHandles(); b.skew = noSkew(); b.mode = 'persp'; b.frame = null;
}
function isUnbent(shape){ return sameShape(shape.h, defaultHandles()) && !(shape.skew && (shape.skew.x || shape.skew.y)); }
/* общая рамка участников среди плоских фигур; null — букв нет */
function blockFrame(id, shapes){
  var parents = blockParents();
  return unionRect(shapes.filter(function(s){ return insideOf(blockOf(s.uid), id, parents); })
                         .map(function(s){ return s.frame || s.bb; }));
}
/* рамки блоков — по нынешним плоским фигурам; углы рёбер остаются прежними */
function settleBends(shapes){
  (S.blocks || []).forEach(function(b){
    var rect = blockFrame(b.id, shapes);
    if(!rect){ delete BEND_BOX[b.id]; return; }
    b.h = refitHandles(b.h, b.frame, rect);
    b.frame = {w:rect.w, h:rect.h};
    BEND_BOX[b.id] = rect;
  });
}
function bendBox(id){ return BEND_BOX[id] || null; }
/* перевод плоской точки холста в изогнутую; матрица считается один раз на весь обход */
function blockMapper(b, rect){
  var h = b.h, M = envelopeMatrix(h, b.mode);
  return function(p){
    var q = mapShape(h, M, b.skew, rect, (p[0]-rect.x)/rect.w, (p[1]-rect.y)/rect.h);
    return [rect.x+q[0]*rect.w, rect.y+q[1]*rect.h];
  };
}
/* края рамки блока там, где они видны */
function bendBounds(b, rect){
  var map = blockMapper(b, rect);
  return pointsRect(edgePoints(function(u, v){ return map([rect.x + u*rect.w, rect.y + v*rect.h]); }));
}
/* изгиб, под которым лежит предмет (слой или блок): самого внешнего изогнутого блока вокруг него;
   null — вокруг него нет изогнутого блока */
function bendOver(id){
  var around = itemChain(id).slice(1).reverse();
  for(var i = 0; i < around.length; i++){
    var b = blockById(around[i]), rect = b && bendBox(b.id);
    if(rect && !isUnbent(b)) return {block:b, box:rect};
  }
  return null;
}
/* the bend items are seen through from outside, when they all share it; null: none, or the flat pane */
function itemsBend(ids){
  if(paneRole() === 'flat' || !ids.length || ids.some(function(id){ return !blockById(id) && !layerRecord(id); })) return null;
  var over = bendOver(ids[0]);
  return over && ids.every(function(id){ var o = bendOver(id); return o && o.block.id === over.block.id; }) ? over : null;
}
/* a block inside a bent block: its own bend is set aside */
function bendAside(id){ return !!blockById(id) && !!bendOver(id); }
/* плоская фигура участника, пропущенная через изгиб блока; пока тянут — ломаной */
function bendShape(shape, b, rect, rough){
  var map = blockMapper(b, rect);
  var warped = shape.warped.map(function(sp){ return sp.map(map); });
  return {uid:shape.uid, ink:shape.ink, bb:shape.bb, subs:shape.subs, warped:warped,
          frame:pointsRect([].concat.apply([], warped)),
          boxes:(shape.boxes || []).map(function(poly){
            return poly.map(function(q){ var p = map([q.x, q.y]); return {x:p[0], y:p[1]}; });
          }),
          d:rough ? polyPath(warped) : curveFrom(shape.subs, warped, Math.max(rect.h*0.0012, 0.005))};
}
/* фигура слоя такой, какой она видна в композиции. Готовые кривые помнятся до перемены */
function composeShape(shape, rough){
  var over = bendOver(shape.uid);
  if(!over) return shape;
  var b = over.block, key = JSON.stringify([b.id, b.h, b.skew, b.mode, over.box, shape.ink]) + shape.d;
  var hit = BEND_CACHE[shape.uid];
  if(hit && hit.key === key) return hit.shape;
  var out = bendShape(shape, b, over.box, rough);
  if(!rough) BEND_CACHE[shape.uid] = {key:key, shape:out};
  return out;
}
function composeShapes(shapes, rough){ return shapes.map(function(s){ return composeShape(s, rough); }); }

/* ---------- где видна точка ---------- */
/* изгиб, сквозь который сейчас видят рабочий слой: на плоской половине его нет. Инструменты
   набора и раскладки считают плоскими и переводят точки туда и обратно */
function hostBend(){ return paneRole() === 'flat' ? null : bendOver(S.layer); }
function bentCanvas(){ return !!hostBend(); }
/* плоская точка холста -> где она видна */
function shownPoint(p){
  var over = hostBend(); if(!over) return p;
  var q = blockMapper(over.block, over.box)([p.x, p.y]);
  return {x:q[0], y:q[1]};
}
/* обратный перевод по нынешнему изгибу. Снимается один раз: перенос участника и тяга интерлиньяжа
   меняют рамку блока, а отсчитывать надо от той, при которой нажали */
function screenFlattener(){ return flattenerFor(hostBend()); }
/* the same through a given bend {block, box} (from bendOver()); null: none */
function flattenerFor(over){
  if(!over) return function(p){ return p; };
  var map = blockMapper(over.block, over.box), h = Math.max(over.box.w, over.box.h)*1e-5;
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

/* ---------- чью форму правят ---------- */
/* выделенного блока или свободного слоя, а при открытом редакторе — того, что в нём.
   null — гнуть нечего: ничего, несколько или участник внутри блока */
function bendOwner(){
  var id = editorOpen() ? editorTarget() : (focusBlock() || (layerFocused() && !S.blk ? S.layer : ''));
  var b = id && blockById(id);
  if(b && bendAside(b.id)) return null;
  if(b) return {block:b, h:b.h, skew:b.skew, mode:b.mode, box:bendBox(b.id)};
  if(id && id === S.layer && !S.blk) return {block:null, h:S.h, skew:S.skew, mode:S.mode, box:geo.bb};
  return null;
}
/* есть ли на этой половине точки: на плоской их нет */
function pointsHere(){ return paneRole() !== 'flat' && !!bendOwner(); }
/* огибающая под рукой. h меняют на месте; warp даёт видимое место вместе с наклоном.
   box null — точек нет */
function envelope(){
  var o = bendOwner();
  if(!o) return {h:S.h, skew:S.skew, box:null, mode:S.mode, warp:ownWarpUV};
  if(!o.block) return {h:o.h, skew:o.skew, box:o.box, mode:o.mode, warp:ownWarpUV};
  var M = envelopeMatrix(o.h, o.mode);
  return {h:o.h, skew:o.skew, box:o.box, mode:o.mode,
          warp:function(u,v){ return mapShape(o.h, M, o.skew, o.box, u, v); }};
}
function bendSnapshot(){
  var b = bendOwner().block;
  return JSON.stringify({op:'bend', blk:b.id, h:b.h, frame:b.frame});
}
/* блок, чей шаг отменяют, должен быть под рукой: иначе перемены не видно */
function showBend(id){
  var o = bendOwner();
  if(!o || !o.block || o.block.id !== id) selectBlock(id);
}
function restoreBend(u){
  var b = blockById(u.blk); if(!b) return;
  b.h = u.h; b.frame = u.frame;
  showBend(u.blk);
  render();
}

/* Ungroup of a bent block: each item that stood right in it takes the bend it was seen through, as its
   own four corners, so the letters stay where they were. A corner is the block's map of the corner of the
   item's frame, where a layer's own bend put it; the skew is folded into the corners */
function bakeBend(b, kids){
  var box = bendBox(b.id); if(!box) return;
  var map = blockMapper(b, box);
  kids.forEach(function(k){
    var inner = blockById(k), rect = null, target, own = null;
    if(inner){ rect = bendBox(k); target = inner; }
    else {
      var sh = layerShape(k); rect = sh && sh.bb;
      target = k === S.layer ? S : layerRecord(k);
    }
    if(!rect || !target || !(rect.w > 0) || !(rect.h > 0)) return;
    if(!inner) own = {h:target.h, skew:target.skew, M:envelopeMatrix(target.h, target.mode)};
    var h = {};
    [['c00',0,0],['c10',1,0],['c11',1,1],['c01',0,1]].forEach(function(c){
      var at = own ? mapShape(own.h, own.M, own.skew, rect, c[1], c[2]) : [c[1], c[2]];
      var q = map([rect.x + at[0]*rect.w, rect.y + at[1]*rect.h]);
      h[c[0]] = [(q[0]-rect.x)/rect.w, (q[1]-rect.y)/rect.h];
    });
    putShape(target, {h:h, skew:noSkew(), mode:b.mode, frame:{w:rect.w, h:rect.h}}, !inner && k === S.layer);
  });
  BEND_CACHE = {};
}
