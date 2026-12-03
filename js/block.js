/* The block: chosen layers stacked with one gap and one alignment. Members, measuring, settling. */
"use strict";

/* ---------- участники ---------- */
/* запись выбранного слоя устаревшая: его участие читается из S */
function isMember(r){ return !!(r.uid === S.layer ? S.stack : r.stack); }
/* сверху вниз, как в списке слоёв; скрытые тоже */
function blockMembers(){
  return (S.layers || []).slice().reverse().filter(isMember);
}
function shownMembers(){
  return blockMembers().filter(function(r){ return r.uid === S.layer || r.visible; });
}

/* ---------- замер ---------- */
var BLOCK_CACHE = {};
/* всё, от чего зависят размеры выложенного слоя; место — нет */
function measureKey(){
  return JSON.stringify([LAYER_KEYS.map(function(k){ return k==='x' || k==='y' ? 0 : S[k]; }),
                         S.size, S.align, DEFAULT_FONT_ID, DEFAULT_AXES, Object.keys(FONTS)]);
}
/* рамка выложенного слоя относительно его x и y: по высоте от прописных первой непустой
   строки до базовой последней, по ширине — по краям букв. Пустому — место под прописную */
function measureLayer(){
  var key = measureKey(), hit = BLOCK_CACHE[S.layer];
  if(hit && hit.key === key) return hit.m;
  var keepHit = GLYPH_HIT, keepXs = LAYOUT_X;
  var rows = lineLayout().filter(function(r){ return r.text.trim(); });
  var x0 = Infinity, x1 = -Infinity;
  if(rows.length) flatten(buildPath(), 2).forEach(function(sp){
    sp.pts.forEach(function(p){ x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); });
  });
  GLYPH_HIT = keepHit; LAYOUT_X = keepXs;
  var m;
  if(x1 < x0) m = {empty:true, box:{x0:0, x1:0, top:-lineCapExact(S.lines[S.main] || S.lines[0]), bottom:0}};
  else m = {empty:false, box:{x0:x0 - S.x, x1:x1 - S.x,
    top:Math.min.apply(null, rows.map(function(r){ return r.y - r.capK*r.size*r.vs; })) - S.y,
    bottom:Math.max.apply(null, rows.map(function(r){ return r.y; })) - S.y}};
  BLOCK_CACHE[S.layer] = {key:key, m:m};
  return m;
}
function measureOf(uid){ return withLayer(uid, measureLayer); }
function layerPlace(uid){
  var r = uid === S.layer ? S : layerRecord(uid);
  return {x:r.x, y:r.y};
}
/* рамка слоя в координатах холста */
function memberBox(uid){
  var b = measureOf(uid).box, p = layerPlace(uid);
  return {x0:p.x + b.x0, x1:p.x + b.x1, top:p.y + b.top, bottom:p.y + b.bottom};
}
/* null — в блоке нет видимых букв */
function blockBounds(){
  return boxesUnion(shownMembers().filter(function(r){ return !measureOf(r.uid).empty; })
                                  .map(function(r){ return memberBox(r.uid); }));
}

/* ---------- расстановка ---------- */
var SETTLING = false;
/* записать видимым участникам их места; вызывается перед каждым пересчётом выбранного слоя */
function settleBlock(){
  if(SETTLING || !font || !blockMembers().length) return;
  SETTLING = true;
  try{
    var items = shownMembers().map(function(r){
      var m = measureOf(r.uid);
      return {uid:r.uid, box:m.box, empty:m.empty};
    });
    var places = arrangeBlock(items, S.block);
    items.forEach(function(it){
      var to = it.uid === S.layer ? S : layerRecord(it.uid);
      to.x = places[it.uid].x; to.y = places[it.uid].y;
    });
  } finally { SETTLING = false; }
}
