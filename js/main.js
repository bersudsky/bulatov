/* Startup. Loaded last. */
"use strict";

if(typeof opentype==='undefined'){
  document.getElementById('empty').innerHTML='<div><b>The font library failed to load</b><p>opentype.js did not load from the CDN. Check your connection and reload.</p></div>';
}
/* the empty canvas offers the two ways to get a font */
document.getElementById('emptyAdd').addEventListener('click', function(){ addFontFrom('file', null); });
document.getElementById('emptyGoogle').addEventListener('click', function(){ addFontFrom('google', null); });
initTabs();
ensureLayers();
buildLayerRows();
syncColorsUI();
syncViewButtons();
scrubAll();
renderPresets();
renderFontsPanel();
render();
bootFonts(restore(), loadPresets()).then(function(){ sayStraightened(); sayLoadTrouble(); renderPresets(); });
initLocalFonts();
