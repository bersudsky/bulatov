/* Layers: records, the selected one checked out into S and PREV. Data only, no drawing. */
"use strict";

/* ---------- слои ---------- */
/* выбранный слой «выложен» в S и PREV, поэтому все инструменты работают с ним как прежде;
   его запись в S.layers при этом устаревшая — stowLayer() догоняет её перед сохранением */
var LAYER_KEYS = ['x','y','ink','inkOpacity','lines','main','h','skew','mode','box','capBox','track','softLead','vscaleAll','kern','blk'];
var AWAY = 0;      /* глубина withLayer: пока выложен чужой слой, блок не расставляют */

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
  S.layers.forEach(function(r){ r.blk = r.blk || ''; r.inkOpacity = opacityOf(r.inkOpacity); });
  S.blocks = S.blocks || [];
  S.blocks.forEach(function(b){ if(b.parent === undefined) b.parent = ''; bendFields(b); });
  fixParents(S.blocks); resetBends();
  checkOut(layerRecord(S.layer) || S.layers[0]);
}
/* то, что сохраняется: настройки холста и слои, без выложенной копии */
function packState(){
  ensureLayers();
  settleLayers();
  stowLayer();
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
/* вся композиция без общего для холста: то, что кладут в States и возвращают отменой */
function presetSnapshot(){
  var o=packState();
  delete o.remember;
  delete o.rulers; delete o.rulerGuides; delete o.editor;   /* общие для холста, а не часть композиции */
  return o;
}
/* снимок выделенного: только слои выбранных предметов (у блока — все участники) и блоки, на которые они ссылаются.
   Без выделения — вся композиция. Частичный снимок помечен part: применяя, он заменяет лишь эти слои и блоки */
function scopedSnapshot(ids){
  var st = presetSnapshot();
  if(!ids || !ids.length) return st;
  var uids = scaleLayers(ids);
  if(!uids.length) return st;
  st.layers = st.layers.filter(function(r){ return uids.indexOf(r.uid) >= 0; });
  /* every block around a layer taken: they carry the bend and the place it is seen with */
  var used = {}, parents = parentMap(st.blocks);
  st.layers.forEach(function(r){ chainUp(r.blk || '', parents).forEach(function(id){ used[id] = true; }); });
  st.blocks = (st.blocks || []).filter(function(b){ return used[b.id]; });
  if(!st.layers.some(function(r){ return r.uid === st.layer; })) st.layer = st.layers[0].uid;
  st.part = true;
  return st;
}
/* частичный снимок встаёт на место одноимённых слоёв и блоков; чего на холсте уже нет, добавляется */
function applyPartialState(st){
  ensureLayers(); stowLayer();
  var copy = JSON.parse(JSON.stringify(st));
  S.blocks = S.blocks || [];
  (copy.blocks || []).forEach(function(b){
    var i = S.blocks.map(function(x){ return x.id; }).indexOf(b.id);
    if(i >= 0) S.blocks[i] = b; else S.blocks.push(b);
  });
  copy.layers.forEach(function(r){
    var i = layerIndex(r.uid);
    if(i >= 0) S.layers[i] = r; else S.layers.push(r);
  });
  adoptLayers();
}
/* слой снимка, который был выбран при сохранении */
function stateLayer(st){
  if(!st || !st.layers) return st;
  return st.layers.filter(function(r){ return r.uid === st.layer; })[0] || st.layers[0];
}

/* ---------- состав ---------- */
/* новый слой встаёт перед выбранным: один набор TEXT тем же шрифтом, кеглем и цветом, прямая огибающая */
function addLayer(y){
  ensureLayers(); stowLayer();
  var src = layerRecord(S.layer), first = src.lines[src.main] || src.lines[0];
  var r = makeRecord(JSON.parse(JSON.stringify(src)));
  r.lines = [{text:'TEXT', scale:first.scale, vscale:first.vscale, align:first.align, gap:100,
              space:src.softLead, track:first.track, font:first.font || null, fontName:first.fontName || '',
              axes:first.axes ? JSON.parse(JSON.stringify(first.axes)) : null}];
  r.main = 0; r.h = defaultHandles(); r.skew = noSkew(); r.y = y;
  var b = r.blk && blockById(r.blk);
  if(b && b.auto) r.lines[0].align = b.align;
  /* в блоке новый слой встаёт под выбранным: ниже в списке — раньше в массиве */
  S.layers.splice(layerIndex(src.uid) + (r.blk ? 0 : 1), 0, r);
  openLayer(r.uid);
  return r;
}
function duplicateLayer(uid){
  ensureLayers(); stowLayer();
  var src = layerRecord(uid); if(!src) return null;
  var r = JSON.parse(JSON.stringify(src));
  r.uid = newUid(); r.visible = true; r.x += 40; r.y += 40;
  r.lines.forEach(function(L){ delete L.uid; });    /* метка поля должна оставаться одной на всех */
  S.layers.splice(layerIndex(uid) + (r.blk ? 0 : 1), 0, r);
  openLayer(r.uid);
  return r;
}
/* null — слой последний: без слоёв композиции нет */
function deleteLayer(uid){
  ensureLayers(); stowLayer();
  var i = layerIndex(uid); if(i < 0 || S.layers.length < 2) return null;
  if(uid === S.layer){
    var next = S.layers[i-1] || S.layers[i+1];
    next.visible = true;
    checkOut(next);
  }
  return {record:S.layers.splice(i,1)[0], index:i};
}
/* выбранный слой виден всегда: пряча его, выбираем ближайший видимый, а единственный не прячется */
function setLayerVisible(uid, on){
  ensureLayers();
  var r = layerRecord(uid); if(!r) return false;
  if(!on && uid === S.layer){
    var at = layerIndex(uid);
    var near = S.layers.filter(function(l){ return l.uid !== uid && l.visible; }).sort(function(a,b){
      return Math.abs(layerIndex(a.uid)-at) - Math.abs(layerIndex(b.uid)-at);
    })[0];
    if(!near) return false;
    openLayer(near.uid);
  }
  r.visible = on;
  return true;
}
function layerLines(r){ return r.uid === S.layer ? S.lines : r.lines; }
function layerName(r){
  if(r.name) return r.name;
  var text = layerLines(r).map(function(L){ return String(L.text).split('\n')[0].trim(); })
                          .filter(Boolean)[0];
  return text ? Array.from(text).slice(0,24).join('') : 'Empty layer';
}
/* opacity of a layer's text colour, 1 when it has none (saves made before opacity) */
function layerOpacity(uid){
  var r = uid === S.layer ? S : layerRecord(uid);
  return opacityOf(r ? r.inkOpacity : 1);
}
/* в каком слое стоит поле; null — поля больше нет */
function fieldLayer(L){
  if(S.lines.indexOf(L) >= 0) return S.layer;
  var r = (S.layers||[]).filter(function(l){ return l.uid !== S.layer && l.lines.indexOf(L) >= 0; })[0];
  return r ? r.uid : null;
}

/* ---------- сброс ---------- */
/* состав, тексты, шрифты и места слоёв остаются; формы, цвета и ползунки — как в начале */
function resetLayers(defaults){
  ensureLayers(); stowLayer();
  S.layers.forEach(function(r){
    ['ink','inkOpacity','h','skew','mode','box','capBox','track','softLead','vscaleAll','kern'].forEach(function(k){
      r[k] = JSON.parse(JSON.stringify(defaults[k]));
    });
    r.lines.forEach(function(L){ L.space = r.softLead; L.track = r.track; });
    r.frame = null;
  });
  checkOut(layerRecord(S.layer));
}
