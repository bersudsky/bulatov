/* The Scale tool on the island: drag on the canvas to scale the selected items (free layers and whole blocks) around their common centre. */
"use strict";

var SCALE_TOOL = false;      /* the island button is down; not saved */

/* every layer an item brings along: itself, or the members of a block */
function scaleLayers(ids){
  var out = [];
  ids.forEach(function(id){
    (blockById(id) ? blockMembers(id).map(function(r){ return r.uid; }) : [id]).forEach(function(uid){
      if(layerRecord(uid) && out.indexOf(uid) < 0) out.push(uid);
    });
  });
  return out;
}
/* what a scale changes: block anchors and gaps, every layer's place and field sizes */
function scaleState(ids){
  ensureLayers(); stowLayer();
  return {
    blocks:ids.filter(function(id){ return blockById(id); }).map(function(id){
      var b = blockById(id); return {id:id, x:b.x, top:b.top, gap:b.gap};
    }),
    layers:scaleLayers(ids).map(function(uid){
      var r = layerRecord(uid), p = layerPlace(uid);
      return {uid:uid, x:p.x, y:p.y, scales:layerLines(r).map(function(L){ return L.scale; })};
    })
  };
}
/* common frame of the items on the canvas; null: no letters */
function scaleFrame(ids){
  return boxesUnion(scaleLayers(ids).filter(function(uid){ return !measureOf(uid).empty; })
                                    .map(function(uid){ return memberBox(uid); }));
}
/* put the state back, f times bigger around the canvas point c (f = 1: as it was) */
function writeScale(state, f, c){
  state.blocks.forEach(function(w){
    var b = blockById(w.id); if(!b) return;
    b.x = scaleAbout(c.x, w.x, f); b.top = scaleAbout(c.y, w.top, f); b.gap = w.gap * f;
  });
  state.layers.forEach(function(w){
    var r = layerRecord(w.uid); if(!r) return;
    setPlace(w.uid, scaleAbout(c.x, w.x, f), scaleAbout(c.y, w.y, f));
    layerLines(r).forEach(function(L, i){ if(i < w.scales.length) L.scale = scaledSize(w.scales[i], f); });
  });
}
function scaleStep(state){
  return JSON.stringify({op:'itemscale', state:state, sel:selected(), inside:entered()});
}
function restoreItemScale(u){
  ensureLayers(); stowLayer();
  writeScale(u.state, 1, {x:0, y:0});
  SEL = u.sel; INSIDE = u.inside;
}
/* f times bigger around the centre of the items' frame, as one undo step. False: nothing to scale */
function scaleItems(ids, f){
  var frame = scaleFrame(ids);
  if(!frame || !(f > 0) || f === 1) return false;
  finishTyping();
  var state = scaleState(ids), step = scaleStep(state);
  writeScale(state, f, {x:(frame.x0+frame.x1)/2, y:(frame.top+frame.bottom)/2});
  pushUndo(step);
  recompute();
  return true;
}

/* ---------- on the canvas ---------- */
/* the screen centre of the selected items' outlines */
function scaleScreenCentre(ids){
  var pts = [];
  ids.forEach(function(id){ var o = itemOutline(id); if(o) pts = pts.concat(o); });
  if(!pts.length) return null;
  var xs = pts.map(function(p){ return p.x; }), ys = pts.map(function(p){ return p.y; });
  return {x:(Math.min.apply(null, xs)+Math.max.apply(null, xs))/2, y:(Math.min.apply(null, ys)+Math.max.apply(null, ys))/2};
}
function scaleSession(ev){
  var ids = selected(), frame = scaleFrame(ids), centre = scaleScreenCentre(ids), p0 = overlayPoint(ev);
  if(!frame || !centre) return null;
  finishTyping();
  var state = scaleState(ids), step = scaleStep(state), c = {x:(frame.x0+frame.x1)/2, y:(frame.top+frame.bottom)/2};
  var factor = 1;
  function done(){ document.getElementById('hudDrag').textContent = ''; render(); }
  return {
    move: function(e){
      var f = Math.max(SCALE_MIN/100, Math.min(SCALE_MAX/100, resizeFactor(centre, p0, overlayPoint(e))));
      if(S.snap) f = Math.round(f*100)/100;
      if(f === factor) return;
      factor = f;
      writeScale(state, f, c);
      document.getElementById('hudDrag').innerHTML = 'SCALE <b>'+Math.round(f*100)+'%</b>';
      render();
    },
    end: function(){ if(factor !== 1) pushUndo(step); done(); },
    cancel: function(){ writeScale(state, 1, c); factor = 1; done(); }
  };
}
var SCALE_MIN = 10, SCALE_MAX = 1000;       /* percent of the size at the press */
overlayTool(95, function(){
  if(!SCALE_TOOL || typingActive() || !selected().length) return null;
  return {key:'scale', cursor:'nwse-resize', start:function(ev){ return scaleSession(ev); }};
}, 'text');

/* ---------- the island button ---------- */
var scaleBtn = document.getElementById('btnScale');
function syncScaleButton(){
  scaleBtn.classList.toggle('on', SCALE_TOOL);
  scaleBtn.setAttribute('aria-pressed', SCALE_TOOL ? 'true' : 'false');
}
function setScaleTool(on){
  SCALE_TOOL = !!on; syncScaleButton();
  document.getElementById('hudDrag').textContent = '';
  render();
}
scaleBtn.addEventListener('click', function(){ setScaleTool(!SCALE_TOOL); });
