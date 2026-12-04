/* The block in the panel: Group, the Block row (auto layout, gap, alignment, ungroup), idle parts. */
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
  if(typeof syncExportButtons === 'function') syncExportButtons();
  var b = panelBlock();
  document.getElementById('blockRow').hidden = !b;
  groupBtn.disabled = !canGroup(selected());
  if(b){
    blockAuto.checked = b.auto;
    document.getElementById('blockTune').hidden = !b.auto;
    if(document.activeElement !== blockGap) blockGap.value = b.gap;   /* набираемое не трогаем */
    [].forEach.call(blockAlign.children, function(c){ c.classList.toggle('on', c.dataset.a === b.align); });
  }
  /* без выделенного слоя или блока гнуть нечего: группа Distortion гаснет */
  var flat = !bendOwner(), mode = document.getElementById('mode');
  document.getElementById('blockHint').hidden = !flat;
  document.getElementById('resetHandles').disabled = flat;
  mode.style.opacity = flat ? '.45' : '';
  mode.style.pointerEvents = flat ? 'none' : '';
  syncSkewUI();
  syncIdle();
}
/* без выделенного слоя править в Text и в цвете букв нечего: части гаснут */
function syncIdle(){
  var text = !layerFocused();
  setIdle('textBody', text); setIdle('inkRow', text); setIdle('swapColors', text);
  document.getElementById('textHint').hidden = !text;
  document.getElementById('blockHint').textContent = focusLayer() && S.blk
    ? 'This layer is in a block. Select the block to bend it.' : 'Select one layer or block to bend it.';
}
function setIdle(id, off){
  var el = document.getElementById(id);
  el.classList.toggle('idle', off); el.inert = off;
}
function setBlockGap(v, done){
  var b = panelBlock(); v = parseFloat(v); if(!b || isNaN(v)) return;
  b.gap = v;
  if(done) settle(); else render();
}
blockGap.addEventListener('input', function(){ setBlockGap(blockGap.value, false); });
blockGap.addEventListener('change', function(){ setBlockGap(blockGap.value, true); });
blockAlign.addEventListener('click', function(ev){
  var c = ev.target.closest('button'), b = panelBlock(); if(!c || !b) return;
  finishTyping(); setBlockAlign(b.id, c.dataset.a);
  syncUI(); settle();
});
blockAuto.addEventListener('change', function(){
  var b = panelBlock(); if(!b) return;
  finishTyping(); setAuto(b.id, blockAuto.checked);
  syncUI(); settle();
});
groupBtn.addEventListener('click', function(){ groupSelection(); });
document.getElementById('blockUngroup').addEventListener('click', function(){ ungroupSelection(); });
