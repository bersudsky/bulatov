/* The contextual bar above the island: verbs for the selection, icon plus word. */
"use strict";

var ctxBar = document.getElementById('ctxBar');
var ctxHTML = null;
var CONTEXT_LOOK = {
  edit:{icon:'edit', label:'Edit text', title:'Type in the selected layer (double click on its letters does the same)'},
  kern:{icon:'kern-manual', label:'Kern', title:'Kern: drag between two letters to set their spacing. Escape ends it'},
  block:{icon:'block', label:'Select block', title:'Select the whole block'},
  copy:{icon:'copy', label:'Copy SVG', title:'Copy the selection as SVG vector (Shift+Cmd+C)'},
  group:{icon:'group', label:'Group', title:'Gather the selected layers into a block (Cmd+G)'},
  reset:{icon:'reset', label:'Reset', title:'Remove every distortion: the corners and the skew go back to the straight text'},
  ungroup:{icon:'ungroup', label:'Ungroup', title:'Free the members where they are (Shift+Cmd+G)'}
};
function contextButtonHTML(cmd){
  var look = CONTEXT_LOOK[cmd], on = cmd === 'kern' && S.kernMode;
  var off = (cmd === 'group' && !canGroup(selected())) || (cmd === 'reset' && !canResetDistortion());
  return (cmd === 'reset' ? '<span class="ctxsep" aria-hidden="true"></span>' : '')+'<button type="button" class="navbtn ctxbtn'+(on ? ' on' : '')+'" data-cmd="'+cmd+'" title="'+look.title+'"'+
    (cmd === 'kern' ? ' aria-pressed="'+(on ? 'true' : 'false')+'"' : '')+(off ? ' disabled' : '')+'>'+
    icon(look.icon)+'<span>'+look.label+'</span></button>';
}
function syncContextBar(){
  var acts = contextActions(inspectorModeNow());
  var html = acts.map(contextButtonHTML).join('');
  if(html !== ctxHTML){ ctxBar.innerHTML = html; ctxHTML = html; }
  ctxBar.hidden = !acts.length;
}
function contextCommand(cmd){
  if(cmd === 'edit') editText();
  else if(cmd === 'kern') setKernMode(!S.kernMode);
  else if(cmd === 'block'){ var id = entered(); if(id) selectBlock(id); }
  else if(cmd === 'copy') copySvg();
  else if(cmd === 'group') groupSelection();
  else if(cmd === 'ungroup') ungroupSelection();
  else if(cmd === 'reset') resetAllDistortion();
  syncContextBar();
}
/* a press on the bar must not end typing before Edit text or Kern reads the selection */
ctxBar.addEventListener('pointerdown', function(ev){ if(ev.target.closest('button')) ev.preventDefault(); });
ctxBar.addEventListener('click', function(ev){
  var b = ev.target.closest('button[data-cmd]'); if(!b || b.disabled) return;
  contextCommand(b.dataset.cmd);
});
