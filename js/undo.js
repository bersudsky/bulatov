/* Undo: the stack, snapshots of every kind of step, and putting a step back. */
"use strict";

/* ---------- отмена ---------- */
var UNDO=[];
/* в снимке — огибающая вместе с рамкой, в долях которой она записана, и кернинг.
   Направляющие отменяются своими шагами. spaced = {li, prop} добавляет один интервал — только для шага,
   который его менял: слайдер и чипы шагов отмены не пишут, и чужой шаг не должен
   откатывать сделанное ими */
function undoSnapshot(spaced){
  ensureLayers();
  return JSON.stringify({layer:S.layer, h:S.h, prev:PREV,
    kern:S.lines.map(function(L){ return L.kern || {}; }),
    spacing: spaced ? {uid:fieldUid(S.lines[spaced.li]), prop:spaced.prop,
                       value:S.lines[spaced.li][spaced.prop]} : null});
}
/* направляющие принадлежат холсту: их отмена не трогает ни слой, ни выделение */
function guideSnapshot(){ return JSON.stringify({op:'guides', role:paneRole(), guides:paneGuides()}); }
/* список возвращается туда, откуда снят */
function restoreGuides(u){
  setGuideList(u.role, u.guides);
  render();
}
/* метка поля: номер после перестановки указывал бы уже на другое */
function fieldUid(L){
  if(!L.uid) L.uid = Math.random().toString(36).slice(2,10);
  return L.uid;
}
function pushUndo(snap){
  UNDO.push(snap || undoSnapshot());
  if(UNDO.length>60) UNDO.shift();
}
function restoreSnapshot(snap){
  var u = JSON.parse(snap), respaced = false;
  /* окно угла относится к тому, что сейчас заменят */
  if(typeof closeGuidePopup === 'function') closeGuidePopup(false);
  if(u.op === 'bend'){ restoreBend(u); return; }
  if(u.op === 'guides'){ restoreGuides(u); return; }
  if(u.op === 'skew'){ restoreSkew(u); return; }
  if(u.op){                                  /* шаг над слоями: состав, место или всё состояние */
    undoLayerStep(u);
    /* после любого такого шага выделение и рабочий слой должны снова сойтись */
    pruneSelection(); checkOutSelection(); resetSelection(); syncUI();
    render();
    return;
  }
  /* точки и кернинг принадлежат слою, в котором сделаны: он снова выбирается */
  if(u.layer && u.layer !== S.layer){
    if(layerRecord(u.layer)) selectLayer(u.layer);
    else { render(); return; }
  }
  S.h = u.h;
  /* без этого recompute() пересчитал бы уже возвращённые точки с рамки «после» на рамку «до» */
  PREV = u.prev;
  if(u.kern.length === S.lines.length) S.lines.forEach(function(L,i){ L.kern = u.kern[i]; });
  var sp = u.spacing;
  var target = sp && S.lines.filter(function(L){ return L.uid === sp.uid; })[0];
  if(target && sp.value !== undefined){
    respaced = target[sp.prop] !== sp.value;
    target[sp.prop] = sp.value;
  }
  if(respaced) buildLineRows();          /* чипы Leading должны показать возвращённое */
  render();
}
/* шаг наклона возвращает только наклон: точки, сдвинутые после, остаются */
function skewSnapshot(){
  ensureLayers();
  var o = bendOwner(), b = o && o.block;
  return JSON.stringify(b ? {op:'skew', blk:b.id, skew:b.skew} : {op:'skew', layer:S.layer, skew:S.skew});
}
function restoreSkew(u){
  if(u.blk){
    var b = blockById(u.blk); if(!b) return;
    b.skew = u.skew;
    showBend(u.blk);
  } else {
    if(u.layer !== S.layer){
      if(!layerRecord(u.layer)) return;
      selectLayer(u.layer);
    }
    S.skew = u.skew;
  }
  syncSkewUI(); settle();
}
function sameShape(a, b){
  return KEYS.every(function(k){ return Math.hypot(a[k][0]-b[k][0], a[k][1]-b[k][1]) < 1e-4; });
}
function undo(){
  if(UNDO.length && !isInteracting()) restoreSnapshot(UNDO.pop());
}

/* ---------- шаги над слоями ---------- */
/* каждый шаг возвращает только то, что менял: набранное после в других слоях остаётся */
function undoLayerStep(u){
  ensureLayers();
  if(u.op === 'add'){
    if(layerRecord(u.uid)){ deleteLayer(u.uid); pruneBlocks(); }
    if(layerRecord(u.prev)) openLayer(u.prev);
  } else if(u.op === 'delete'){
    stowLayer(); putBlocks(u.blocks);
    if(!layerRecord(u.record.uid)) S.layers.splice(Math.min(u.index, S.layers.length), 0, u.record);
    if(layerRecord(u.prev)) openLayer(u.prev);
  } else if(u.op === 'order'){
    function at(r){ var i = u.order.indexOf(r.uid); return i < 0 ? u.order.length : i; }
    S.layers.sort(function(a,b){ return at(a) - at(b); });
  } else if(u.op === 'blocks'){
    restoreBlocks(u);
  } else if(u.op === 'move'){
    (u.places||[]).forEach(function(w){
      var r = w.uid === S.layer ? S : layerRecord(w.uid);
      if(r){ r.x = w.x; r.y = w.y; }
    });
    (u.blocks||[]).forEach(restoreAnchor);
  } else if(u.op === 'added'){
    takeLayers(u.uids);
    SEL = u.sel; INSIDE = u.inside;
  } else if(u.op === 'removed'){
    putBlocks(u.blocks); putLayers(u.entries);
    SEL = u.sel; INSIDE = u.inside;
  } else if(u.op === 'state'){
    Object.keys(u.state).forEach(function(k){ if(k in S && k !== 'editor') S[k] = u.state[k]; });
    adoptLayers();
    PREV = null;
  }
}
