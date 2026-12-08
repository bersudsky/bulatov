/* Startup. Loaded last. */
"use strict";

if(typeof opentype==='undefined'){
  document.getElementById('empty').innerHTML='<b>LIBRARY FAILED TO LOAD</b><p>opentype.js did not load from CDN — check your connection and reload.</p>';
}
initTabs();
ensureLayers();
buildLayerRows();
syncColorsUI();
syncViewButtons();
scrubAll();
renderPresets();
renderFontsPanel();
render();
bootFonts(restore(), loadPresets()).then(function(){ sayStraightened(); sayLoadTrouble(); });
initLocalFonts();
