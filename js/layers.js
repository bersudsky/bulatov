/* Layers: records, the selected one checked out into S and PREV. Data only, no drawing. */
"use strict";

/* ---------- слои ---------- */
/* выбранный слой «выложен» в S и PREV, поэтому все инструменты работают с ним как прежде;
   его запись в S.layers при этом устаревшая — stowLayer() догоняет её перед сохранением */
var LAYER_KEYS = ['x','y','ink','lines','main','h','mode','box','capBox','track','softLead','vscaleAll','kern'];

function newUid(){ return Math.random().toString(36).slice(2,10); }
/* запись из набора значений; чего в нём нет, берётся из DEF */
function makeRecord(src, uid){
  var r = {uid:uid || newUid(), visible:true};
  LAYER_KEYS.forEach(function(k){
    r[k] = (src && src[k]!==undefined) ? src[k] : JSON.parse(JSON.stringify(DEF[k]));
  });
  return r;
}
function layerIndex(uid){
  for(var i=0;i<S.layers.length;i++) if(S.layers[i].uid === uid) return i;
  return -1;
}
function layerRecord(uid){ return S.layers[layerIndex(uid)] || null; }
/* пока слоёв нет, всё, что лежит в S, и есть первый слой */
function ensureLayers(){
  if(S.layers && S.layers.length) return;
  var r = makeRecord(S);
  r.frame = PREV;
  S.layers = [r]; S.layer = r.uid;
}
/* frame — рамка, в долях которой записаны точки этого слоя (его PREV) */
function stowLayer(){
  var r = layerRecord(S.layer); if(!r) return;
  LAYER_KEYS.forEach(function(k){ r[k] = S[k]; });
  r.frame = PREV;
}
function checkOut(r){
  LAYER_KEYS.forEach(function(k){ S[k] = r[k]; });
  PREV = r.frame || null;
  S.layer = r.uid;
}
function openLayer(uid){
  ensureLayers();
  if(uid === S.layer) return false;
  var r = layerRecord(uid); if(!r) return false;
  stowLayer(); checkOut(r);
  return true;
}
/* S только что загружен из сохранения: выложить выбранный слой, ничего не складывая обратно */
function adoptLayers(){
  if(!S.layers || !S.layers.length){ S.layers = []; ensureLayers(); return; }
  checkOut(layerRecord(S.layer) || S.layers[0]);
}
/* то, что сохраняется: настройки холста и слои, без выложенной копии */
function packState(){
  ensureLayers(); stowLayer();
  var o = JSON.parse(JSON.stringify(S));
  LAYER_KEYS.forEach(function(k){ delete o[k]; });
  o.layers.forEach(function(r){ delete r.frame; });
  return o;
}
function allLines(){
  if(!S.layers || !S.layers.length) return S.lines;
  return S.layers.reduce(function(all, r){ return all.concat(r.uid === S.layer ? S.lines : r.lines); }, []);
}
/* снимок прежней формы, без слоёв, превращается в один */
function wrapLayer(st){
  var r = makeRecord(st, 'l1');
  st.layers = [r]; st.layer = r.uid;
  LAYER_KEYS.forEach(function(k){ delete st[k]; });
  return st;
}
/* слой снимка, который был выбран при сохранении */
function stateLayer(st){
  if(!st || !st.layers) return st;
  return st.layers.filter(function(r){ return r.uid === st.layer; })[0] || st.layers[0];
}
