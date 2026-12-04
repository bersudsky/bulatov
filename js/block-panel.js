/* The block in the panel: Block buttons of the layers list, the gap and alignment row, the hint. */
"use strict";

/* ---------- блок в панели ---------- */
var blockGap = document.getElementById('blockGap');
var blockAlign = document.getElementById('blockAlign');

function toggleBlockAction(uid){
  finishTyping(); ensureLayers();
  var r = layerRecord(uid); if(!r) return;
  if(isMember(r)) leaveBlock(uid); else joinBlock(uid);
  syncUI(); settle();
}
/* вызывается на каждой отрисовке вместе со списком слоёв */
function syncBlockUI(){
  document.getElementById('blockRow').hidden = !(focusBlock() || (focusLayer() && S.stack));
  if(document.activeElement !== blockGap) blockGap.value = S.block.gap;   /* набираемое не трогаем */
  [].forEach.call(blockAlign.children, function(b){ b.classList.toggle('on', b.dataset.a === S.block.align); });
  /* участник без плоскости прямой: править в группе Distortion нечего */
  var flat = flatMember(), mode = document.getElementById('mode');
  document.getElementById('blockHint').hidden = !flat;
  document.getElementById('resetHandles').disabled = flat;
  mode.style.opacity = flat ? '.45' : '';
  mode.style.pointerEvents = flat ? 'none' : '';
  syncSkewUI();
  syncIdle();
}
/* без выделенного слоя править в Text и в цвете букв нечего: группы гаснут */
function syncIdle(){
  var text = !layerFocused();
  setIdle('textBody', text); setIdle('inkRow', text); setIdle('swapColors', text);
  document.getElementById('textHint').hidden = !text;
  var hint = document.getElementById('blockHint');
  hint.textContent = focusLayer() && S.stack ? 'This layer is in the block. Turn on Plane to bend it.'
                                             : 'Select one layer to bend it.';
}
function setIdle(id, off){
  var el = document.getElementById(id);
  el.classList.toggle('idle', off); el.inert = off;
}
function setBlockGap(v, fit){
  v = parseFloat(v); if(isNaN(v)) return;
  S.block.gap = v;
  if(fit) settle(); else render();
}
blockGap.addEventListener('input', function(){ setBlockGap(blockGap.value, false); });
blockGap.addEventListener('change', function(){ setBlockGap(blockGap.value, true); });
blockAlign.addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b) return;
  finishTyping(); setBlockAlign(b.dataset.a);
  syncUI(); settle();
});
