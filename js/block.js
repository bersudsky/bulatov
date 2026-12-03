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
/* всё, от чего зависят размеры слоя; место — нет. src — S или запись невыбранного */
function measureKey(src){
  return JSON.stringify([LAYER_KEYS.map(function(k){ return k==='x' || k==='y' ? 0 : src[k]; }),
                         S.size, S.align, DEFAULT_FONT_ID, DEFAULT_AXES, Object.keys(FONTS)]);
}
/* рамка выложенного слоя относительно его x и y: по высоте от прописных первой непустой
   строки до базовой последней, по ширине — по краям букв. Пустому — место под прописную */
function measureLayer(){
  var key = measureKey(S), hit = BLOCK_CACHE[S.layer];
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
/* ради уже измеренного слой не выкладывают */
function measureOf(uid){
  var hit = BLOCK_CACHE[uid];
  if(hit && hit.key === measureKey(uid === S.layer ? S : layerRecord(uid))) return hit.m;
  return withLayer(uid, measureLayer);
}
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

/* ---------- место блока ---------- */
function moveBlock(from, dx, dy){ S.block.x = from.x + dx; S.block.top = from.top + dy; }
function blockAt(){ return {x:S.block.x, top:S.block.top, align:S.block.align}; }
/* вернуть блок на прежнее место; выключка с тех пор могла смениться — тогда пересчитать линию */
function restoreAnchor(was){
  var b = blockBounds();
  S.block.top = was.top;
  S.block.x = was.x + (b ? alignEdge(b, S.block.align) - alignEdge(b, was.align) : 0);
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

/* ---------- вход, выход, выключка ---------- */
/* шаг отмены: участие и место одного слоя и порядок списка; aligns — только при входе */
function blockStep(uid, joining){
  ensureLayers(); stowLayer();
  var r = layerRecord(uid);
  return JSON.stringify({op:'block', block:blockAt(), order:S.layers.map(function(l){ return l.uid; }),
    layers:[{uid:uid, x:r.x, y:r.y, stack:isMember(r),
             aligns:joining ? r.lines.map(function(L){ return L.align === undefined ? null : L.align; }) : null}]});
}
function setMember(uid, on){
  if(uid === S.layer) S.stack = on;
  layerRecord(uid).stack = on;
}
/* вошедший встаёт в списке туда, где он стоит на холсте, — картинка не перетасовывается.
   Первый задаёт место блока */
function joinBlock(uid){
  var r = layerRecord(uid); if(!r || isMember(r)) return;
  /* спрятанные места не держат: когда видимых участников нет, блок начинается заново */
  var step = blockStep(uid, true), members = shownMembers(), box = memberBox(uid);
  if(!members.length){ S.block.x = alignEdge(box, S.block.align); S.block.top = box.top; }
  else {
    var n = joinPlace(members.map(function(m){ return memberBox(m.uid).top; }), box.top);
    S.layers.splice(layerIndex(uid), 1);
    var at = n < members.length ? layerIndex(members[n].uid) + 1 : layerIndex(members[n-1].uid);
    S.layers.splice(at, 0, r);
  }
  setMember(uid, true);
  layerLines(r).forEach(function(L){ L.align = S.block.align; });
  pushUndo(step);
  recompute();
}
function leaveBlock(uid){
  var r = layerRecord(uid); if(!r || !isMember(r)) return;
  var step = blockStep(uid, false);
  setMember(uid, false);
  pushUndo(step);
  recompute();
}
function restoreBlock(u){
  ensureLayers(); stowLayer();
  u.layers.forEach(function(was){
    var r = layerRecord(was.uid); if(!r) return;
    var to = was.uid === S.layer ? S : r;
    /* блок опустел и мог начаться заново в другом месте: возвращается и его место */
    var anew = was.stack && !blockMembers().length;
    setMember(was.uid, was.stack);
    to.x = was.x; to.y = was.y;
    /* отмена входа, начавшего блок заново, возвращает и прежнее его место: до него ещё
       могут дойти отмены удалений */
    if(anew || (!was.stack && !shownMembers().length)) restoreAnchor(u.block);
    if(was.aligns) layerLines(r).forEach(function(L, i){ if(i < was.aligns.length) L.align = was.aligns[i]; });
  });
  function at(r){ var i = u.order.indexOf(r.uid); return i < 0 ? u.order.length : i; }
  S.layers.sort(function(a,b){ return at(a) - at(b); });
}
/* линия выключки переходит на тот же край блока: сам блок не сдвигается */
function setBlockAlign(align){
  var bounds = blockBounds();
  S.block.align = align;
  if(bounds) S.block.x = alignEdge(bounds, align);
  blockMembers().forEach(function(r){ layerLines(r).forEach(function(L){ L.align = align; }); });
  recompute();
}
