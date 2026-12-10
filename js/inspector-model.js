/* What the right inspector shows for a selection: its mode, shared values, title. Pure. */
"use strict";

/* sel: {selected: ids, entered: id of the block stepped into or '', isBlock(id)} */
function inspectorMode(sel){
  var n = sel.selected.length;
  if(!n) return 'document';
  if(n > 1) return 'many';
  if(sel.isBlock(sel.selected[0])) return 'block';
  return sel.entered ? 'member' : 'field';
}
/* equal after rounding numbers to 2 decimals: one value; otherwise Mixed */
function sharedValue(values){
  if(!values.length) return {mixed: false, value: null};
  function key(v){ return typeof v === 'number' ? Math.round(v * 100) / 100 : v; }
  var first = key(values[0]);
  for(var i = 1; i < values.length; i++) if(key(values[i]) !== first) return {mixed: true, value: null};
  return {mixed: false, value: first};
}
function inspectorTitle(mode, names, blockName){
  if(mode === 'document') return 'Document';
  if(mode === 'many') return names.length + ' layers';
  if(mode === 'block') return blockName;
  if(mode === 'member') return blockName + ' / ' + names[0];
  return names[0];
}
/* verbs of the contextual bar above the island, by inspectorMode() */
var CONTEXT_ACTIONS = {field:['edit','kern','copy'], member:['edit','kern','block','copy'], block:['ungroup','copy'],
                       many:['group','copy'], document:[]};
function contextActions(mode){ return (CONTEXT_ACTIONS[mode] || []).slice(); }
/* sections of the right panel, by inspectorMode() */
var INSPECTOR_SECTIONS = {field:['text','fill','distortion'], member:['text','fill','distortion'],
                          block:['text','fill','block','distortion'], many:['text','fill'],
                          document:['defaultFont','canvas','storage']};
function inspectorSections(mode){ return (INSPECTOR_SECTIONS[mode] || []).slice(); }
