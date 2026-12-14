/* Blocks: groups of layers. Records, members, measuring, settling, group and ungroup, auto layout. */
"use strict";

/* ---------- блоки ---------- */
/* запись {id, parent, auto, gap, align, x, top}; участник называет свой блок в blk, блок внутри
   блока — свой в parent ('' — сверху). Участники блока (на любой глубине) в списке слоёв всегда
   стоят подряд. auto — блок сам расставляет то, что стоит прямо в нём (слои и блоки, каждый одной
   рамкой): с одним просветом и выключкой, x — линия выключки, top — верх; без него каждый стоит
   где поставили */
function blockById(id){ return (id && (S.blocks || []).filter(function(b){ return b.id === id; })[0]) || null; }
function blockLabel(id){
  var b = blockById(id);
  return b && b.name ? b.name : 'Block ' + ((S.blocks || []).indexOf(b) + 1);
}
function blockFields(b){
  if(b.parent === undefined) b.parent = '';
  return bendFields(b);
}
/* keeps: members' own bends show under this block (storage.js sets aside the hidden ones of older saves) */
function newBlock(){ return blockFields({id:'b'+newUid(), parent:'', auto:false, gap:20, align:'center', x:0, top:0, keeps:1}); }
/* запись выбранного слоя устаревшая: его участие читается из S */
function blkOf(r){ return (r.uid === S.layer ? S.blk : r.blk) || ''; }

/* ---------- nesting ---------- */
function blockParents(){ return parentMap(S.blocks); }
function blockParent(id){ var b = blockById(id); return (b && b.parent) || ''; }
/* the block an item (layer or block) stands right in; '' at the top */
function parentOf(id){
  if(blockById(id)) return blockParent(id);
  var r = layerRecord(id); return r ? blkOf(r) : '';
}
/* the item and every block around it, from the inside out */
function itemChain(id){
  var parents = blockParents();
  if(blockById(id)) return chainUp(id, parents);
  var r = layerRecord(id);
  return [id].concat(r ? chainUp(blkOf(r), parents) : []);
}
/* is item id inside block blk, at any depth (never inside itself) */
function within(id, blk){ return !!blk && itemChain(id).indexOf(blk) > 0; }
/* the item at level (a block, '' the top) that holds id */
function itemAt(id, level){ return levelItem(itemChain(id), level); }
function topItem(id){ return itemAt(id, ''); }
/* blocks inside block id at any depth */
function innerBlocks(id){
  var parents = blockParents();
  return (S.blocks || []).filter(function(b){ return b.id !== id && insideOf(b.id, id, parents); })
                         .map(function(b){ return b.id; });
}
/* сверху вниз, как в списке слоёв; скрытые тоже. Слои внутренних блоков тоже */
function blockMembers(id){
  var parents = blockParents();
  return (S.layers || []).slice().reverse().filter(function(r){ return insideOf(blkOf(r), id, parents); });
}
/* layers that stand right in block id */
function directLayers(id){ return blockMembers(id).filter(function(r){ return blkOf(r) === id; }); }
/* what stands right in block id ('' the top), top to bottom: layer uids and block ids */
function childItems(id){
  var parents = blockParents(), out = [];
  (S.layers || []).slice().reverse().forEach(function(r){
    var chain = [r.uid].concat(chainUp(blkOf(r), parents));
    if(id && chain.indexOf(id) < 1) return;
    var it = levelItem(chain, id);
    if(out.indexOf(it) < 0) out.push(it);
  });
  return out;
}
function shownMembers(id){
  return blockMembers(id).filter(function(r){ return r.uid === S.layer || r.visible; });
}
/* выбранный слой стоит в блоке, который сам его расставляет (или его блок стоит в таком) */
function autoPlaced(){
  return itemChain(S.layer).slice(1).some(function(id){ var b = blockById(id); return !!(b && b.auto); });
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
  if(S.blk && !m.empty && !isUnbent(S)) m.box = bentBox(m.box);
  BLOCK_CACHE[S.layer] = {key:key, m:m};
  return m;
}
/* a member with a bend of its own takes the room it is seen to take */
function bentBox(b){
  var r = {x:b.x0, y:b.top, w:Math.max(b.x1 - b.x0, 1), h:Math.max(b.bottom - b.top, 1)};
  var h = refitHandles(S.h, PREV, r), M = envelopeMatrix(h, S.mode);
  var seen = pointsRect(edgePoints(function(u, v){
    var q = mapShape(h, M, S.skew, r, u, v); return [r.x + q[0]*r.w, r.y + q[1]*r.h];
  }));
  return {x0:seen.x, x1:seen.x + seen.w, top:seen.y, bottom:seen.y + seen.h};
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

/* the frame of an item on the canvas: a layer's letters, or the shown letters of a block; null: none */
function itemBox(id){
  if(blockById(id)) return blockBounds(id);
  return measureOf(id).empty ? null : memberBox(id);
}

/* ---------- место блока ---------- */
/* где стоит блок: линия и верх, места всех его слоёв и линии с верхами внутренних блоков */
function blockAt(id){
  var b = blockById(id);
  return {id:id, x:b.x, top:b.top, align:b.align,
    places: blockMembers(id).map(function(r){ var p = layerPlace(r.uid); return {uid:r.uid, x:p.x, y:p.y}; }),
    inner: innerBlocks(id).map(function(k){ var c = blockById(k); return {id:k, x:c.x, top:c.top}; })};
}
function setPlace(uid, x, y){
  var to = uid === S.layer ? S : layerRecord(uid);
  if(to){ to.x = x; to.y = y; }
}
function moveBlock(from, dx, dy){
  var b = blockById(from.id); if(!b) return;
  b.x = from.x + dx; b.top = from.top + dy;
  (from.places || []).forEach(function(w){ setPlace(w.uid, w.x + dx, w.y + dy); });
  (from.inner || []).forEach(function(w){ var c = blockById(w.id); if(c){ c.x = w.x + dx; c.top = w.top + dy; } });
}
/* move an item and everything in it */
function shiftItem(id, dx, dy){
  if(Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return;
  if(blockById(id)) moveBlock(blockAt(id), dx, dy);
  else { var p = layerPlace(id); setPlace(id, p.x + dx, p.y + dy); }
}
/* вернуть блок на прежнее место; выключка с тех пор могла смениться — тогда пересчитать линию */
function restoreAnchor(was){
  var b = blockById(was.id); if(!b) return;
  var bounds = blockBounds(was.id);
  b.top = was.top;
  b.x = was.x + (bounds ? alignEdge(bounds, b.align) - alignEdge(bounds, was.align) : 0);
  (was.places || []).forEach(function(w){ setPlace(w.uid, w.x, w.y); });
  (was.inner || []).forEach(function(w){ var c = blockById(w.id); if(c){ c.x = w.x; c.top = w.top; } });
}

/* ---------- расстановка ---------- */
var SETTLING = false;
/* what an auto block arranges, top to bottom: each shown layer by its own box (relative to its place),
   each inner block with shown letters by its frame on the canvas (so its place is a shift) */
function layoutItems(id){
  return childItems(id).map(function(k){
    if(blockById(k)){
      var box = blockBounds(k);
      return box ? {uid:k, box:box, empty:false, block:true} : null;
    }
    var r = layerRecord(k);
    if(!r || !(k === S.layer || r.visible)) return null;
    var m = measureOf(k);
    return {uid:k, box:m.box, empty:m.empty};
  }).filter(Boolean);
}
/* записать места в блоках с авто-раскладкой: сначала внутренние, потом внешние, которые двигают
   внутренние целиком; перед каждым пересчётом выбранного слоя */
function settleBlocks(){
  if(SETTLING || !font) return;
  SETTLING = true;
  try{
    deepestFirst(S.blocks || []).forEach(function(b){
      if(!b.auto) return;
      var items = layoutItems(b.id), places = arrangeBlock(items, b);
      items.forEach(function(it){
        var p = places[it.uid];
        if(it.block) shiftItem(it.uid, p.x, p.y); else setPlace(it.uid, p.x, p.y);
      });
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
/* блок без участников пропадает; ссылки на пропавший и петли — наверх */
function pruneBlocks(){
  var keep = (S.blocks || []).filter(function(b){ return blockMembers(b.id).length; });
  S.blocks = fixParents(keep);
}
function alignFields(uid, align){ layerLines(layerRecord(uid)).forEach(function(L){ L.align = align; }); }

/* шаг отмены состава: блоки, участие, места, выключка полей и порядок */
function shapeOf(r){
  return JSON.parse(JSON.stringify({h:r.h, skew:r.skew, mode:r.mode, frame:r.frame === undefined ? null : r.frame}));
}
/* working: r is the checked-out layer (its record or S), whose live shape is in S */
function putShape(r, w, working){
  r.h = w.h; r.skew = w.skew; r.mode = w.mode; r.frame = w.frame;
  if(working){ S.h = w.h; S.skew = w.skew; S.mode = w.mode; PREV = w.frame ? {w:w.frame.w, h:w.frame.h} : null; }
}
/* withShapes: the step also holds the bends of layers and blocks (Ungroup bakes a bend into them) */
function blocksStep(withShapes){
  ensureLayers(); stowLayer();
  var shapes = null;
  if(withShapes){
    shapes = {layers:{}, blocks:{}};
    S.layers.forEach(function(r){ shapes.layers[r.uid] = shapeOf(r); });
    S.blocks.forEach(function(b){ shapes.blocks[b.id] = shapeOf(b); });
  }
  return JSON.stringify({op:'blocks', shapes:shapes, blocks:S.blocks, sel:selected(), inside:entered(),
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
  S.blocks = fixParents(u.blocks.map(function(old){
    var cur = now.filter(function(b){ return b.id === old.id; })[0];
    var b = blockFields(JSON.parse(JSON.stringify(old)));
    if(cur) ['gap','align','h','skew','mode','frame'].forEach(function(k){ b[k] = cur[k]; });
    return b;
  }));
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
  if(u.shapes){
    S.layers.forEach(function(r){ var w = u.shapes.layers[r.uid]; if(w) putShape(r, JSON.parse(JSON.stringify(w)), r.uid === S.layer); });
    S.blocks.forEach(function(b){ var w = u.shapes.blocks[b.id]; if(w) putShape(b, JSON.parse(JSON.stringify(w)), false); });
  }
  SEL = u.sel; INSIDE = u.inside;
}

/* the top of an item on the canvas: an empty layer by the room of its capitals, a block without
   shown letters below everything */
function itemTop(id){
  if(!blockById(id)) return memberBox(id).top;
  var b = blockBounds(id); return b ? b.top : Infinity;
}
/* index in S.layers of the front layer of an item */
function frontIndex(id){
  return Math.max.apply(null, itemLayers(id).map(layerIndex));
}
/* a layer, or a block with a layer, that is shown */
function itemShown(id){
  return itemLayers(id).some(function(uid){ return uid === S.layer || layerRecord(uid).visible; });
}
/* войти в блок: с авто-раскладкой — на место по высоте, чтобы картинка не перетасовывалась */
function joinBlock(uid, id){
  var r = layerRecord(uid), b = blockById(id); if(!r || !b || blkOf(r) === id) return;
  var kids = childItems(id).filter(function(k){ return k !== uid && itemShown(k); });
  var box = b.auto ? memberBox(uid) : null;
  var n = box ? joinPlace(kids.map(itemTop), box.top) : 0;
  S.layers.splice(layerIndex(uid), 1);
  var all = blockMembers(id);
  var at = !all.length ? S.layers.length
         : (n < kids.length ? frontIndex(kids[n]) + 1 : layerIndex(all[all.length-1].uid));
  if(!box) at = all.length ? layerIndex(all[0].uid) + 1 : S.layers.length;     /* без раскладки — сверху */
  S.layers.splice(at, 0, r);
  setMember(uid, id);
  if(b.auto) alignFields(uid, b.align);
}
/* a layer leaves blocks until it stands right in level ('' the top), in front of the item of that
   level that held it. Nothing when it stands there already or level is not around it */
function liftLayer(uid, level){
  var r = layerRecord(uid); if(!r || blkOf(r) === level || (level && !within(uid, level))) return;
  var front = frontIndex(itemAt(uid, level)), at = layerIndex(uid);
  S.layers.splice(at, 1);
  S.layers.splice(front, 0, r);           /* the front layer of the item moved down by one */
  setMember(uid, level);
  var host = blockById(level);
  if(host && host.auto) alignFields(uid, host.align);
}
function blocksAmong(ids){ return ids.filter(function(id){ return blockById(id); }); }
/* два предмета и больше, стоящих в одном блоке (или наверху). Один блок со слоями — слои входят
   в него; иначе получается новый блок там, где они стоят */
function canGroup(ids){
  if(ids.length < 2) return false;
  var level = parentOf(ids[0]);
  return ids.every(function(id){ return (blockById(id) || layerRecord(id)) && parentOf(id) === level; });
}
/* новый блок никого не двигает: авто-раскладка выключена */
function groupItems(ids){
  ensureLayers(); stowLayer();
  if(!canGroup(ids)) return null;
  var step = blocksStep(), blocks = blocksAmong(ids), target;
  if(blocks.length === 1){
    target = blocks[0];
    ids.filter(function(id){ return id !== target; })
       .sort(function(a,b){ return layerIndex(b) - layerIndex(a); })
       .forEach(function(uid){ joinBlock(uid, target); });
  } else {
    var b = newBlock();
    target = b.id; b.parent = parentOf(ids[0]);
    S.blocks.push(b);
    ids.forEach(function(id){
      if(blockById(id) && id !== target) blockById(id).parent = target;
      else setMember(id, target);
    });
    applyOrder(gathered(orderList(), target, blockParents()));
  }
  pushUndo(step);
  return target;
}
/* frees one level: what stood right in the block now stands where the block stood. Gives those items */
function ungroup(id){
  var b = blockById(id); if(!b) return [];
  var bake = !bendAside(id) && !isUnbent(b);
  var step = blocksStep(bake), level = b.parent || '', kids = childItems(id), host = blockById(level);
  if(bake) bakeBend(b, kids);
  kids.forEach(function(k){
    if(blockById(k)) blockById(k).parent = level;
    else {
      setMember(k, level);
      if(host && host.auto) alignFields(k, host.align);
    }
  });
  pruneBlocks();
  pushUndo(step);
  return kids;
}
/* включая, ставят то, что прямо в блоке, по высоте на холсте; верх и линия блока остаются где были */
function setAuto(id, on){
  var b = blockById(id); if(!b || b.auto === !!on) return;
  var step = blocksStep();
  if(on){
    var kids = childItems(id), tops = {};
    kids.forEach(function(k){ tops[k] = itemTop(k); });
    var sorted = kids.map(function(k, i){ return {k:k, i:i}; })
                     .sort(function(a, z){ return (tops[a.k] - tops[z.k]) || (a.i - z.i); })
                     .map(function(w){ return w.k; });
    /* the same places in the list, filled from the back with the bottom item's layers */
    var slots = blockMembers(id).map(function(r){ return layerIndex(r.uid); }).sort(function(a, z){ return a - z; });
    var seq = [];
    sorted.slice().reverse().forEach(function(k){
      itemLayers(k).map(layerRecord).sort(function(p, q){ return layerIndex(p.uid) - layerIndex(q.uid); })
                   .forEach(function(r){ seq.push(r); });
    });
    seq.forEach(function(r, i){ S.layers[slots[i]] = r; });
    var bounds = blockBounds(id);
    if(bounds){ b.x = alignEdge(bounds, b.align); b.top = bounds.top; }
    directLayers(id).forEach(function(r){ alignFields(r.uid, b.align); });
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
  directLayers(id).forEach(function(r){ alignFields(r.uid, align); });
  recompute();
}
