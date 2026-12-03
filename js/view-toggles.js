/* Quick buttons on the canvas for Grid & points and Font lines, plus Shift+G. */
"use strict";

/* ---------- быстрые переключатели слоёв ---------- */
var LAYER_BUTTONS = {mesh:'btnMesh', guides:'btnGuides'};
var hiddenLayers = null;       /* что было включено, когда Shift+G всё спрятал */

function syncPlaneButton(){
  var b = document.getElementById('btnPlane');
  b.classList.toggle('on', !!S.plane.on);
  b.setAttribute('aria-pressed', S.plane.on ? 'true' : 'false');
}
function syncViewButtons(){
  syncPlaneButton();
  Object.keys(LAYER_BUTTONS).forEach(function(key){
    var b = document.getElementById(LAYER_BUTTONS[key]);
    b.classList.toggle('on', !!S[key]);
    b.setAttribute('aria-pressed', S[key] ? 'true' : 'false');
  });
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
  document.getElementById(LAYER_BUTTONS[key]).addEventListener('click', function(){ toggleLayer(key); });
});
document.getElementById('btnPlane').addEventListener('click', function(){ setPlane(!planeOn()); });
