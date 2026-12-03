/* Guides: pull from a ruler, move, delete, snapping to letters and of envelope points. */
"use strict";

/* ---------- направляющие ---------- */
/* S.rulerGuides: {id, axis, pos}. axis 'y' — горизонтальная (из верхней линейки),
   'x' — вертикальная; pos — px от нуля линеек: целые, а на точке буквы — точные */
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
/* куда встаёт перетаскиваемая направляющая: на точку буквы в 6 px (при Snapping), иначе на целый px */
function placeGuide(axis, p){
  var c = screenToCanvas(p.x, p.y), zero = rulerZero()[axis];
  var point = (S.snap && typeof geo !== 'undefined' && geo.bb)
    ? nearestLetterPoint(letterPoints(geo.subs, geo.warped, axis), axis, c, 6*unitsPerPx()) : null;
  return {pos: point ? point[axis]-zero : (Math.round(c[axis]-zero) || 0), point:point};
}
function guideText(pos){ return String(Math.round(pos*100)/100 || 0); }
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
  pushUndo(guideSnapshot());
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
      var placed = placeGuide(g.axis, p);
      g.pos = placed.pos;
      guideTip = {x:p.x, y:p.y, text:guideText(g.pos), point:placed.point};
      document.getElementById('hudDrag').innerHTML = 'GUIDE <b>'+guideTip.text+'</b>';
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
  var before = guideSnapshot();
  var id = S.rulerGuides.reduce(function(m,g){ return Math.max(m,g.id); }, 0) + 1;
  var g = {id:id, axis:axis, pos:placeGuide(axis, overlayPoint(ev)).pos};
  S.rulerGuides.push(g);
  return guideSession(g, before);
}
overlayTool(80, function(p){
  if(!S.rulers) return null;
  var g = guideAt(p); if(!g) return null;
  return {key:'guide-'+g.id, cursor: g.axis==='y' ? 'ns-resize' : 'ew-resize',
          start: function(){ return guideSession(g, guideSnapshot()); }};
});
overlayLayer(50, function(grp){
  if(!S.rulers) return;
  var pal = chrome(), cw = svg.clientWidth, ch = svg.clientHeight;
  S.rulerGuides.forEach(function(g){
    var at = Math.round(guideScreen(g)) + 0.5, sel = g.id === guideSel;
    svgEl('path', {d: g.axis==='y' ? 'M0 '+at+'H'+cw : 'M'+at+' 0V'+ch,
                   stroke: sel ? '#ff3b15' : pal.guide, 'stroke-width': 0.5,
                   fill:'none', 'data-guide':g.id}, grp);
  });
  if(guideTip && guideTip.point){               /* к какой точке прилипли */
    var q = canvasToScreen(guideTip.point.x, guideTip.point.y);
    svgEl('circle', {cx:q.x, cy:q.y, r:4, fill:'none', stroke:pal.guide, 'stroke-width':1.5,
                     'data-stuck':''}, grp);
  }
  if(guideTip){
    svgEl('text', {x:guideTip.x+12, y:guideTip.y-10, fill:pal.guide, 'font-size':12, 'font-weight':600}, grp)
      .textContent = guideTip.text;
  }
});
