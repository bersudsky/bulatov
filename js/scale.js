/* The Scale tool on the island: a frame with handles around the selection (free layers, whole blocks or
   members); a handle scales type sizes, places and block gaps about the opposite corner or side, or
   about the middle with Option. */
"use strict";

/* every layer an item brings along: itself, or the members of a block at any depth */
function scaleLayers(ids){
  var out = [];
  ids.forEach(function(id){
    (blockById(id) ? blockMembers(id).map(function(r){ return r.uid; }) : [id]).forEach(function(uid){
      if(layerRecord(uid) && out.indexOf(uid) < 0) out.push(uid);
    });
  });
  return out;
}
/* the blocks a scale changes: each selected block and the blocks inside it */
function scaleBlocks(ids){
  var out = [];
  ids.filter(function(id){ return blockById(id); }).forEach(function(id){
    [id].concat(innerBlocks(id)).forEach(function(k){ if(out.indexOf(k) < 0) out.push(k); });
  });
  return out;
}
/* what a scale changes: block anchors and gaps (inner blocks too), every layer's place and field sizes */
function scaleState(ids){
  ensureLayers(); stowLayer();
  return {
    blocks:scaleBlocks(ids).map(function(id){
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
/* a member of a block with auto layout is placed by its block, never through its x and y */
function placedByBlock(uid){ var b = blockById(blockOf(uid)); return !!(b && b.auto); }
/* put the state back, f times bigger around the canvas point c and then moved by d (f = 1, no d: as it was) */
function writeScale(state, f, c, d){
  var dx = d ? d.x : 0, dy = d ? d.y : 0;
  state.blocks.forEach(function(w){
    var b = blockById(w.id); if(!b) return;
    b.x = scaleAbout(c.x, w.x, f) + dx; b.top = scaleAbout(c.y, w.top, f) + dy; b.gap = w.gap * f;
  });
  state.layers.forEach(function(w){
    var r = layerRecord(w.uid); if(!r) return;
    if(!placedByBlock(w.uid)) setPlace(w.uid, scaleAbout(c.x, w.x, f) + dx, scaleAbout(c.y, w.y, f) + dy);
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
/* f times bigger about the canvas point at (the centre of the items' frame when not given), as one
   undo step. False: nothing to scale */
function scaleItems(ids, f, at){
  var frame = scaleFrame(ids);
  if(!frame || !(f > 0) || f === 1) return false;
  finishTyping();
  var state = scaleState(ids), step = scaleStep(state);
  writeScale(state, f, at || {x:(frame.x0+frame.x1)/2, y:(frame.top+frame.bottom)/2});
  pushUndo(step);
  recompute();
  return true;
}

/* ---------- on the canvas ---------- */
var SCALE_MIN = 10, SCALE_MAX = 1000;       /* percent of the size at the press */
var SCALE_EDGE = 6;                          /* a side is taken this many screen px from its line */
/* the screen rect around the outlines of the selected items, as they are seen on this pane */
function scaleScreenRect(ids){
  var pts = [];
  ids.forEach(function(id){ var o = itemOutline(id); if(o) pts = pts.concat(o); });
  return screenRectOf(pts);
}
/* the frame is there while Scale is on, something is selected and nobody types */
function scaleFrameShown(){
  return TOOL === 'scale' && !typingActive() && !S.kernMode && selected().length > 0 && !!font;
}
function scaleHandleAt(p){
  if(!scaleFrameShown()) return null;
  var r = scaleScreenRect(selected());
  return r ? pickFrameHandle(r, p, HIT_RADIUS, SCALE_EDGE) : null;
}
/* the nearest handle of the frame, {d} in screen px, for bend points to give way to; null: no frame */
function nearestScaleHandle(p){
  var h = scaleHandleAt(p);
  return h ? {d:h.d} : null;
}
/* the bend the selected items are seen through: the members of a bent block on the composed pane */
function scaleBend(ids){ return itemsBend(ids); }
/* the one field a single layer brings: its cap height snaps to whole px */
function scaleLoneField(state){
  if(state.blocks.length || state.layers.length !== 1) return null;
  var r = layerRecord(state.layers[0].uid), L = r && layerLines(r)[0];
  return L ? {L:L, cap:lineCapExact(L)} : null;
}
/* the factor a drag asks for, snapped: a lone field to whole px of cap height, the rest to whole percent */
function scaleSnapped(f, lone){
  f = clampFactor(f, SCALE_MIN/100, SCALE_MAX/100, false);
  if(!S.snap) return f;
  if(lone && lone.cap > 0) return resizedCap(lone.cap, f, true)/lone.cap;
  return clampFactor(f, SCALE_MIN/100, SCALE_MAX/100, true);
}
var SCALE_DRAG = null;      /* the session of a drag, for Option pressed or released without moving */
function scaleSession(ev, handle){
  var ids = selected(), r0 = scaleScreenRect(ids);
  if(!r0 || !scaleFrame(ids)) return null;
  finishTyping();
  var state = scaleState(ids), step = scaleStep(state), lone = scaleLoneField(state);
  var flat = flattenerFor(scaleBend(ids)), k = screenMap().k;
  var spec = handleSpec(handle), h0 = rectAt(r0, spec.u, spec.v), p0 = overlayPoint(ev);
  /* the two points that can stay: the opposite handle, and the middle with Option */
  var anchors = [false, true].map(function(centred){
    var a = handleAnchor(r0, handle, centred), q = flat(a);
    return {screen:a, canvas:screenToCanvas(q.x, q.y), fix:{x:0, y:0}};
  });
  var factor = 1, centred = !!ev.altKey, last = p0;
  function apply(){
    var an = anchors[centred ? 1 : 0];
    var q = {x:last.x - p0.x + h0.x, y:last.y - p0.y + h0.y};
    var f = scaleSnapped(handleFactor(handle, an.screen, h0, q), lone);
    factor = f;
    if(f === 1){ writeScale(state, 1, an.canvas); render(); readout('Scale <b>100%</b>'); return; }
    writeScale(state, f, an.canvas, an.fix);
    render();
    /* where the stayed point is now seen: a bent block or a block's own layout can move it a little */
    var r = scaleScreenRect(ids), now = r && handleAnchor(r, handle, centred);
    if(now){
      var ex = an.screen.x - now.x, ey = an.screen.y - now.y;
      if(Math.abs(ex) + Math.abs(ey) > 0.5 && movable(state)){
        an.fix = {x:an.fix.x + ex/k, y:an.fix.y + ey/k};
        writeScale(state, f, an.canvas, an.fix);
        render();
      }
    }
    var px = lone ? '&nbsp;&nbsp; Size <b>'+lineCapPx(lone.L)+' px</b>' : '';
    readout('Scale <b>'+Math.round(f*100)+'%</b>'+px);
  }
  function done(){ SCALE_DRAG = null; clearReadout(); render(); }
  var session = {
    move: function(e){
      last = overlayPoint(e);
      if(e.altKey !== undefined) centred = !!e.altKey;
      apply();
    },
    alt: function(on){
      if(on === centred) return;
      centred = on;
      apply();
    },
    end: function(){ if(factor !== 1) pushUndo(step); done(); },
    cancel: function(){ writeScale(state, 1, anchors[0].canvas); factor = 1; done(); }
  };
  SCALE_DRAG = session;
  return session;
}
/* something whose place the tool writes: a block, or a layer no auto layout places */
function movable(state){
  return state.blocks.length > 0 || state.layers.some(function(w){ return !placedByBlock(w.uid); });
}
function onScaleAlt(ev){
  if(SCALE_DRAG && ev.key === 'Alt'){ ev.preventDefault(); SCALE_DRAG.alt(ev.type === 'keydown'); }
}
if(typeof document.addEventListener === 'function'){
  document.addEventListener('keydown', onScaleAlt);
  document.addEventListener('keyup', onScaleAlt);
}
overlayTool(95, function(p){
  var h = scaleHandleAt(p);
  if(!h) return null;                         /* elsewhere the press selects and moves as with Select */
  return {key:'scale-'+h.id, cursor:h.cursor, start:function(ev){ return scaleSession(ev, h.id); }};
}, 'text');
overlayLayer(72, function(g){
  if(!scaleFrameShown() || MARQUEE) return;
  var r = scaleScreenRect(selected()); if(!r) return;
  var pal = chrome(), sh = sizeHandleStyle();
  svgEl('rect', {x:r.x0, y:r.y0, width:r.x1-r.x0, height:r.y1-r.y0, fill:'none', stroke:pal.frame,
                 'stroke-width':1, 'data-scale-frame':''}, g);
  /* the middles of short sides are left out: the corners are close enough */
  frameHandles(r).forEach(function(h){
    if(!h.corner && ((h.id === 'n' || h.id === 's') ? r.x1-r.x0 : r.y1-r.y0) < 4*HIT_RADIUS) return;
    svgEl('rect', {x:h.x-sh.size/2, y:h.y-sh.size/2, width:sh.size, height:sh.size, fill:sh.fill,
                   stroke:sh.stroke, 'stroke-width':sh.strokeWidth, 'data-scale':h.id}, g);
  });
  if(layerFocused() && S.lines[0]) drawBadge(g, r.x1+10, r.y1+14, lineCapPx(S.lines[0])+' px', pal);
}, 'text');
