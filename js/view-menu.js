/* The View menu of the island: Points, Boxes, Rulers, Snapping, Move points vertically only. */
"use strict";

var viewMenu = document.getElementById('viewMenu');
var viewBtn = document.getElementById('btnView');
/* every row shows what is on now; the rows write S through their own change handlers */
function syncViewMenu(){
  syncViewButtons();
  ['rulers', 'snap', 'vlock'].forEach(function(id){ document.getElementById(id).checked = !!S[id]; });
}
viewBtn.addEventListener('click', function(){ togglePopover(viewMenu, viewBtn, syncViewMenu); });
