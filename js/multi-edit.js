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
  if(prop === 'place') return {x:S.x, y:S.y};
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
  else if(prop === 'place'){ if(value){ S.x = value.x; S.y = value.y; } }
  else L[prop] = value;
}
/* tracking widens a layer: its aligned edge stays (left, right, or the middle), so a layer the user
   places moves with it and its place is part of the step. A block with auto layout places its own */
function keepsEdge(prop){ return prop === 'track'; }
function placedFreely(uid){
  var b = blockById(blockOf(uid));
  return !(b && b.auto);
}
/* inside withLayer(): write and shift S.x so the aligned edge of the letters stays put */
function writeKeepingEdge(prop, value){
  var was = measureLayer().box;
  fieldWrite(prop, value);
  S.x += edgeShift(was, measureLayer().box, S.lines[0].align || S.align);
}
/* a drag sends many live values and then one commit: one undo step (valueEdit in undo.js) */
function editSelected(prop, value, live){
  finishTyping();
  var uids = selectedUids(), keep = keepsEdge(prop) && !!font;
  var targets = uids.map(function(uid){ return {uid:uid, prop:prop}; });
  if(keep) uids.filter(placedFreely).forEach(function(uid){ targets.push({uid:uid, prop:'place'}); });
  return valueEdit(prop + '|' + uids.join(','), targets, function(){
    uids.forEach(function(uid){
      withLayer(uid, function(){
        var v = prop === 'cap' ? capPxToScale(value, S.lines[0]) : value;
        if(keep && placedFreely(uid)) writeKeepingEdge(prop, v); else fieldWrite(prop, v);
      });
    });
    if(live) render(); else settle();
  }, live);
}
