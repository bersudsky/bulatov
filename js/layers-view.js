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
  try{ return fn(); }
  finally{
    openLayer(home);
    geo = keep.geo; GLYPH_HIT = keep.hit; LAYOUT_X = keep.xs;
    updateMatrix(); showCounts();
  }
}
/* рамки полей выбранного слоя в координатах холста */
function fieldPolygons(){
  return textBoxes(lineLayout(), LAYOUT_X, S.lines.length).map(function(b){
    return boxPoints(b, function(x, y){ return warpedPoint((x-geo.bb.x)/geo.bb.w, y); });
  });
}
function currentShape(){
  if(!geo.bb) return null;
  return {uid:S.layer, ink:S.ink, d:geo.d, bb:geo.bb, warped:geo.warped,
          frame:frameBounds(), boxes:fieldPolygons()};
}
/* всё, от чего зависит вид невыбранного слоя */
function layerKey(r){
  return JSON.stringify([LAYER_KEYS.map(function(k){ return r[k]; }), r.frame, S.size, S.align,
                         DEFAULT_FONT_ID, DEFAULT_AXES, Object.keys(FONTS)]);
}
/* null — в слое нет букв */
function layerShape(uid){
  ensureLayers();
  if(uid === S.layer) return currentShape();
  var r = layerRecord(uid); if(!r) return null;
  var hit = LAYER_CACHE[uid];
  if(hit && hit.key === layerKey(r)) return hit.shape;
  var shape = withLayer(uid, function(){
    recompute();
    var s = currentShape();
    if(s) s.d = curvePathData(QUALITY*2) || s.d;
    return s;
  });
  /* ключ — после расчёта: он мог пересчитать точки под новую рамку */
  LAYER_CACHE[uid] = {key:layerKey(r), shape:shape};
  return shape;
}
/* от заднего к переднему; выбранный виден всегда */
function visibleLayers(){
  ensureLayers();
  return S.layers.filter(function(r){ return r.uid === S.layer || r.visible; });
}
function visibleShapes(){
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

/* ---------- выбор слоя ---------- */
/* всё, что было выделено, принадлежало прежнему слою */
function resetSelection(){
  selectedField = null; openField = null; kernSel = null; leadingActive = null;
  drag = {key:null, start:null, axis:null};
}
function selectLayer(uid){
  ensureLayers();
  if(!layerRecord(uid)) return;
  finishTyping();
  openLayer(uid);
  layerRecord(uid).visible = true;
  resetSelection(); syncUI(); render();
}
