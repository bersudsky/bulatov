/* Blocks: groups of layers. Records, members, measuring, settling, group and ungroup, auto layout. */
"use strict";

/* ---------- блоки ---------- */
/* запись {id, auto, gap, align, x, top}; участник называет свой блок в blk. Участники в списке
   слоёв всегда стоят подряд. auto — блок сам расставляет участников: с одним просветом и
   выключкой, x — линия выключки, top — верх; без него каждый стоит где поставили */
function blockById(id){ return (S.blocks || []).filter(function(b){ return b.id === id; })[0] || null; }
function blockLabel(id){ return 'Block ' + ((S.blocks || []).indexOf(blockById(id)) + 1); }
function newBlock(){ return bendFields({id:'b'+newUid(), auto:false, gap:20, align:'center', x:0, top:0}); }
/* запись выбранного слоя устаревшая: его участие читается из S */
function blkOf(r){ return (r.uid === S.layer ? S.blk : r.blk) || ''; }
function isMember(r){ return !!blkOf(r); }
/* сверху вниз, как в списке слоёв; скрытые тоже */
function blockMembers(id){
  return (S.layers || []).slice().reverse().filter(function(r){ return blkOf(r) === id; });
}
function shownMembers(id){
  return blockMembers(id).filter(function(r){ return r.uid === S.layer || r.visible; });
}
/* выбранный слой стоит в блоке, который сам его расставляет */
function autoPlaced(){ var b = S.blk && blockById(S.blk); return !!(b && b.auto); }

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
function blockBounds(id){
  return boxesUnion(shownMembers(id).filter(function(r){ return !measureOf(r.uid).empty; })
                                    .map(function(r){ return memberBox(r.uid); }));
}

/* ---------- место блока ---------- */
/* где стоит блок: линия и верх, а без авто-раскладки ещё и места участников */
function blockAt(id){
  var b = blockById(id);
  return {id:id, x:b.x, top:b.top, align:b.align,
    places: b.auto ? null : blockMembers(id).map(function(r){ var p = layerPlace(r.uid); return {uid:r.uid, x:p.x, y:p.y}; })};
}
function setPlace(uid, x, y){
  var to = uid === S.layer ? S : layerRecord(uid);
  if(to){ to.x = x; to.y = y; }
}
function moveBlock(from, dx, dy){
  var b = blockById(from.id); if(!b) return;
  b.x = from.x + dx; b.top = from.top + dy;
  (from.places || []).forEach(function(w){ setPlace(w.uid, w.x + dx, w.y + dy); });
}
/* вернуть блок на прежнее место; выключка с тех пор могла смениться — тогда пересчитать линию */
function restoreAnchor(was){
  var b = blockById(was.id); if(!b) return;
  var bounds = blockBounds(was.id);
  b.top = was.top;
  b.x = was.x + (bounds ? alignEdge(bounds, b.align) - alignEdge(bounds, was.align) : 0);
  (was.places || []).forEach(function(w){ setPlace(w.uid, w.x, w.y); });
}

/* ---------- расстановка ---------- */
var SETTLING = false;
/* записать участникам блоков с авто-раскладкой их места; перед каждым пересчётом выбранного слоя */
function settleBlocks(){
  if(SETTLING || !font) return;
  SETTLING = true;
  try{
    (S.blocks || []).forEach(function(b){
      if(!b.auto) return;
      var items = shownMembers(b.id).map(function(r){
        var m = measureOf(r.uid);
        return {uid:r.uid, box:m.box, empty:m.empty};
      });
      var places = arrangeBlock(items, b);
      items.forEach(function(it){ setPlace(it.uid, places[it.uid].x, places[it.uid].y); });
    });
  } finally { SETTLING = false; }
}

/* ---------- состав ---------- */
function setMember(uid, id){
  if(uid === S.layer) S.blk = id;
  layerRecord(uid).blk = id;
}
/* порядок и участие по списку [{uid, blk}] от заднего к переднему */
function applyOrder(list){
  var by = {};
  S.layers.forEach(function(r){ by[r.uid] = r; });
  list.forEach(function(it){ setMember(it.uid, it.blk); });
  S.layers = list.map(function(it){ return by[it.uid]; });
}
function orderList(){ return S.layers.map(function(r){ return {uid:r.uid, blk:blkOf(r)}; }); }
/* блок без участников пропадает */
function pruneBlocks(){
  S.blocks = (S.blocks || []).filter(function(b){ return blockMembers(b.id).length; });
}
function alignFields(uid, align){ layerLines(layerRecord(uid)).forEach(function(L){ L.align = align; }); }

/* шаг отмены состава: блоки, участие, места, выключка полей и порядок */
function blocksStep(){
  ensureLayers(); stowLayer();
  return JSON.stringify({op:'blocks', blocks:S.blocks, sel:selected(), inside:entered(),
    layers:S.layers.map(function(r){
      return {uid:r.uid, blk:blkOf(r), x:r.x, y:r.y,
              aligns:layerLines(r).map(function(L){ return L.align === undefined ? null : L.align; })};
    })});
}
function restoreBlocks(u){
  ensureLayers(); stowLayer();
  var now = S.blocks || [];
  var was = {};
  u.layers.forEach(function(w){ was[w.uid] = w; });
  var changed = {};
  S.layers.forEach(function(r){ var w = was[r.uid]; if(w) changed[r.uid] = blkOf(r) !== w.blk; });
  /* просвет и выключка шагами не бывают, а у изгиба свои шаги: у доживших блоков всё это нынешнее */
  S.blocks = u.blocks.map(function(old){
    var cur = now.filter(function(b){ return b.id === old.id; })[0];
    var b = JSON.parse(JSON.stringify(old));
    if(cur) ['gap','align','h','skew','mode','frame'].forEach(function(k){ b[k] = cur[k]; });
    return b;
  });
  S.layers.forEach(function(r){
    var w = was[r.uid]; if(!w) return;
    setMember(r.uid, w.blk);
    setPlace(r.uid, w.x, w.y);
    if(changed[r.uid]) layerLines(r).forEach(function(L, i){ if(i < w.aligns.length) L.align = w.aligns[i]; });
  });
  var order = u.layers.map(function(w){ return w.uid; });
  function at(r){ var i = order.indexOf(r.uid); return i < 0 ? order.length : i; }
  S.layers.sort(function(a,b){ return at(a) - at(b); });
  u.blocks.forEach(function(old){
    var cur = blockById(old.id);
    if(cur && cur.auto && cur.align !== old.align) restoreAnchor({id:old.id, x:old.x, top:old.top, align:old.align});
  });
  SEL = u.sel; INSIDE = u.inside;
}

/* войти в блок: с авто-раскладкой — на место по высоте, чтобы картинка не перетасовывалась */
function joinBlock(uid, id){
  var r = layerRecord(uid), b = blockById(id); if(!r || !b || blkOf(r) === id) return;
  var members = shownMembers(id), box = b.auto ? memberBox(uid) : null;
  var n = box ? joinPlace(members.map(function(m){ return memberBox(m.uid).top; }), box.top) : 0;
  S.layers.splice(layerIndex(uid), 1);
  var all = blockMembers(id);
  var at = !all.length ? S.layers.length
         : (n < members.length ? layerIndex(members[n].uid) + 1 : layerIndex(all[all.length-1].uid));
  if(!box) at = all.length ? layerIndex(all[0].uid) + 1 : S.layers.length;     /* без раскладки — сверху */
  S.layers.splice(at, 0, r);
  setMember(uid, id);
  if(b.auto) alignFields(uid, b.align);
}
function blocksAmong(ids){ return ids.filter(function(id){ return blockById(id); }); }
/* два слоя и больше, либо один блок и слои к нему. Внутри блока группировать нечего */
function canGroup(ids){
  if(entered()) return false;
  var blocks = blocksAmong(ids).length;
  return blocks === 0 ? ids.length >= 2 : (blocks === 1 && ids.length >= 2);
}
/* новый блок никого не двигает: авто-раскладка выключена */
function groupItems(ids){
  ensureLayers(); stowLayer();
  if(!canGroup(ids)) return null;
  var step = blocksStep(), target = blocksAmong(ids)[0];
  var loose = ids.filter(function(id){ return id !== target; });
  if(target) loose.sort(function(a,b){ return layerIndex(b) - layerIndex(a); })
                  .forEach(function(uid){ joinBlock(uid, target); });
  else {
    var b = newBlock(); target = b.id;
    S.blocks.push(b);
    loose.forEach(function(uid){ setMember(uid, target); });
    applyOrder(gathered(orderList(), target));
  }
  pushUndo(step);
  return target;
}
function ungroup(id){
  if(!blockById(id)) return [];
  var step = blocksStep(), uids = blockMembers(id).map(function(r){ return r.uid; });
  uids.forEach(function(uid){ setMember(uid, ''); });
  pruneBlocks();
  pushUndo(step);
  return uids;
}
/* включая, ставят участников по высоте на холсте; верх и линия блока остаются где были */
function setAuto(id, on){
  var b = blockById(id); if(!b || b.auto === !!on) return;
  var step = blocksStep();
  if(on){
    var members = blockMembers(id), tops = {};
    members.forEach(function(r){ tops[r.uid] = memberBox(r.uid).top; });
    var slots = members.map(function(r){ return layerIndex(r.uid); }).sort(function(a,z){ return z - a; });
    members.slice().sort(function(a,z){ return tops[a.uid] - tops[z.uid]; })
           .forEach(function(r, i){ S.layers[slots[i]] = r; });
    var bounds = blockBounds(id);
    if(bounds){ b.x = alignEdge(bounds, b.align); b.top = bounds.top; }
    members.forEach(function(r){ alignFields(r.uid, b.align); });
  }
  b.auto = !!on;
  pushUndo(step);
  recompute();
}
/* линия выключки переходит на тот же край блока: сам блок не сдвигается */
function setBlockAlign(id, align){
  var b = blockById(id); if(!b) return;
  var bounds = blockBounds(id);
  b.align = align;
  if(bounds) b.x = alignEdge(bounds, align);
  blockMembers(id).forEach(function(r){ alignFields(r.uid, align); });
  recompute();
}
