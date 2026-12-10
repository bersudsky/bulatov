/* Editing the first field of every selected layer at once, as one undo step. */
"use strict";

/* inside withLayer() the layer is checked out into S, so its first field is S.lines[0] */
function fieldRead(prop){
  var L = S.lines[0];
  if(prop === 'ink') return S.ink;
  if(prop === 'kern') return S.kern;
  if(prop === 'cap') return L.scale;
  return L[prop];
}
function fieldWrite(prop, value){
  var L = S.lines[0];
  if(prop === 'ink') S.ink = value;
  else if(prop === 'kern') S.kern = !!value;
  else if(prop === 'cap') L.scale = value;
  else L[prop] = value;
}
/* a drag sends many live values and then one commit: one undo step (valueEdit in undo.js) */
function editSelected(prop, value, live){
  finishTyping();
  var uids = selectedUids();
  return valueEdit(prop + '|' + uids.join(','), uids.map(function(uid){ return {uid:uid, prop:prop}; }), function(){
    uids.forEach(function(uid){
      withLayer(uid, function(){ fieldWrite(prop, prop === 'cap' ? capPxToScale(value, S.lines[0]) : value); });
    });
    if(live) render(); else settle();
  }, live);
}
