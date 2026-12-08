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
/* a drag sends many live values and then one commit: entries of the first live call become the undo step.
   The live state belongs to one property and one selection; any other edit starts afresh */
var LIVE_ENTRIES = null;
function editSelected(prop, value, live){
  finishTyping();
  var uids = selectedUids(), key = prop + '|' + uids.join(',');
  if(LIVE_ENTRIES && LIVE_ENTRIES.key !== key) LIVE_ENTRIES = null;
  var entries = LIVE_ENTRIES ? LIVE_ENTRIES.list : [], first = !LIVE_ENTRIES;
  uids.forEach(function(uid){
    withLayer(uid, function(){
      if(first) entries.push({uid: uid, prop: prop, was: fieldRead(prop)});
      fieldWrite(prop, prop === 'cap' ? capPxToScale(value, S.lines[0]) : value);
    });
  });
  if(live){ LIVE_ENTRIES = {key: key, list: entries}; render(); return; }
  LIVE_ENTRIES = null;
  if(!entries.length) return;
  pushUndo(JSON.stringify({op: 'fields', entries: entries}));
  settle();
}
