/* Tabs of the left panel: Layers and States. Which one is open is not saved. */
"use strict";

var TABS = ['layers', 'states'], TAB = 'layers';
function currentTab(){ return TAB; }
function setTab(name){
  if(TABS.indexOf(name) < 0) return;
  TAB = name;
  TABS.forEach(function(t){
    document.getElementById('tab'+t.charAt(0).toUpperCase()+t.slice(1)).hidden = (t !== name);
  });
  /* Reset all settings живёт внизу вкладки States */
  document.getElementById('leftFoot').hidden = (name !== 'states');
  document.querySelectorAll('#tabs .tab').forEach(function(b){ b.classList.toggle('on', b.dataset.tab === name); });
}
function initTabs(){
  document.getElementById('tabs').addEventListener('click', function(ev){
    var b = ev.target.closest('.tab');
    if(b) setTab(b.dataset.tab);
  });
  setTab(TAB);
}
