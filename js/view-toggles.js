/* Points and Boxes of the View menu, Shift+G, and the Canvas / Split switch of the island. */
"use strict";

/* ---------- быстрые переключатели слоёв ---------- */
var LAYER_BUTTONS = {mesh:'vMesh', guides:'vGuides'};       /* checkboxes of the View menu */
var hiddenLayers = null;       /* что было включено, когда Shift+G всё спрятал */

/* Split opens the flat editor of the selected layer or block; Canvas closes it */
function syncPlaneButton(){
  var b = document.getElementById('btnPlane'), c = document.getElementById('btnCanvas'), open = editorOpen();
  b.classList.toggle('on', open); c.classList.toggle('on', !open);
  b.setAttribute('aria-pressed', open ? 'true' : 'false'); c.setAttribute('aria-pressed', open ? 'false' : 'true');
  b.disabled = !open && !canOpenEditor();
  b.title = b.disabled ? 'Split view (P): select one layer or block first' : 'Split view (P): the selected layer or block flat, beside the result';
}
function syncViewButtons(){
  syncPlaneButton();
  Object.keys(LAYER_BUTTONS).forEach(function(key){ document.getElementById(LAYER_BUTTONS[key]).checked = !!S[key]; });
}
function toggleLayer(key){
  S[key] = !S[key];
  syncViewButtons(); render();
}
function toggleBothLayers(){
  if(S.mesh || S.guides){
    hiddenLayers = {mesh:S.mesh, guides:S.guides};
    S.mesh = S.guides = false;
  } else {
    var back = hiddenLayers || {mesh:true, guides:false};
    S.mesh = back.mesh; S.guides = back.guides;
  }
  syncViewButtons(); render();
}
Object.keys(LAYER_BUTTONS).forEach(function(key){
  document.getElementById(LAYER_BUTTONS[key]).addEventListener('change', function(){ toggleLayer(key); });
});
document.getElementById('btnPlane').addEventListener('click', function(){ openEditor(); });
document.getElementById('btnCanvas').addEventListener('click', function(){ closeEditor(); });
