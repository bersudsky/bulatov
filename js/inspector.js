/* Right inspector: shows the sections that fit the selection and writes shared or Mixed values. */
"use strict";

function inspectorModeNow(){
  return inspectorMode({selected: selected(), entered: entered(), isBlock: function(id){ return !!blockById(id); }});
}
/* one value of a field property across every selected layer's main field; Mixed when they differ */
function fieldValue(r, prop){
  var L = layerLines(r)[0], work = r.uid === S.layer;
  if(prop === 'ink') return work ? S.ink : r.ink;
  if(prop === 'inkOpacity') return opacityOf(work ? S.inkOpacity : r.inkOpacity);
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
  var shown = inspectorSections(mode);
  [].forEach.call(document.querySelectorAll('[data-sect]'), function(el){
    el.hidden = shown.indexOf(el.dataset.sect) < 0;
  });
  fontRowMany = mode === 'many' || mode === 'block';
  if(shown.indexOf('text') >= 0) syncFieldFont();
  /* Distortion: a member is flat and bends with its block, so only a pointer to the block is left;
     so is a block inside a bent block */
  var flatInside = mode === 'member' || (mode === 'block' && bendAside(focusBlock()));
  document.getElementById('distBody').hidden = flatInside;
  document.getElementById('memberHint').hidden = !flatInside;
  var owner = bendOwner();
  document.getElementById('resetHandles').disabled = !owner;
  /* the colour swap touches the background too: one layer only */
  document.getElementById('swapColors').hidden = !(mode === 'field' || mode === 'member');
  /* in a block with auto layout the block's alignment is the one control */
  document.getElementById('fAlign').hidden = textAlignHidden(mode);
  syncFieldCtl();
  /* Fill: colour and opacity of the selection, or Mixed; an open colour picker follows */
  syncColorsUI();
}
function textAlignHidden(mode){
  var id = mode === 'block' ? focusBlock() : (mode === 'member' ? entered() : '');
  var b = id && blockById(id);
  return !!(b && b.auto);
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
/* a member's title is "Block 1 / LEFT", a block inside a block "Block 1 / Block 2": the first name
   selects the block stepped into */
function syncInspectorTitle(mode){
  var el = document.getElementById('inspBar');
  var nested = mode === 'block' && !!entered();
  if(mode !== 'member' && !nested){ el.textContent = inspectorTitleNow(mode); return; }
  var name = nested ? blockLabelOf(focusBlock()) : layerName(layerRecord(selectedUids()[0]));
  el.innerHTML = '<button type="button" class="crumb" data-act="block" title="Select the block">'+escHtml(blockLabelOf(entered()))+'</button>'+
    '<span class="crumbsep">/</span><span class="crumbname">'+escHtml(name)+'</span>';
}
function selectTitleBlock(){ var id = entered(); if(id) selectBlock(id); }
document.getElementById('inspBar').addEventListener('click', function(ev){
  if(ev.target.closest && ev.target.closest('[data-act="block"]')) selectTitleBlock();
});
/* the block the selection bends with: the one stepped into, or the bent block around a selected block */
document.getElementById('selectBlock').addEventListener('click', function(){
  var s = selected()[0], over = s && bendOver(s), id = over ? over.block.id : entered();
  if(id) selectBlock(id);
});
