/* The Export button in the footer of the right panel and its popover (it opens upward): what is exported, Bounds by frame, the downloads, Copy SVG. */
"use strict";

var exportBtn = document.getElementById('btnExport');
var exportPop = document.getElementById('exportPop');
exportBtn.addEventListener('click', function(){
  togglePopover(exportPop, exportBtn, function(){ finishTyping(); syncExportButtons(); });
});
document.getElementById('exCopy').addEventListener('click', function(){ copySvg(); closePopover(); });
['exSvg', 'exPng'].forEach(function(id){
  document.getElementById(id).addEventListener('click', function(){ closePopover(); });
});
