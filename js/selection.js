/* What is selected: items (free layers or blocks), the block stepped into, and the focused layer. */
"use strict";

/* ---------- выделение ---------- */
/* предмет — свободный слой или блок целиком. Выделение живёт только в этой вкладке: не
   сохраняется и шагом отмены не бывает. Выбранный слой S.layer — рабочий: он выложен всегда,
   а инструменты слоя действуют, только когда выделен ровно он */
var SEL = [], INSIDE = '';

function blockOf(uid){ var r = layerRecord(uid); return r ? blkOf(r) : ''; }
/* the item at the level stepped into that holds a layer (or a block): itself, an inner block, or
   outside the block stepped into its outermost block */
function itemOf(id){ return itemAt(id, INSIDE); }
function itemLayers(id){
  if(blockById(id)) return blockMembers(id).map(function(r){ return r.uid; });
  return layerRecord(id) ? [id] : [];
}
function selected(){ return SEL.slice(); }
function entered(){ return INSIDE; }
function selectedUids(){
  return SEL.reduce(function(all, id){ return all.concat(itemLayers(id)); }, []);
}
function focusLayer(){ return SEL.length === 1 && layerRecord(SEL[0]) ? SEL[0] : null; }
function layerFocused(){ var f = focusLayer(); return !!f && f === S.layer; }
/* выделен ровно один блок */
function focusBlock(){ return SEL.length === 1 && blockById(SEL[0]) ? SEL[0] : null; }
function layerPicked(uid){
  return itemChain(uid).some(function(id){ return SEL.indexOf(id) >= 0; });
}
function itemExists(id){ return !!(blockById(id) || layerRecord(id)); }
/* скрытое, удалённое и вошедшее в блок из выделения уходит */
function pruneSelection(){
  ensureLayers();
  if(INSIDE && !blockMembers(INSIDE).length) INSIDE = '';
  /* выделенное не из этого блока — значит, из него вышли: на столько уровней, сколько нужно */
  while(INSIDE && SEL.some(function(id){ return itemExists(id) && !within(id, INSIDE); })) INSIDE = blockParent(INSIDE);
  var seen = {};
  SEL = SEL.map(function(id){ return itemExists(id) ? itemOf(id) : id; }).filter(function(id){
    if(seen[id]) return false;
    seen[id] = true;
    return itemLayers(id).some(function(uid){ return uid === S.layer || layerRecord(uid).visible; });
  });
}
/* рабочим становится передний видимый из выделенных, если прежний не среди них */
function checkOutSelection(){
  var uids = selectedUids();
  if(!uids.length || uids.indexOf(S.layer) >= 0) return;
  var sorted = uids.slice().sort(function(a,b){ return layerIndex(b) - layerIndex(a); });
  var front = sorted.filter(function(uid){ return layerRecord(uid).visible; })[0] || sorted[0];
  layerRecord(front).visible = true;
  openLayer(front);
}
function setSelection(ids, inside){
  finishTyping(); ensureLayers();
  var was = JSON.stringify([SEL, INSIDE]);
  INSIDE = inside || '';
  SEL = ids.slice();
  pruneSelection();
  /* Kern is a mode of the selected layer: another selection ends it */
  if(S.kernMode && JSON.stringify([SEL, INSIDE]) !== was){ S.kernMode = false; kernSel = null; }
  checkOutSelection();
  resetSelection(); syncUI(); render();
}
/* ровно этот слой; участник блока — вместе с шагом внутрь блока */
function selectLayer(uid){
  ensureLayers();
  var r = layerRecord(uid); if(!r) return;
  finishTyping();
  openLayer(uid);
  layerRecord(uid).visible = true;
  setSelection([uid], blockOf(uid));
}
function toggleSelected(id){ setSelection(toggled(SEL, id), INSIDE); }
/* a block alone, at the level it stands in */
function selectBlock(id){ if(blockById(id)) setSelection([id], blockParent(id)); }
/* one level in towards the layer uid: the item of the next level that holds it; the layer itself at the
   last one. false: it is already an item at this level */
function stepInto(uid){
  var item = itemOf(uid);
  if(item === uid || !blockById(item)) return false;
  var next = itemAt(uid, item);
  if(next === uid) selectLayer(uid); else setSelection([next], item);
  return true;
}
/* на шаг наружу: слой, блок, внешний блок, ничего. false — выходить неоткуда */
function stepOut(){
  if(INSIDE){ selectBlock(INSIDE); return true; }
  if(!SEL.length) return false;
  setSelection([]);
  return true;
}
