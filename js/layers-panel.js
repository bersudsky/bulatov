/* Layers list in the panel: blocks with their members; select, show or hide, duplicate, delete, drag. Layers are added with the Text tool. */
"use strict";

/* ---------- список слоёв ---------- */
var layerHost = document.getElementById('layerRows');
var layerHTML = null;

function rowButtons(shown, what, noDelete){
  return '<button type="button" class="lyrbtn" data-act="eye" title="Show or hide '+what+'" aria-label="Show or hide '+what+'">'+icon(shown ? 'eye' : 'eye-off')+'</button>'+
    '<button type="button" class="lyrbtn" data-act="dup" title="Duplicate '+what+'" aria-label="Duplicate '+what+'">'+icon('duplicate')+'</button>'+
    '<button type="button" class="lyrbtn lyrdel" data-act="del" title="Delete '+what+'" aria-label="Delete '+what+'"'+(noDelete ? ' disabled' : '')+'>'+icon('trash')+'</button>';
}
function blockShown(id){
  return blockMembers(id).some(function(r){ return r.uid === S.layer || r.visible; });
}
/* rows inside a block step in by one indent per level */
function depthClass(depth){ return (depth ? ' member' : '') + (depth > 1 ? ' deep' : ''); }
function depthStyle(depth){ return depth > 1 ? ' style="--depth:'+depth+'"' : ''; }
/* the icon of a block row: its alignment while auto layout is on, a plain group otherwise */
function blockRowIcon(id){
  var b = blockById(id);
  if(!b || !b.auto) return 'group';
  return 'block-'+(b.align === 'left' || b.align === 'right' ? b.align : 'center');
}
function blockRowHTML(id, depth){
  var shown = blockShown(id);
  return '<div class="row lyr grp'+depthClass(depth)+(selected().indexOf(id) >= 0 ? ' on' : '')+(shown ? '' : ' off')+'" data-blk="'+escHtml(id)+'"'+depthStyle(depth)+'>'+
    '<span class="lyrtype">'+icon(blockRowIcon(id))+'</span>'+
    '<button type="button" class="lyrname" data-act="pick">'+blockLabel(id)+'</button>'+
    rowButtons(shown, 'block', blockMembers(id).length === S.layers.length)+'</div>';
}
/* верхняя строка — передний слой; над участниками стоит строка их блока, над ней — строка внешнего */
function layerRowsHTML(){
  ensureLayers();
  var last = S.layers.length < 2, open = [], parents = blockParents();
  return S.layers.slice().reverse().map(function(r){
    var out = r.uid === S.layer, shown = out || r.visible, uid = escHtml(r.uid), blk = blkOf(r);
    var chain = chainUp(blk, parents).reverse(), head = '', k = 0;     /* outermost first */
    while(k < chain.length && open[k] === chain[k]) k++;
    for(var i = k; i < chain.length; i++) head += blockRowHTML(chain[i], i);
    open = chain;
    var depth = chain.length;
    return head+'<div class="row lyr'+depthClass(depth)+(selected().indexOf(r.uid) >= 0 ? ' on' : '')+(shown ? '' : ' off')+'" data-uid="'+uid+'"'+depthStyle(depth)+'>'+
      '<span class="lyrtype">'+icon('type')+'</span>'+
      '<button type="button" class="lyrname" data-act="pick">'+escHtml(layerName(r))+'</button>'+
      rowButtons(shown, 'layer', last)+'</div>';
  }).join('') + (last ? '<p class="hint lyrhint">To add text, choose the Text tool (T) and click the canvas.</p>' : '');
}
/* перестраивается, только когда что-то в списке изменилось: вызывается на каждой отрисовке */
function buildLayerRows(){
  var html = layerRowsHTML();
  if(html !== layerHTML){ layerHost.innerHTML = html; layerHTML = html; }
  syncBlockUI();
}
/* новый слой — под выбранным, с зазором в треть высоты своих прописных */
function newLayerY(){
  var f = geo.bb ? frameBounds() : null;
  return (f ? f.y + f.h : S.y) + lineCapExact(S.lines[S.main] || S.lines[0])*1.35;
}
function layersChanged(){ pruneSelection(); resetSelection(); syncUI(); settle(); }
function pushLayerStep(step){ pushUndo(JSON.stringify(step)); }
/* Единый путь рождения слоя: инструмент Text и Enter при наборе. keepBlock — остаться в блоке выбранного
   слоя, даже если выбран не вход в него. Возвращает запись; выделение уже на ней. */
function addLayerBelow(keepBlock, text){
  ensureLayers();
  var prev = S.layer, inside = entered(), r = addLayer(newLayerY());
  if(text !== undefined) layerLines(r)[0].text = text;
  if(!keepBlock && r.blk !== inside) liftLayer(r.uid, inside);
  pushLayerStep({op:'add', uid:r.uid, prev:prev});
  selectLayer(r.uid);
  return r;
}
/* внутри блока новый слой входит в него; без выделения и за краем вида встаёт в середину */
function addLayerAction(){
  finishTyping(); ensureLayers();
  var nothing = !selected().length, r = addLayerBelow(false);
  var seen = view, c = viewCenter();
  if(!S.blk && (nothing || S.x < seen.x || S.x > seen.x+seen.w || S.y < seen.y || S.y > seen.y+seen.h)){ S.x = c.x; S.y = c.y; }
  layersChanged();
}
function duplicateLayerAction(uid){
  finishTyping(); ensureLayers();
  var prev = S.layer, r = duplicateLayer(uid); if(!r) return;
  pushLayerStep({op:'add', uid:r.uid, prev:prev});
  selectLayer(r.uid); layersChanged();
}
function deleteLayerAction(uid){
  finishTyping(); ensureLayers();
  var prev = S.layer, blocks = JSON.parse(JSON.stringify(S.blocks)), gone = deleteLayer(uid); if(!gone) return;
  pruneBlocks();
  pushLayerStep({op:'delete', record:gone.record, index:gone.index, prev:prev, blocks:blocks});
  layersChanged();
}
function toggleLayerAction(uid){
  finishTyping();
  var r = layerRecord(uid); if(!r) return;
  var was = S.layer;
  if(!setLayerVisible(uid, !(uid === S.layer || r.visible))) return;
  if(S.layer !== was) resetSelection();
  pruneSelection(); syncUI(); render();
}
/* строка блока действует на всех участников разом */
function toggleBlockAction(id){
  finishTyping();
  var on = !blockShown(id), was = S.layer;
  blockMembers(id).forEach(function(r){ setLayerVisible(r.uid, on); });
  if(S.layer !== was) resetSelection();
  pruneSelection(); syncUI(); render();
}
/* скрытый блок выделить нечем, но копию с его строки сделать можно */
function duplicateBlockAction(id){
  finishTyping(); selectBlock(id); addCopies(copyItems([id]));
}
function deleteBlockAction(id){
  finishTyping(); selectBlock(id); deleteLayers(itemLayers(id));
}
/* перетащили строку: from и to — {uid} или {blk} */
function dragRows(from, to){
  finishTyping(); ensureLayers();
  var list = orderList(), parents = blockParents(), plan = dragPlan(list, from, to, parents);
  if(plan === list) return;
  var step = blocksStep(), level = dragLevel(list, from, to, parents);
  var joined = plan.filter(function(it){ return it.blk && it.blk !== blkOf(layerRecord(it.uid)); });
  applyOrder(plan);
  if(from.blk && level !== null && blockById(from.blk)) blockById(from.blk).parent = level;
  joined.forEach(function(it){ var b = blockById(it.blk); if(b.auto) alignFields(it.uid, b.align); });
  pruneBlocks();
  pushUndo(step);
  pruneSelection(); syncUI(); render();
}
layerHost.addEventListener('click', function(ev){
  var row = ev.target.closest('.lyr'); if(!row) return;
  var b = ev.target.closest('button'), act = b ? b.dataset.act : 'pick';
  var uid = row.dataset.uid, blk = row.dataset.blk, many = ev.shiftKey || ev.metaKey || ev.ctrlKey;
  if(blk){
    if(act === 'eye') toggleBlockAction(blk);
    else if(act === 'dup') duplicateBlockAction(blk);
    else if(act === 'del') deleteBlockAction(blk);
    else if(many) toggleSelected(blk);
    else selectBlock(blk);
  }
  else if(act === 'eye') toggleLayerAction(uid);
  else if(act === 'dup') duplicateLayerAction(uid);
  else if(act === 'del') deleteLayerAction(uid);
  else if(many) toggleSelected(itemOf(uid));
  else if(focusLayer() !== uid) selectLayer(uid);
});
function rowRef(row){ return row.dataset.blk ? {blk:row.dataset.blk} : {uid:row.dataset.uid}; }
reorderable(layerHost, {row:'.lyr', skip:'.lyrbtn', move:function(from, to){ dragRows(rowRef(from), rowRef(to)); }});

