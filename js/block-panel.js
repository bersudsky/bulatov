/* The block in the panels: Group in the layers list, the Block section (auto layout, gap, alignment, ungroup) in the inspector. */
"use strict";

/* ---------- блок в панели ---------- */
var blockGap = document.getElementById('blockGap');
var blockAlign = document.getElementById('blockAlign');
var blockAuto = document.getElementById('blockAuto');
var groupBtn = document.getElementById('layerGroup');

/* блок, чьи настройки в панели: выделенный или тот, внутри которого стоят */
function panelBlock(){ return blockById(currentBlock()); }
/* вызывается на каждой отрисовке вместе со списком слоёв */
function syncBlockUI(){
  syncPlaneButton();
  syncModeUI();
  syncExportButtons();
  var b = panelBlock();
  groupBtn.disabled = !canGroup(selected());
  if(b){
    blockAuto.checked = b.auto;
    document.getElementById('blockTune').hidden = !b.auto;
    if(document.activeElement !== blockGap) blockGap.value = b.gap;   /* набираемое не трогаем */
    [].forEach.call(blockAlign.children, function(c){ c.classList.toggle('on', c.dataset.a === b.align); });
  }
  syncSkewUI();
  syncToolButtons();
  syncInspector();
  syncContextBar();
}
/* a scrub of the gap is one undo step */
function setBlockGap(v, done){
  var b = panelBlock(); v = parseFloat(v); if(!b || isNaN(v)) return;
  valueEdit('gap|' + b.id, [{blk:b.id, prop:'gap'}], function(){ b.gap = v; }, !done);
  if(done) settle(); else render();
}
/* alignment moves the block's line and sets every member's text: one undo step for all of it */
function blockAlignStep(id, align){
  var b = blockById(id); if(!b) return;
  var targets = [{blk:id, prop:'align'}, {blk:id, prop:'x'}].concat(blockMembers(id).map(function(r){
    return {uid:r.uid, prop:'align'};
  }));
  valueEdit('blockalign', targets, function(){ setBlockAlign(id, align); });
}
blockGap.addEventListener('input', function(){ setBlockGap(blockGap.value, false); });
blockGap.addEventListener('change', function(){ setBlockGap(blockGap.value, true); });
blockAlign.addEventListener('click', function(ev){
  var c = ev.target.closest('button'), b = panelBlock(); if(!c || !b) return;
  finishTyping(); blockAlignStep(b.id, c.dataset.a);
  syncUI(); settle();
});
blockAuto.addEventListener('change', function(){
  var b = panelBlock(); if(!b) return;
  finishTyping(); setAuto(b.id, blockAuto.checked);
  syncUI(); settle();
});
groupBtn.addEventListener('click', function(){ groupSelection(); });
document.getElementById('blockUngroup').addEventListener('click', function(){ ungroupSelection(); });
