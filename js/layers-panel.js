/* Layers list in the panel: select, show or hide, duplicate, delete, add, drag to reorder. */
"use strict";

/* ---------- список слоёв ---------- */
var layerHost = document.getElementById('layerRows');
var layerHTML = null, dragLayer = null;

/* верхняя строка — передний слой */
function layerRowsHTML(){
  ensureLayers();
  var last = S.layers.length < 2;
  return S.layers.slice().reverse().map(function(r){
    var on = r.uid === S.layer, shown = on || r.visible, uid = escHtml(r.uid);
    return '<div class="lyr'+(on ? ' on' : '')+(shown ? '' : ' off')+'" draggable="true" data-uid="'+uid+'">'+
      '<i class="lyrdot" style="background:'+escHtml(on ? S.ink : r.ink)+'"></i>'+
      '<button type="button" class="lyrname" data-act="pick">'+escHtml(layerName(r))+'</button>'+
      '<button type="button" class="lyrbtn lyrblk'+(isMember(r) ? ' on' : '')+'" data-act="block" title="Keep this layer in the block">Block</button>'+
      '<button type="button" class="lyrbtn" data-act="eye" title="Show or hide layer">'+(shown ? 'Hide' : 'Show')+'</button>'+
      '<button type="button" class="lyrbtn" data-act="dup" title="Duplicate layer">Copy</button>'+
      '<button type="button" class="lyrbtn lyrdel" data-act="del" title="Delete layer"'+(last ? ' disabled' : '')+'>×</button>'+
    '</div>';
  }).join('');
}
/* перестраивается, только когда что-то в списке изменилось: вызывается на каждой отрисовке */
function buildLayerRows(){
  var html = layerRowsHTML();
  if(html !== layerHTML){ layerHost.innerHTML = html; layerHTML = html; }
  if(typeof syncBlockUI === 'function') syncBlockUI();
}
/* новый слой — под выбранным, с зазором в треть высоты своих прописных */
function newLayerY(){
  var f = geo.bb ? frameBounds() : null;
  return (f ? f.y + f.h : S.y) + lineCapExact(S.lines[S.main] || S.lines[0])*1.35;
}
function layersChanged(){ resetSelection(); syncUI(); refit(); }
function pushLayerStep(step){ pushUndo(JSON.stringify(step)); }
function addLayerAction(){
  finishTyping(); ensureLayers();
  var prev = S.layer, r = addLayer(newLayerY());
  pushLayerStep({op:'add', uid:r.uid, prev:prev});
  layersChanged();
}
function duplicateLayerAction(uid){
  finishTyping(); ensureLayers();
  var prev = S.layer, r = duplicateLayer(uid); if(!r) return;
  pushLayerStep({op:'add', uid:r.uid, prev:prev});
  layersChanged();
}
function deleteLayerAction(uid){
  finishTyping(); ensureLayers();
  var prev = S.layer, gone = deleteLayer(uid); if(!gone) return;
  pushLayerStep({op:'delete', record:gone.record, index:gone.index, prev:prev});
  layersChanged();
}
function toggleLayerAction(uid){
  finishTyping();
  var r = layerRecord(uid); if(!r) return;
  var was = S.layer;
  if(!setLayerVisible(uid, !(uid === S.layer || r.visible))) return;
  if(S.layer !== was) resetSelection();
  syncUI(); render();
}
function orderLayerAction(from, to){
  finishTyping(); ensureLayers();
  pushLayerStep({op:'order', order:S.layers.map(function(r){ return r.uid; })});
  orderLayer(from, to);
  syncUI(); render();
}
layerHost.addEventListener('click', function(ev){
  var row = ev.target.closest('.lyr'); if(!row) return;
  var b = ev.target.closest('button'), act = b ? b.dataset.act : 'pick', uid = row.dataset.uid;
  if(act === 'block') toggleBlockAction(uid);
  else if(act === 'eye') toggleLayerAction(uid);
  else if(act === 'dup') duplicateLayerAction(uid);
  else if(act === 'del') deleteLayerAction(uid);
  else if(uid !== S.layer) selectLayer(uid);
});
layerHost.addEventListener('dragstart', function(ev){
  var row = ev.target.closest('.lyr'); if(!row) return;
  dragLayer = row.dataset.uid;
  row.classList.add('drag');
  ev.dataTransfer.effectAllowed = 'move';
  try{ ev.dataTransfer.setData('text/plain', dragLayer); }catch(e){}
});
layerHost.addEventListener('dragover', function(ev){
  if(dragLayer === null) return;
  ev.preventDefault();
  var row = ev.target.closest('.lyr');
  [].forEach.call(layerHost.children, function(c){ c.classList.toggle('over', c === row); });
});
layerHost.addEventListener('drop', function(ev){
  if(dragLayer === null) return;
  ev.preventDefault(); ev.stopPropagation();
  var row = ev.target.closest('.lyr'), from = layerIndex(dragLayer);
  dragLayer = null;
  if(row && from >= 0 && layerIndex(row.dataset.uid) !== from) orderLayerAction(from, layerIndex(row.dataset.uid));
});
layerHost.addEventListener('dragend', function(){
  dragLayer = null;
  [].forEach.call(layerHost.children, function(c){ c.classList.remove('drag','over'); });
});
document.getElementById('layerAdd').addEventListener('click', function(){ addLayerAction(); });
