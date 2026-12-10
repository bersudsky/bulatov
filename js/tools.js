/* Tools of the island: Select V, Text T, Scale K, Hand H. One is on at a time; not saved. */
"use strict";

var TOOL = 'select';
var TOOL_KEYS = {KeyV:'select', KeyT:'text', KeyK:'scale', KeyH:'hand'};
var TOOL_BUTTONS = {select:'btnSelect', text:'btnText', scale:'btnScale', hand:'btnHand'};

/* the tool a key chooses: a plain letter outside fields (by code, so any keyboard layout works) */
function toolKey(ev){
  if(ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey) return null;
  var t = ev.target && ev.target.tagName;
  if(t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return null;
  return TOOL_KEYS[ev.code] || null;
}
function syncToolButtons(){
  Object.keys(TOOL_BUTTONS).forEach(function(name){
    var b = document.getElementById(TOOL_BUTTONS[name]);
    b.classList.toggle('on', TOOL === name);
    b.setAttribute('aria-pressed', TOOL === name ? 'true' : 'false');
  });
  var stage = document.querySelector('.stage');
  stage.classList.toggle('tool-hand', TOOL === 'hand');
  stage.classList.toggle('tool-text', TOOL === 'text');
}
function setTool(name){
  if(!TOOL_BUTTONS[name] || name === TOOL) return;
  TOOL = name;
  syncToolButtons();
  clearReadout();
  if(name === 'text') showMessage('Click the canvas to add text, or click a layer to type in it.', 'info', 4000);
  else if(messageText().indexOf('Click the canvas to add text') === 0) clearMessage();
  drawOverlay();
}
/* Hand pans from anywhere, like Space held */
function panHeld(){ return spaceHeld() || TOOL === 'hand'; }

/* ---------- Text ---------- */
/* a typing session started by the Text tool gives the island back to Select when it ends */
function backToSelect(){ setTool('select'); }
/* type in the focused layer; an empty one gets its caret at the layer's anchor */
function editText(p){
  if(!layerFocused() || !textHere()) return false;
  if(S.kernMode){ S.kernMode = false; kernSel = null; }
  startTyping(S.lines[0], p, TOOL === 'text' ? backToSelect : null);
  return typingActive();
}
/* a new layer whose anchor is the screen point p, typed in at once. The one layer of an empty
   canvas is used instead of adding a second */
function typeNewLayerAt(p){
  ensureLayers();
  var lone = S.layers.length === 1 && !S.lines[0].text.trim(), prev = S.layer, r = null;
  if(lone){ if(!layerFocused()) selectLayer(S.layer); }
  else r = addLayerBelow(false, '');
  if(!autoPlaced()){
    var q = bentCanvas() ? flatCanvas(p) : screenToCanvas(p.x, p.y);
    S.x = q.x; S.y = q.y + lineCapExact(S.lines[0])/2;        /* the click is in the middle of the capitals */
  }
  layersChanged();
  startTyping(S.lines[0], null, backToSelect);
  if(r && typing) typing.added.push({uid:r.uid, prev:prev});
  return typingActive();
}
/* a click of the Text tool: on a layer, type there; on empty canvas, a new layer */
function textToolClick(p){
  finishTyping();
  TOOL = 'text';
  if(S.kernMode){ S.kernMode = false; kernSel = null; }
  var uid = layerAt(p);
  if(uid){
    if(!layerFocused() || S.layer !== uid) selectLayer(uid);
    editText(p);
  } else typeNewLayerAt(p);
  syncToolButtons();
}
overlayTool(92, function(p){
  if(TOOL !== 'text' || (typing && insideTyped(p))) return null;
  return {key:'text-tool', cursor:'text', start:function(ev){
    ev.preventDefault();                       /* the press must not take the focus from the typing field */
    textToolClick(overlayPoint(ev));
    return null;
  }};
}, 'text');

Object.keys(TOOL_BUTTONS).forEach(function(name){
  document.getElementById(TOOL_BUTTONS[name]).addEventListener('click', function(){ setTool(name); });
});
