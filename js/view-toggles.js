/* Quick buttons on the canvas for Grid & points and Font lines, plus Shift+G. */
"use strict";

/* ---------- быстрые переключатели слоёв ---------- */
var LAYER_BUTTONS = {mesh:'btnMesh', guides:'btnGuides'};
var hiddenLayers = null;       /* что было включено, когда Shift+G всё спрятал */

function syncPlaneButton(){
  var b = document.getElementById('btnPlane');
  var open = !!S.plane.on && S.plane.open !== false;
  b.classList.toggle('on', open);
  b.setAttribute('aria-pressed', open ? 'true' : 'false');
  document.getElementById('releasePlane').hidden = !S.plane.on;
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
document.getElementById('btnPlane').addEventListener('click', function(){ togglePlane(); });
document.getElementById('releasePlane').addEventListener('click', function(){ releasePlane(); });
