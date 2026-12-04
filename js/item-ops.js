/* Acting on the selection: move it, copy, paste, duplicate, delete, select all, and their undo. */
"use strict";

/* ---------- перенос выделенного ---------- */
function placeOf(uid){ return uid === S.layer ? S : layerRecord(uid); }
function pickedBlock(){ return selectedUids().some(function(uid){ return blockOf(uid); }); }
/* куда сдвинуть выделенное: свободные слои — по одному, участника — вместе с блоком */
function selectionMover(){
  var free = selectedUids().filter(function(uid){ return !blockOf(uid); }).map(function(uid){
    var p = placeOf(uid); return {uid:uid, x:p.x, y:p.y};
  });
  var block = pickedBlock() ? blockAt() : null, count = selected().length;
  function first(){
    if(block) return {x:S.block.x, y:S.block.top};
    return free.length ? {x:placeOf(free[0].uid).x, y:placeOf(free[0].uid).y} : {x:0, y:0};
  }
  return {name: count > 1 ? 'SELECTION' : (block ? 'BLOCK' : 'LAYER'),
    to: function(dx, dy){
      free.forEach(function(w){ var p = placeOf(w.uid); p.x = w.x+dx; p.y = w.y+dy; });
      if(block) moveBlock(block, dx, dy);
    },
    moved: function(){
      return (block && (S.block.x !== block.x || S.block.top !== block.top)) ||
             free.some(function(w){ var p = placeOf(w.uid); return p.x !== w.x || p.y !== w.y; });
    },
    at: first,
    step: function(){ ensureLayers(); return JSON.stringify({op:'move', places:free, block:block}); }};
}

/* ---------- копии ---------- */
/* записи выделенного от заднего к переднему. into — слой копируется внутри блока и вернётся в него */
function copyItems(ids){
  ensureLayers(); settleLayers(); stowLayer();
  var uids = ids.reduce(function(all, id){ return all.concat(itemLayers(id)); }, []);
  return S.layers.filter(function(r){ return uids.indexOf(r.uid) >= 0; }).map(function(r){
    var into = entered() && ids.indexOf(r.uid) >= 0 ? entered() : '';
    var copy = JSON.parse(JSON.stringify(r));
    delete copy.frame;
    copy.frame = r.frame ? {w:r.frame.w, h:r.frame.h} : null;
    return {record:copy, source:r.uid, into:into};
  });
}
/* копия участника встаёт под исходником внутри блока, остальные — над самым передним
   исходником, а без него поверх всех. Отдаёт новые предметы */
function pasteClip(clip, d){
  ensureLayers(); stowLayer();
  var top = Math.max.apply(null, clip.map(function(c){ return layerIndex(c.source); }));
  var at = top < 0 ? S.layers.length : top + 1, made = [];
  clip.forEach(function(c){
    var r = JSON.parse(JSON.stringify(c.record));
    r.uid = newUid(); r.visible = true; r.x += d.dx; r.y += d.dy;
    r.lines.forEach(function(L){ delete L.uid; });     /* метка поля должна оставаться одной на всех */
    if(c.into && layerRecord(c.source)) S.layers.splice(layerIndex(c.source), 0, r);
    else { r.stack = false; S.layers.splice(Math.min(at++, S.layers.length), 0, r); }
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
  return unionRect(clip.map(function(c){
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
  return entries;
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
  setSelection(made.map(itemOf), entered());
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
  if(!selected().length) return false;
  finishTyping();
  var step = selectionStep({op:'removed'});
  step.entries = takeLayers(selectedUids());
  if(!step.entries.length) return false;
  pushUndo(JSON.stringify(step));
  setSelection([]);
  return true;
}
function selectAll(){
  finishTyping();
  setSelection(visibleLayers().map(function(r){ return itemOf(r.uid); }), entered());
}
/* Cmd или Ctrl с буквой; code, а не key: в русской раскладке тоже */
function itemKey(ev){
  if(ev.target.closest && ev.target.closest('dialog')) return false;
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
