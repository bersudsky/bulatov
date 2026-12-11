/* Editing the first field of every selected layer at once, as one undo step. */
"use strict";

/* inside withLayer() the layer is checked out into S, so its first field is S.lines[0].
   Settings of the layer itself live in S; the rest belong to its field */
var LAYER_PROPS = ['ink', 'inkOpacity', 'kern', 'mode', 'box', 'capBox'];
function fieldRead(prop){
  var L = S.lines[0];
  if(LAYER_PROPS.indexOf(prop) >= 0) return S[prop];
  if(prop === 'cap') return L.scale;
  if(prop === 'pairs') return L.kern || {};          /* manual kerning */
  if(prop === 'font') return {font:L.font || null, axes:L.axes || null, fontName:L.fontName || '', scale:L.scale};
  return L[prop];
}
function fieldWrite(prop, value){
  var L = S.lines[0];
  if(prop === 'kern') S.kern = !!value;
  else if(LAYER_PROPS.indexOf(prop) >= 0) S[prop] = value;
  else if(prop === 'cap') L.scale = value;
  else if(prop === 'font'){
    L.font = value.font; L.axes = value.axes; L.fontName = value.fontName; L.scale = value.scale;
  }
  else if(prop === 'pairs') L.kern = JSON.parse(JSON.stringify(value || {}));   /* never shared between layers */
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
