/* Guides: pull from a ruler, move, delete, and snapping of envelope points. */
"use strict";

/* ---------- направляющие ---------- */
/* S.rulerGuides: {id, axis, pos}. axis 'y' — горизонтальная (из верхней линейки),
   'x' — вертикальная; pos — целые px от нуля линеек */
var guideSel = null, guideTip = null;

/* ближайшая направляющая в пределах tol, по каждой оси отдельно */
function snapPointToGuides(pt, guides, zero, tol, allow){
  var out = {x:pt.x, y:pt.y, sx:false, sy:false};
  ['x','y'].forEach(function(axis){
    if(!allow[axis]) return;
    var best = null;
    guides.forEach(function(g){
      if(g.axis !== axis) return;
      var at = zero[axis] + g.pos, d = Math.abs(pt[axis]-at);
      if(d <= tol && (best===null || d < best.d)) best = {d:d, at:at};
    });
    if(best){ out[axis] = best.at; out['s'+axis] = true; }
  });
  return out;
}
function guideScreen(g){
  var z = rulerZero(), at = z[g.axis] + g.pos;
  return canvasToScreen(at, at)[g.axis];
}
function guideValue(axis, p){
  return Math.round(screenToCanvas(p.x, p.y)[axis] - rulerZero()[axis]) || 0;
}
function guideAt(p){
  for(var i=S.rulerGuides.length-1;i>=0;i--){
    var g = S.rulerGuides[i];
    if(Math.abs(p[g.axis] - guideScreen(g)) <= 4) return g;
  }
  return null;
}
function removeGuide(id){
  S.rulerGuides = S.rulerGuides.filter(function(g){ return g.id !== id; });
  if(guideSel === id) guideSel = null;
}
function deselectGuide(){
  if(guideSel === null) return false;
  guideSel = null; drawOverlay();
  return true;
}
function deleteSelectedGuide(){
  if(guideSel === null || !S.rulers) return false;
  pushUndo();
  removeGuide(guideSel);
  render(false);
  return true;
}
/* before — снимок до начала: шаг отмены появляется, только если что-то изменилось */
function guideSession(g, before){
  guideSel = g.id;
  function done(){
    guideTip = null;
    document.getElementById('hudDrag').textContent = '';
    render(false);
  }
  return {
    move: function(ev){
      var p = overlayPoint(ev);
      g.pos = guideValue(g.axis, p);
      guideTip = {x:p.x, y:p.y, text:String(g.pos)};
      document.getElementById('hudDrag').innerHTML = 'GUIDE <b>'+g.pos+'</b>';
      drawOverlay();
    },
    end: function(ev){
      /* отпустили на своей линейке — удалить */
      if(overlayPoint(ev)[g.axis] < RULER) removeGuide(g.id);
      if(JSON.stringify(JSON.parse(before).guides) !== JSON.stringify(S.rulerGuides)) pushUndo(before);
      done();
    },
    cancel: function(){
      S.rulerGuides = JSON.parse(before).guides;
      guideSel = null;
      done();
    }
  };
}
function startGuide(axis, ev){
  var before = undoSnapshot();
  var id = S.rulerGuides.reduce(function(m,g){ return Math.max(m,g.id); }, 0) + 1;
  var g = {id:id, axis:axis, pos:guideValue(axis, overlayPoint(ev))};
  S.rulerGuides.push(g);
  return guideSession(g, before);
}
overlayTool(80, function(p){
  if(!S.rulers) return null;
  var g = guideAt(p); if(!g) return null;
  return {key:'guide-'+g.id, cursor: g.axis==='y' ? 'ns-resize' : 'ew-resize',
          start: function(){ return guideSession(g, undoSnapshot()); }};
});
overlayLayer(50, function(grp){
  if(!S.rulers) return;
  var pal = chrome(), cw = svg.clientWidth, ch = svg.clientHeight;
  S.rulerGuides.forEach(function(g){
    var at = Math.round(guideScreen(g)) + 0.5, sel = g.id === guideSel;
    svgEl('path', {d: g.axis==='y' ? 'M0 '+at+'H'+cw : 'M'+at+' 0V'+ch,
                   stroke: sel ? '#ff3b15' : pal.guide, 'stroke-width': sel ? 2 : 1,
                   fill:'none', 'data-guide':g.id}, grp);
  });
  if(guideTip){
    svgEl('text', {x:guideTip.x+12, y:guideTip.y-10, fill:pal.guide, 'font-size':12, 'font-weight':600}, grp)
      .textContent = guideTip.text;
  }
});
