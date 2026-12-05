/* Layers on the canvas: finished shapes of every visible layer, computing and caching the unselected. */
"use strict";

/* ---------- фигуры слоёв ---------- */
var LAYER_CACHE = {};

/* выполнить fn, временно выложив другой слой; выбранный и его геометрия возвращаются как были */
function withLayer(uid, fn){
  ensureLayers();
  var home = S.layer;
  if(uid === home) return fn();
  var keep = {geo:geo, hit:GLYPH_HIT, xs:LAYOUT_X};
  if(!openLayer(uid)) return undefined;
  AWAY++;
  try{ return fn(); }
  finally{
    AWAY--;
    openLayer(home);
    geo = keep.geo; GLYPH_HIT = keep.hit; LAYOUT_X = keep.xs;
    updateMatrix(); showCounts();
  }
}
/* рамки полей выбранного слоя в координатах холста, пропущенные через warp(u,v) */
function fieldPolygons(warp){
  var bb = geo.bb;
  return textBoxes(lineLayout(), LAYOUT_X, S.lines.length).map(function(b){
    return boxPoints(b, function(x, y){
      var q = warp((x-bb.x)/bb.w, (y-bb.y)/bb.h);
      return {x:bb.x+q[0]*bb.w, y:bb.y+q[1]*bb.h};
    });
  });
}
function unwarped(u, v){ return [u, v]; }
function currentShape(){
  if(!geo.bb) return null;
  return {uid:S.layer, ink:S.ink, d:geo.d, bb:geo.bb, subs:geo.subs, warped:geo.warped,
          frame:frameBounds(), boxes:fieldPolygons(ownWarpUV), flatBoxes:fieldPolygons(unwarped)};
}
/* всё, от чего зависит вид невыбранного слоя. Перемена одного лишь места не меняет его вида —
   только сдвигает: изгиб записан в долях рамки */
function layerKey(r){
  return JSON.stringify([LAYER_KEYS.map(function(k){ return k==='x' || k==='y' ? 0 : r[k]; }), r.frame, S.size, S.align,
                         DEFAULT_FONT_ID, DEFAULT_AXES, Object.keys(FONTS)]);
}
/* та же фигура, сдвинутая на dx, dy; в d только пары «x y» после M, L и C */
function shiftShape(s, dx, dy){
  if(!s) return s;
  function pair(p){ return [p[0]+dx, p[1]+dy]; }
  function rect(b){ return b && {x:b.x+dx, y:b.y+dy, w:b.w, h:b.h}; }
  return {uid:s.uid, ink:s.ink, bb:rect(s.bb), frame:rect(s.frame),
    d:s.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, function(m, x, y){ return (+x+dx).toFixed(2)+' '+(+y+dy).toFixed(2); }),
    subs:s.subs.map(function(sp){ return {pts:sp.pts.map(pair), segs:sp.segs}; }),
    warped:s.warped.map(function(sp){ return sp.map(pair); }),
    boxes:polys(s.boxes), flatBoxes:polys(s.flatBoxes)};
  function polys(list){ return list && list.map(function(poly){ return poly.map(function(q){ return {x:q.x+dx, y:q.y+dy}; }); }); }
}
/* null — в слое нет букв */
function layerShape(uid){
  ensureLayers();
  if(uid === S.layer) return currentShape();
  var r = layerRecord(uid); if(!r) return null;
  var hit = LAYER_CACHE[uid];
  if(hit && hit.key === layerKey(r) && (!hit.rough || gesturing())){
    /* сдвигают всегда построенную: округления не копятся */
    if(r.x !== hit.x || r.y !== hit.y){
      hit.shape = shiftShape(hit.built, r.x - hit.bx, r.y - hit.by);
      hit.x = r.x; hit.y = r.y;
    }
    return hit.shape;
  }
  var rough = gesturing();                 /* построенный на ходу потом строится заново, начисто */
  var shape = withLayer(uid, function(){ recompute(); return currentShape(); });
  /* ключ — после расчёта: он мог пересчитать точки под новую рамку */
  LAYER_CACHE[uid] = {key:layerKey(r), rough:rough, shape:shape, built:shape, bx:r.x, by:r.y, x:r.x, y:r.y};
  return shape;
}
/* точки сохраняются без рамки, поэтому перед записью каждый слой приводится к нынешней:
   скрытый не рисуется и иначе остался бы в долях старой (шрифт по умолчанию успели сменить) */
function settleLayers(){
  if(typeof settleBlocks === 'function') settleBlocks();
  S.layers.forEach(function(r){ if(r.uid !== S.layer) layerShape(r.uid); });
  settleBends(visibleShapes());
}
/* от заднего к переднему; выбранный виден всегда */
function visibleLayers(){
  ensureLayers();
  return S.layers.filter(function(r){ return r.uid === S.layer || r.visible; });
}
/* удалённые слои и блоки не держат построенного */
function pruneCaches(){
  var layers = {}, blocks = {};
  S.layers.forEach(function(r){ layers[r.uid] = true; });
  (S.blocks || []).forEach(function(b){ blocks[b.id] = true; });
  [LAYER_CACHE, BLOCK_CACHE, BEND_CACHE, FLAT_CACHE].forEach(function(cache){
    Object.keys(cache).forEach(function(uid){ if(!layers[uid]) delete cache[uid]; });
  });
  Object.keys(BEND_BOX).forEach(function(id){ if(!blocks[id]) delete BEND_BOX[id]; });
}
function visibleShapes(){
  pruneCaches();
  return visibleLayers().map(function(r){ return layerShape(r.uid); }).filter(Boolean);
}
function unionRect(rects){
  var list = rects.filter(Boolean); if(!list.length) return null;
  var x = Math.min.apply(null, list.map(function(r){ return r.x; }));
  var y = Math.min.apply(null, list.map(function(r){ return r.y; }));
  return {x:x, y:y,
          w:Math.max.apply(null, list.map(function(r){ return r.x+r.w; })) - x,
          h:Math.max.apply(null, list.map(function(r){ return r.y+r.h; })) - y};
}

/* всё, что было выделено, принадлежало прежнему слою */
function resetSelection(){
  selectedField = null; openField = null; kernSel = null; leadingActive = null;
  drag = {key:null, start:null, axis:null};
}
/* ---------- выбор и перенос на холсте ---------- */
/* слой под точкой экрана: по рамкам его полей, передний выигрывает */
function layerAt(p){
  var list = visibleLayers();
  for(var i=list.length-1;i>=0;i--){
    var shape = paneShape(list[i].uid); if(!shape) continue;
    var hit = shape.boxes.some(function(poly){
      return pointInPolygon(p, poly.map(function(q){ return canvasToScreen(q.x, q.y); }));
    });
    if(hit) return list[i].uid;
  }
  return null;
}
/* наименьший сдвиг в пределах tol, ставящий одну из точек на линию, по каждой оси отдельно */
function layerSnap(points, targets, tol, allow){
  function nearest(axis){
    var best = 0, bd = Infinity;
    if(allow[axis]) points.forEach(function(p){
      targets[axis].forEach(function(t){
        var d = t - p[axis];
        if(Math.abs(d) <= tol && Math.abs(d) < bd){ bd = Math.abs(d); best = d; }
      });
    });
    return best;
  }
  return {dx:nearest('x'), dy:nearest('y')};
}
/* углы огибающей и точка привязки слоя липнут к направляющим и нулю линеек */
/* углы рамки выбранного слоя, по кругу от левого верхнего; в блоке и на плоской половине он прямой */
function layerCorners(){
  var b = geo.bb; if(!b) return [];
  if(S.blk || paneRole() === 'flat') return [{x:b.x, y:b.y}, {x:b.x+b.w, y:b.y}, {x:b.x+b.w, y:b.y+b.h}, {x:b.x, y:b.y+b.h}];
  return ['c00','c10','c11','c01'].map(function(k){ var p = hPos(k); return {x:p[0], y:p[1]}; });
}
function layerSnapPoints(){
  var parts = movingParts(), uids = selectedUids();
  /* один блок целиком липнет своей рамкой по буквам, а с раскладкой ещё и линией выключки */
  if(parts.blocks.length === 1 && !parts.free.length){
    var b = blockById(parts.blocks[0]), all = blockBounds(b.id), rect = bendBox(b.id);
    /* изогнутый блок липнет своими четырьмя точками там, где они видны */
    if(rect && !isUnbent(b) && paneRole() !== 'flat') return KEYS.map(function(k){
      var q = skewUV(b.skew, rect, b.h[k][0], b.h[k][1]);
      return {x:rect.x+q[0]*rect.w, y:rect.y+q[1]*rect.h};
    });
    if(all){
      var pts = [{x:all.x0, y:all.top}, {x:all.x1, y:all.top}, {x:all.x1, y:all.bottom}, {x:all.x0, y:all.bottom}];
      return b.auto ? pts.concat([{x:b.x, y:b.top}]) : pts;
    }
  }
  if(uids.length > 1){
    var box = unionRect(uids.map(function(uid){ var s = paneShape(uid); return s && s.frame; }));
    return box ? [{x:box.x, y:box.y}, {x:box.x+box.w, y:box.y}, {x:box.x+box.w, y:box.y+box.h}, {x:box.x, y:box.y+box.h}] : [];
  }
  return layerCorners().concat([{x:S.x, y:S.y}]);
}
function layerSnapTargets(){
  var zero = rulerZero(), out = {x:[zero.x], y:[zero.y]};
  paneGuides().forEach(function(g){ if(g.axis) out[g.axis].push(zero[g.axis] + g.pos); });
  return out;
}
/* куда сдвинуть слой с точками points: на пересечение направляющих, иначе на ближайшее из
   наклонной линии и обычных направляющих с нулём линеек (по осям, как раньше) */
function layerGuideShift(points, tol, allow){
  var lines = guideLines(paneGuides(), rulerZero()), targets = layerSnapTargets();
  if(allow.x && allow.y){
    var cross = shiftToCrossing(points, crossings(lines), tol);
    if(cross) return {dx:cross.dx, dy:cross.dy};
  }
  var slant = shiftToLines(points, lines.filter(function(l){ return !l.plain; }), tol, allow);
  if(slant){
    var plainD = Infinity;
    ['x','y'].forEach(function(axis){
      if(allow[axis]) points.forEach(function(p){
        targets[axis].forEach(function(t){ plainD = Math.min(plainD, Math.abs(t-p[axis])); });
      });
    });
    if(slant.d < plainD) return {dx:slant.dx, dy:slant.dy};
  }
  return layerSnap(points, targets, tol, allow);
}
/* перетащить выделенное. Option — тащат копию: она появляется с первым движением */
function moveSession(uid, ev){
  var at = overlayPoint(ev), copying = !!ev.altKey;
  /* на плоской половине участников блока берут по одному */
  if(paneRole() === 'flat' && blockOf(uid) && entered() !== blockOf(uid)) setSelection([uid], blockOf(uid));
  var wasPicked = layerPicked(uid);
  if(!wasPicked) setSelection([itemOf(uid)], blockOf(uid) === entered() ? entered() : '');
  /* участника изогнутого блока двигают плоским, а направляющие стоят среди изогнутого: не липнет.
     Блок целиком сдвигается на экране на столько же, на сколько плоским */
  var alone = !!entered() && bentCanvas();
  var flat = alone ? screenFlattener() : function(p){ return p; }, p0 = flat(at), snaps = !alone;
  var target = null, before = null, added = null, points = null, moved = false;
  function begin(){
    if(copying){
      added = selectionStep({op:'added'});
      added.uids = pasteClip(copyItems(selected()), {dx:0, dy:0});
      setSelection(added.uids.map(itemOf), entered());
    }
    target = selectionMover(); before = target.step(); points = layerSnapPoints();
  }
  function done(){
    document.getElementById('hudDrag').textContent = '';
    render();                                   /* без refit(): вид не меняется */
  }
  return {
    move: function(e){
      var p = flat(overlayPoint(e));
      if(!moved && Math.hypot(p.x-p0.x, p.y-p0.y) < 3) return;
      if(!moved){ moved = true; begin(); }
      var u = unitsPerPx(), dx = (p.x-p0.x)*u, dy = (p.y-p0.y)*u, allow = {x:true, y:true};
      if(e.shiftKey){
        if(Math.abs(dx) >= Math.abs(dy)){ dy = 0; allow.y = false; }
        else { dx = 0; allow.x = false; }
      }
      if(snaps && S.snap && S.rulers){
        var s = layerGuideShift(points.map(function(q){ return {x:q.x+dx, y:q.y+dy}; }), 6*u, allow);
        dx += s.dx; dy += s.dy;
      }
      target.to(dx, dy);
      var now = target.at();
      document.getElementById('hudDrag').innerHTML =
        target.name+' <b>'+Math.round(now.x*100)/100+', '+Math.round(now.y*100)/100+'</b>';
      render();
    },
    end: function(){
      if(!moved){
        /* щелчок по одному из нескольких оставляет его одного */
        if(selected().length > 1) setSelection([itemOf(uid)], entered());
        selectFieldAt(at);
      }
      else if(added) pushUndo(JSON.stringify(added));
      else if(target.moved()) pushUndo(before);
      done();
    },
    cancel: function(){
      if(added){ takeLayers(added.uids); setSelection(added.sel, added.inside); }
      else if(moved) target.to(0, 0);
      done();
    }
  };
}
function nudgeLayer(key, shift, repeat){
  var d = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[key];
  if(!d || typingActive() || !selected().length) return false;
  var target = selectionMover();
  if(!repeat) pushUndo(target.step());          /* удержание клавиши — один шаг отмены */
  var n = shift ? 10 : 1;
  target.to(d[0]*n, d[1]*n);
  render();
  return true;
}
/* ниже выделения, интерлиньяжа и набора: они принадлежат выбранному слою */
overlayTool(40, function(p){
  var uid = layerAt(p);
  if(!uid || (S.kernMode && textHere() && uid === S.layer && layerFocused())) return null;
  return {key:'move-'+uid, cursor:'move', start:function(ev){
    if(ev.shiftKey){ toggleSelected(itemOf(uid)); return null; }
    return moveSession(uid, ev);
  }};
});
