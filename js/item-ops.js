/* Acting on the selection: move it, copy, paste, duplicate, delete, select all, and their undo. */
"use strict";

/* ---------- перенос выделенного ---------- */
function placeOf(uid){ return uid === S.layer ? S : layerRecord(uid); }
/* what moves for a selected item: itself, unless the block it stands in has auto layout, which places
   it; then that block, and so on outwards */
function movingItem(id){
  for(var p = parentOf(id); p && blockById(p) && blockById(p).auto; p = parentOf(id)) id = p;
  return id;
}
/* что двигают: свободные слои и участников блока без раскладки — по одному; выделенный блок и
   участника блока с раскладкой — вместе с блоком */
function movingParts(){
  var free = [], blocks = [];
  selected().forEach(function(sel){
    var id = movingItem(sel);
    if(blockById(id)){ if(blocks.indexOf(id) < 0) blocks.push(id); }
    else if(layerRecord(id) && free.indexOf(id) < 0) free.push(id);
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
/* слои выделенного от заднего к переднему и записи блоков, взятых целиком (с внутренними). item —
   выделенный предмет, которому слой принадлежит; into — копия встанет внутри того блока, в который вошли */
function copyItems(ids){
  ensureLayers(); settleLayers(); stowLayer();
  var owner = {};
  ids.forEach(function(id){ itemLayers(id).forEach(function(uid){ owner[uid] = id; }); });
  var into = entered();
  var layers = S.layers.filter(function(r){ return owner[r.uid]; }).map(function(r){
    var copy = JSON.parse(JSON.stringify(r));
    copy.frame = r.frame ? {w:r.frame.w, h:r.frame.h} : null;
    return {record:copy, source:r.uid, item:owner[r.uid], into:into};
  });
  var blocks = [];
  blocksAmong(ids).forEach(function(id){ [id].concat(innerBlocks(id)).forEach(function(k){ if(blocks.indexOf(k) < 0) blocks.push(k); }); });
  return {layers:layers, blocks:JSON.parse(JSON.stringify(blocks.map(blockById))), into:into};
}
/* копия участника встаёт под исходником внутри блока, остальные — над самым передним
   исходником, а без него поверх всех. Копия блока — новый блок с теми же настройками.
   Отдаёт uid новых слоёв */
function pasteClip(clip, d){
  ensureLayers(); stowLayer();
  /* the block stepped into at the copy holds the copies while it and their source are there */
  function home(c){ return c.into && blockById(c.into) && layerRecord(c.source) && within(c.source, c.into) ? c.into : ''; }
  var ids = {}, made = [];
  clip.blocks.forEach(function(old){ ids[old.id] = newBlock().id; });
  clip.blocks.forEach(function(old){
    var b = JSON.parse(JSON.stringify(old));
    b.id = ids[old.id]; b.x += d.dx; b.top += d.dy;
    var c = clip.layers.filter(function(w){ return w.item === old.id; })[0];
    b.parent = ids[old.parent] || (c ? home(c) : '');
    S.blocks.push(b);
  });
  var top = Math.max.apply(null, clip.layers.map(function(c){ return layerIndex(c.source); }));
  var at = top < 0 ? S.layers.length : top + 1;
  /* внутрь чужого блока копия не встаёт */
  while(at < S.layers.length && S.layers[at-1] && blkOf(S.layers[at-1]) && topItem(S.layers[at-1].uid) === topItem(S.layers[at].uid)) at++;
  /* скрытый участник остаётся скрытым и в копии; скрытое целиком копируется видимым */
  var shown = {};
  clip.layers.forEach(function(c){ if(c.record.visible !== false) shown[c.item || c.record.uid] = true; });
  /* a copy inside the block stepped into stands right under its source item, all its layers together */
  var under = {};
  clip.layers.forEach(function(c){
    var r = JSON.parse(JSON.stringify(c.record)), item = c.item || c.source;
    r.visible = r.visible !== false || !shown[item];
    r.uid = newUid(); r.x += d.dx; r.y += d.dy;
    r.lines.forEach(function(L){ delete L.uid; });     /* метка поля должна оставаться одной на всех */
    r.blk = ids[r.blk] || '';
    var inside = home(c);
    if(inside){
      if(item === c.source) r.blk = inside;
      if(!(item in under)) under[item] = Math.min.apply(null, itemLayers(item).map(layerIndex));
      S.layers.splice(under[item]++, 0, r);
    }
    else S.layers.splice(Math.min(at++, S.layers.length), 0, r);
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
/* Deleting every layer leaves one, emptied: its text and block are kept in a step as a swap
   {uid, lines, blk}, which writes them and gives back what stood there */
function swapOf(uid){
  var r = uid === S.layer ? S : layerRecord(uid); if(!r) return null;
  return {uid:uid, lines:JSON.parse(JSON.stringify(r.lines)), blk:r.blk || '', name:layerRecord(uid).name || ''};
}
function withSwap(step, was){
  if(was){ var now = swapOf(was.uid); if(now) step.swap = now; }
  return step;
}
function writeSwap(w){
  var r = w && (w.uid === S.layer ? S : layerRecord(w.uid)); if(!r) return;
  r.lines = JSON.parse(JSON.stringify(w.lines)); r.blk = w.blk;
  if(w.name) layerRecord(w.uid).name = w.name; else delete layerRecord(w.uid).name;
  if(w.uid === S.layer){ S.main = 0; PREV = null; }
  pruneBlocks();
}
/* the layer that stays when all are removed, emptied; its old self for the undo step */
function emptyKept(uid){
  var was = swapOf(uid);
  var lines = JSON.parse(JSON.stringify(was.lines));
  lines.length = 1; lines[0].text = '';
  writeSwap({uid:uid, lines:lines, blk:'', name:''});
  return was;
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
  var all = S.layers.every(function(r){ return uids.indexOf(r.uid) >= 0; });
  var keep = all && S.layers[0].uid;
  if(all && S.layers.length < 2 && !blkOf(S.layers[0]) &&
     !layerLines(S.layers[0]).some(function(L){ return String(L.text).trim(); })) return false;   /* already clean */
  step.entries = takeLayers(uids);
  if(keep && !layerRecord(keep)) keep = null;
  if(keep) step.swap = emptyKept(keep);
  if(!step.entries.length && !keep) return false;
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
                            .filter(function(uid){ return !inside || within(uid, inside); });
  setSelection(inside ? uids : uids.map(itemOf), inside);
}
function groupSelection(){
  finishTyping();
  var bent = selected().some(function(id){
    var r = !blockById(id) && layerRecord(id);
    return r && !isUnbent(id === S.layer ? S : r);
  });
  var id = groupItems(selected()); if(!id) return false;
  selectBlock(id); settle();
  if(bent) showMessage('Members are flat inside a block. Ungroup restores their shape.', 'info', 6000);
  return true;
}
/* Shift+A: gather the selection into a block with auto layout (one undo step); a selected block
   has auto layout switched on, or off when it already has it */
function autoLayoutSelection(){
  finishTyping();
  var id = focusBlock(), n = UNDO.length, first = blocksStep();
  if(id){ setAuto(id, !blockById(id).auto); return true; }
  if(!canGroup(selected())) return false;
  id = groupItems(selected()); if(!id) return false;
  setAuto(id, true);
  UNDO.length = n; pushUndo(first);               /* grouping and auto layout undo together */
  selectBlock(id); settle();
  return true;
}
/* блок под рукой: выделенный или тот, внутри которого стоят */
function currentBlock(){
  return focusBlock() || entered() || null;
}
function ungroupSelection(){
  var id = currentBlock(); if(!id) return false;
  finishTyping();
  var level = blockParent(id);
  setSelection(ungroup(id), level); settle();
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
