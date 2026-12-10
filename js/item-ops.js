/* Acting on the selection: move it, copy, paste, duplicate, delete, select all, and their undo. */
"use strict";

/* ---------- перенос выделенного ---------- */
function placeOf(uid){ return uid === S.layer ? S : layerRecord(uid); }
/* что двигают: свободные слои и участников блока без раскладки — по одному; выделенный блок и
   участника блока с раскладкой — вместе с блоком */
function movingParts(){
  var free = [], blocks = [];
  selectedUids().forEach(function(uid){
    var b = blockById(blkOf(layerRecord(uid)));
    if(b && (b.auto || selected().indexOf(b.id) >= 0)){ if(blocks.indexOf(b.id) < 0) blocks.push(b.id); }
    else free.push(uid);
  });
  return {free:free, blocks:blocks};
}
function selectionMover(){
  var parts = movingParts(), count = selected().length;
  var free = parts.free.map(function(uid){ var p = placeOf(uid); return {uid:uid, x:p.x, y:p.y}; });
  var blocks = parts.blocks.map(blockAt);
  function first(){
    if(blocks.length){ var b = blockById(blocks[0].id); return b.auto ? {x:b.x, y:b.top} : layerPlace(blocks[0].places[0].uid); }
    return free.length ? layerPlace(free[0].uid) : {x:0, y:0};
  }
  return {name: count > 1 ? 'SELECTION' : (blocks.length ? 'BLOCK' : 'LAYER'),
    to: function(dx, dy){
      free.forEach(function(w){ setPlace(w.uid, w.x+dx, w.y+dy); });
      blocks.forEach(function(from){ moveBlock(from, dx, dy); });
    },
    moved: function(){
      return blocks.some(function(w){
          var b = blockById(w.id);
          return b.x !== w.x || b.top !== w.top;
        }) || free.some(function(w){ var p = placeOf(w.uid); return p.x !== w.x || p.y !== w.y; });
    },
    at: first,
    step: function(){ ensureLayers(); return JSON.stringify({op:'move', places:free, blocks:blocks}); }};
}

/* ---------- копии ---------- */
/* слои выделенного от заднего к переднему и записи блоков, взятых целиком. into — слой
   копируется внутри блока и вернётся в него */
function copyItems(ids){
  ensureLayers(); settleLayers(); stowLayer();
  var uids = ids.reduce(function(all, id){ return all.concat(itemLayers(id)); }, []);
  var layers = S.layers.filter(function(r){ return uids.indexOf(r.uid) >= 0; }).map(function(r){
    var into = entered() && ids.indexOf(r.uid) >= 0 ? entered() : '';
    var copy = JSON.parse(JSON.stringify(r));
    copy.frame = r.frame ? {w:r.frame.w, h:r.frame.h} : null;
    return {record:copy, source:r.uid, into:into};
  });
  return {layers:layers, blocks:JSON.parse(JSON.stringify(blocksAmong(ids).map(blockById)))};
}
/* копия участника встаёт под исходником внутри блока, остальные — над самым передним
   исходником, а без него поверх всех. Копия блока — новый блок с теми же настройками.
   Отдаёт uid новых слоёв */
function pasteClip(clip, d){
  ensureLayers(); stowLayer();
  var ids = {};
  clip.blocks.forEach(function(old){
    var b = JSON.parse(JSON.stringify(old));
    b.id = newBlock().id; b.x += d.dx; b.top += d.dy;
    ids[old.id] = b.id; S.blocks.push(b);
  });
  var top = Math.max.apply(null, clip.layers.map(function(c){ return layerIndex(c.source); }));
  var at = top < 0 ? S.layers.length : top + 1, made = [];
  /* внутрь чужого блока копия не встаёт */
  while(at < S.layers.length && S.layers[at-1] && blkOf(S.layers[at-1]) && blkOf(S.layers[at-1]) === blkOf(S.layers[at])) at++;
  /* скрытый участник остаётся скрытым и в копии; скрытое целиком копируется видимым */
  var shown = {};
  clip.layers.forEach(function(c){ if(c.record.visible !== false) shown[c.record.blk || c.record.uid] = true; });
  clip.layers.forEach(function(c){
    var r = JSON.parse(JSON.stringify(c.record));
    r.visible = r.visible !== false || !shown[r.blk || r.uid];
    r.uid = newUid(); r.x += d.dx; r.y += d.dy;
    r.lines.forEach(function(L){ delete L.uid; });     /* метка поля должна оставаться одной на всех */
    if(c.into && blockById(c.into) && layerRecord(c.source)){ r.blk = c.into; S.layers.splice(layerIndex(c.source), 0, r); }
    else { r.blk = ids[r.blk] || ''; S.layers.splice(Math.min(at++, S.layers.length), 0, r); }
    made.push(r.uid);
  });
  return made;
}
/* копия встаёт на 40 правее и ниже; если её там не видно — в середину вида */
function pasteOffset(box, seen){
  var dx = 40, dy = 40;
  if(box && !(box.x+dx < seen.x+seen.w && box.x+dx+box.w > seen.x && box.y+dy < seen.y+seen.h && box.y+dy+box.h > seen.y)){
    dx = seen.x + seen.w/2 - (box.x + box.w/2);
    dy = seen.y + seen.h/2 - (box.y + box.h/2);
  }
  return {dx:dx, dy:dy};
}
function clipBox(clip){
  return unionRect(clip.layers.map(function(c){
    var s = layerRecord(c.source) && layerShape(c.source);
    return s ? s.frame : {x:c.record.x, y:c.record.y, w:1, h:1};
  }));
}

/* ---------- удаление ---------- */
/* композиция без слоёв не бывает: выделив всё, удаляют всё, кроме самого заднего */
function takeLayers(uids){
  ensureLayers(); stowLayer();
  if(S.layers.every(function(r){ return uids.indexOf(r.uid) >= 0; })) uids = uids.filter(function(u){ return u !== S.layers[0].uid; });
  var entries = [];
  S.layers.forEach(function(r, i){ if(uids.indexOf(r.uid) >= 0) entries.push({record:r, index:i}); });
  if(!entries.length) return entries;
  if(uids.indexOf(S.layer) >= 0){
    var left = S.layers.filter(function(r){ return uids.indexOf(r.uid) < 0; });
    var next = left.filter(function(r){ return r.visible; }).pop() || left[left.length-1];
    next.visible = true;
    checkOut(next);
  }
  S.layers = S.layers.filter(function(r){ return uids.indexOf(r.uid) < 0; });
  pruneBlocks();                          /* блок без участников не остаётся */
  return entries;
}
function putBlocks(blocks){
  (blocks || []).forEach(function(b){ if(!blockById(b.id)) S.blocks.push(b); });
}
function putLayers(entries){
  ensureLayers(); stowLayer();
  entries.forEach(function(e){
    if(!layerRecord(e.record.uid)) S.layers.splice(Math.min(e.index, S.layers.length), 0, e.record);
  });
}

/* ---------- действия ---------- */
var CLIP = null;
function selectionStep(step){
  step.sel = selected(); step.inside = entered();
  return step;
}
function copySelection(){
  if(!selected().length) return false;
  finishTyping();
  CLIP = copyItems(selected());
  return true;
}
function addCopies(clip){
  var before = selectionStep({op:'added'}), box = clipBox(clip);
  var made = pasteClip(clip, pasteOffset(box, view));
  before.uids = made;
  pushUndo(JSON.stringify(before));
  setSelection(made.map(itemOf), entered());          /* повторы одного блока уберёт prune */
  settle();
  return made;
}
/* вставленное само становится образцом: следующая вставка встаёт ещё дальше */
function pasteSelection(){
  if(!CLIP) return false;
  finishTyping();
  addCopies(CLIP);
  CLIP = copyItems(selected());
  return true;
}
function duplicateSelection(){
  if(!selected().length) return false;
  finishTyping();
  addCopies(copyItems(selected()));
  return true;
}
function deleteSelection(){
  return selected().length ? deleteLayers(selectedUids()) : false;
}
function deleteLayers(uids){
  finishTyping();
  var step = selectionStep({op:'removed', blocks:JSON.parse(JSON.stringify(S.blocks))});
  step.entries = takeLayers(uids);
  if(!step.entries.length) return false;
  pushUndo(JSON.stringify(step));
  setSelection([]);
  return true;
}
/* внутри блока — все его участники; на плоской половине только то, что в редакторе */
function selectAll(){
  finishTyping();
  var flat = paneRole() === 'flat';
  var inside = entered() || (flat && blockById(editorTarget()) ? editorTarget() : '');
  if(flat && !inside) return;
  var uids = visibleLayers().map(function(r){ return r.uid; })
                            .filter(function(uid){ return !inside || blockOf(uid) === inside; });
  setSelection(inside ? uids : uids.map(itemOf), inside);
}
function groupSelection(){
  finishTyping();
  var bent = selected().some(function(id){
    var r = !blockById(id) && layerRecord(id);
    return r && !isUnbent(id === S.layer ? S : r);
  });
  var id = groupItems(selected()); if(!id) return false;
  setSelection([id]); settle();
  if(bent) showMessage('Members are flat inside a block. Ungroup restores their shape.', 'info', 6000);
  return true;
}
/* блок под рукой: выделенный или тот, внутри которого стоят */
function currentBlock(){
  return focusBlock() || entered() || null;
}
function ungroupSelection(){
  var id = currentBlock(); if(!id) return false;
  finishTyping();
  setSelection(ungroup(id), ''); settle();
  return true;
}
/* Cmd или Ctrl с буквой; code, а не key: в русской раскладке тоже */
function itemKey(ev){
  if(ev.target.closest && ev.target.closest('dialog')) return false;
  if(ev.code === 'KeyG'){ if(ev.shiftKey) ungroupSelection(); else groupSelection(); return true; }
  if(ev.shiftKey) return false;
  if(ev.code === 'KeyC'){
    /* выделенный на странице текст копирует сам браузер */
    if(typeof getSelection === 'function' && String(getSelection())) return false;
    return copySelection();
  }
  if(ev.code === 'KeyV') return pasteSelection();
  if(ev.code === 'KeyD') return duplicateSelection() || true;
  if(ev.code === 'KeyA'){ selectAll(); return true; }
  return false;
}
