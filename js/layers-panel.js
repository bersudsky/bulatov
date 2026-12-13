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
    '<button type="button" class="lyrname" data-act="pick">'+escHtml(blockLabel(id))+'</button>'+
    rowButtons(shown, 'block', false)+'</div>';
}
/* верхняя строка — передний слой; над участниками стоит строка их блока, над ней — строка внешнего */
/* the one layer of a clean canvas: no text, no block; the list shows nothing for it */
function cleanCanvas(){
  ensureLayers();
  return S.layers.length < 2 && !blkOf(S.layers[0]) &&
    !layerLines(S.layers[0]).some(function(L){ return String(L.text).trim(); });
}
function layerRowsHTML(){
  ensureLayers();
  if(cleanCanvas()) return '<p class="hint lyrhint">To add text, choose the Text tool (T) and click the canvas.</p>';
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
      rowButtons(shown, 'layer', last && !blkOf(r) && !layerLines(r).some(function(L){ return String(L.text).trim(); }))+'</div>';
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
  /* on a clean canvas the empty layer takes the text: no empty row is left behind */
  if(cleanCanvas()){
    var sole = S.layers[0], was = swapOf(sole.uid);
    layerLines(sole)[0].text = text !== undefined ? text : 'TEXT';
    pushUndo(JSON.stringify(selectionStep({op:'added', uids:[], swap:was})));
    selectLayer(sole.uid);
    return sole;
  }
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
  if(S.layers.length < 2){ deleteLayers([uid]); layersChanged(); return; }     /* the last one is emptied */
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
/* double click on a name: type another; empty gives the automatic one back. One undo step */
function renameRow(row){
  var btn = row.querySelector('.lyrname'); if(!btn || row.querySelector('.lyrrename')) return;
  var ref = rowRef(row), r = ref.uid ? layerRecord(ref.uid) : blockById(ref.blk); if(!r) return;
  var input = document.createElement('input');
  input.type = 'text'; input.className = 'lyrrename'; input.value = r.name || (ref.uid ? layerName(r) : blockLabel(ref.blk));
  input.setAttribute('aria-label', 'Name'); input.maxLength = 60; input.spellcheck = false;
  btn.hidden = true; btn.after(input); input.focus(); input.select();
  var closed = false;
  function close(save){
    if(closed) return; closed = true;
    var v = save ? input.value.trim() : null;
    input.remove(); btn.hidden = false;
    if(v === null || v === (r.name || '')) { layerHTML = null; buildLayerRows(); return; }
    if(v === (ref.uid ? layerName(Object.assign({}, r, {name:''})) : blockLabel(ref.blk))) v = '';
    pushUndo(JSON.stringify({op:'name', uid:ref.uid, blk:ref.blk, name:r.name || ''}));
    if(v) r.name = v; else delete r.name;
    layerHTML = null; syncUI(); render();
  }
  input.addEventListener('keydown', function(e){
    e.stopPropagation();
    if(e.key === 'Enter'){ e.preventDefault(); close(true); }
    else if(e.key === 'Escape'){ e.preventDefault(); close(false); }
  });
  input.addEventListener('blur', function(){ close(true); });
}
layerHost.addEventListener('dblclick', function(ev){
  var row = ev.target.closest('.lyr');
  if(row && ev.target.closest('.lyrname')) renameRow(row);
});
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

