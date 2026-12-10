/* What is selected: items (free layers or blocks), the block stepped into, and the focused layer. */
"use strict";

/* ---------- выделение ---------- */
/* предмет — свободный слой или блок целиком. Выделение живёт только в этой вкладке: не
   сохраняется и шагом отмены не бывает. Выбранный слой S.layer — рабочий: он выложен всегда,
   а инструменты слоя действуют, только когда выделен ровно он */
var SEL = [], INSIDE = '';

function blockOf(uid){ var r = layerRecord(uid); return r ? blkOf(r) : ''; }
function itemOf(uid){ var b = blockOf(uid); return b && b !== INSIDE ? b : uid; }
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
function layerPicked(uid){ return SEL.indexOf(uid) >= 0 || SEL.indexOf(itemOf(uid)) >= 0; }
/* скрытое, удалённое и вошедшее в блок из выделения уходит */
function pruneSelection(){
  ensureLayers();
  if(INSIDE && !blockMembers(INSIDE).length) INSIDE = '';
  /* выделенное не из этого блока — значит, из него уже вышли */
  if(INSIDE && SEL.some(function(id){ return !layerRecord(id) || blockOf(id) !== INSIDE; })) INSIDE = '';
  var seen = {};
  SEL = SEL.map(function(id){ return layerRecord(id) ? itemOf(id) : id; }).filter(function(id){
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
/* на шаг наружу: слой, блок, ничего. false — выходить неоткуда */
function stepOut(){
  if(INSIDE){ setSelection([INSIDE], ''); return true; }
  if(!SEL.length) return false;
  setSelection([]);
  return true;
}
