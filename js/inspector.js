/* Right inspector: shows the sections that fit the selection and writes shared or Mixed values. */
"use strict";

function inspectorModeNow(){
  return inspectorMode({selected: selected(), entered: entered(), isBlock: function(id){ return !!blockById(id); }});
}
/* one value of a field property across every selected layer's main field; Mixed when they differ */
function fieldValue(r, prop){
  var L = layerLines(r)[0], work = r.uid === S.layer;
  if(prop === 'ink') return work ? S.ink : r.ink;
  if(prop === 'kern') return work ? S.kern : r.kern;
  if(!L) return null;
  if(prop === 'cap') return lineCapPx(L);
  if(prop === 'gap') return L.gap;
  if(prop === 'track') return L.track === undefined ? 0 : L.track;
  if(prop === 'vscale') return L.vscale === undefined ? 100 : L.vscale;
  if(prop === 'align') return L.align || S.align;
  if(prop === 'fontFamily') return L.font || '';
  return null;
}
function sharedFieldValue(prop){
  return sharedValue(selectedUids().map(function(uid){ return fieldValue(layerRecord(uid), prop); }));
}
function blockLabelOf(id){ return blockById(id) ? blockLabel(id) : ''; }
function inspectorTitleNow(mode){
  var uids = selectedUids();
  var names = uids.map(function(uid){ return layerName(layerRecord(uid)); });
  var blk = mode === 'member' ? entered() : focusBlock();
  return inspectorTitle(mode, names, blk ? blockLabelOf(blk) : '');
}
/* a number input shows the shared value, or an empty field that says Mixed */
function showShared(id, shared){
  var el = document.getElementById(id);
  if(shared.mixed){ el.placeholder = 'Mixed'; el.value = ''; return; }
  el.placeholder = '';
  if(document.activeElement !== el && shared.value !== null) el.value = shared.value;
}
function syncInspector(){
  var mode = inspectorModeNow();
  syncInspectorTitle(mode);
  [].forEach.call(document.querySelectorAll('[data-modes]'), function(el){
    el.hidden = el.dataset.modes.split(' ').indexOf(mode) < 0;
  });
  fieldFontHost.hidden = mode === 'many';
  if(mode !== 'many') syncFieldFont();
  /* Distortion: a member is flat and bends with its block, so only a pointer to the block is left */
  document.getElementById('distBody').hidden = mode === 'member';
  document.getElementById('memberHint').hidden = mode !== 'member';
  var owner = bendOwner();
  document.getElementById('resetHandles').disabled = !owner;
  document.getElementById('swapColors').classList.toggle('idle', !layerFocused());
  document.getElementById('swapColors').disabled = !layerFocused();
  syncFieldCtl();
  if(mode === 'many') showShared('inkHex', sharedFieldValue('ink'));
}
/* the four field inputs show the value of the selection, or Mixed */
function syncFieldCtl(){
  if(!selectedUids().length) return;
  showShared('fCap', sharedFieldValue('cap'));
  showShared('fLead', sharedFieldValue('gap'));
  showShared('fTrack', sharedFieldValue('track'));
  showShared('fStretch', sharedFieldValue('vscale'));
  var al = sharedFieldValue('align');
  [].forEach.call(document.getElementById('fAlign').children, function(b){
    b.classList.toggle('on', !al.mixed && b.dataset.a === al.value);
  });
}
/* a member's title is "Block 1 / LEFT": the block's name selects the block */
function syncInspectorTitle(mode){
  var el = document.getElementById('inspBar');
  if(mode !== 'member'){ el.textContent = inspectorTitleNow(mode); return; }
  var name = layerName(layerRecord(selectedUids()[0]));
  el.innerHTML = '<button type="button" class="crumb" data-act="block" title="Select the block">'+escHtml(blockLabelOf(entered()))+'</button>'+
    '<span class="crumbsep">/</span><span class="crumbname">'+escHtml(name)+'</span>';
}
function selectTitleBlock(){ var id = entered(); if(id) setSelection([id], ''); }
document.getElementById('inspBar').addEventListener('click', function(ev){
  if(ev.target.closest && ev.target.closest('[data-act="block"]')) selectTitleBlock();
});
document.getElementById('selectBlock').addEventListener('click', function(){
  var id = entered(); if(id) setSelection([id], '');
});
