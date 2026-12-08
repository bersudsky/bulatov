/* Guides: pull from a ruler, draw, select, move, turn and delete; snapping to letters. */
"use strict";

/* ---------- направляющие ---------- */
/* S.rulerGuides, px от нуля линеек, три вида записей:
   {id, axis, pos} — обычная: axis 'y' горизонтальная (из верхней линейки), 'x' вертикальная;
                     pos целые, а на точке буквы — точные
   {id, x, y, angle} — наклонная, x, y — место, вокруг которого её повернули
   {id, x, y, rays:[{id, angle, grip}]} — связка с общей точкой (guide-sets.js) */
var guideSel = null, guideRay = null, guideTip = null;   /* guideRay null у связки — выбрана точка */
var guideRole = null;        /* чья половина владеет выделением: у каждой свой список и свои номера */

/* ---------- чей список ---------- */
/* у плоской половины свой список; обычный холст и изогнутая половина делят S.rulerGuides */
function guideList(role){ return role === 'flat' ? S.editor.guides : S.rulerGuides; }
function setGuideList(role, list){ if(role === 'flat') S.editor.guides = list; else S.rulerGuides = list; }
function paneGuides(){ return guideList(paneRole()); }
function setPaneGuides(list){ setGuideList(paneRole(), list); }
/* половина, где виден список роли */
function guidePane(role){ return editorOpen() && role !== 'flat' ? 'bent' : 'main'; }
function selectGuide(id, ray){ guideSel = id; guideRay = ray; guideRole = paneRole(); }
function selectionHere(){ return !editorOpen() || guidePane(guideRole) === currentPane(); }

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
  var o = stuckLetters();
  var point = o ? nearestLetterPoint(letterPoints(o.subs, o.warped, axis), axis, c, 6*unitsPerPx()) : null;
  return {pos: point ? point[axis]-zero : (Math.round(c[axis]-zero) || 0), point:point};
}
/* контуры, к точкам которых липнут направляющие; null — не к чему или Snapping выключен */
function stuckLetters(){
  if(!S.snap || typeof geo === 'undefined' || !(geo.bb || paneRole() === 'bent')) return null;
  var o = stickOutlines();
  return o.subs.length ? o : null;
}
function guideText(pos){ return String(Math.round(pos*100)/100 || 0); }
function guideById(id){ return paneGuides().filter(function(g){ return g.id === id; })[0] || null; }
function nextGuideId(){ return paneGuides().reduce(function(m,g){ return Math.max(m,g.id); }, 0) + 1; }
/* линия в экранных пикселях: масштаб общий по осям, поэтому направление то же */
function screenLine(l){
  var p = canvasToScreen(l.x, l.y);
  return {x:p.x, y:p.y, dx:l.dx, dy:l.dy};
}
function guideLine(g, ray){
  return guideLines([g], rulerZero()).filter(function(l){ return l.ray === ray; })[0];
}
/* -> {g, ray} */
function guideAt(p){
  var list = paneGuides();
  for(var i=list.length-1;i>=0;i--){
    var g = list[i];
    if(g.axis){
      if(Math.abs(p[g.axis] - guideScreen(g)) <= 4) return {g:g, ray:null};
      continue;
    }
    var lines = guideLines([g], rulerZero());
    for(var j=lines.length-1;j>=0;j--){
      if(projectOnLine(p, screenLine(lines[j])).d <= 4) return {g:g, ray:lines[j].ray};
    }
  }
  return null;
}
function removeGuide(id){
  setPaneGuides(paneGuides().filter(function(g){ return g.id !== id; }));
  if(guideSel === id && selectionHere()) guideSel = guideRay = null;
}
function deselectGuide(){
  closeGuidePopup(true);
  if(guideSel === null) return false;
  guideSel = guideRay = null; drawOverlay();
  return true;
}
/* отмена могла убрать выбранное */
function pruneGuideSelection(){
  if(guideSel === null || !selectionHere()) return;     /* чужая половина выделение не трогает */
  var g = guideById(guideSel);
  if(!g || (guideRay !== null && !(g.rays && rayById(g, guideRay)))) guideSel = guideRay = null;
}
function deleteSelectedGuide(){ return withPane(guidePane(guideRole), deleteHere); }
function deleteHere(){
  pruneGuideSelection();
  var g = guideById(guideSel);
  if(!g || !S.rulers) return false;
  closeGuidePopup(false);
  pushUndo(guideSnapshot());
  if(g.rays && guideRay !== null) removeRay(g, guideRay);
  else removeGuide(g.id);
  render(false);
  return true;
}
function guideReadout(html){ document.getElementById('hudDrag').innerHTML = html; }

/* ---------- угол ---------- */
function guideAngle(g, ray){ return normAngle(guideLine(g, ray).angle); }
/* поворот вокруг pivot (точка холста); ровно 0 и 90 — снова обычная направляющая */
function setGuideAngle(g, ray, angle, pivot){
  var a = normAngle(angle);
  if(g.rays){
    var r = rayById(g, ray);
    if(Math.abs(a - r.angle) > 150) r.grip = -r.grip;      /* шаг через 180: маркер остаётся на месте */
    r.angle = a; return;
  }
  var zero = rulerZero(), q = projectOnLine(pivot, guideLine(g, null));
  var x = Math.round((q.x-zero.x)*100)/100 || 0, y = Math.round((q.y-zero.y)*100)/100 || 0;
  delete g.axis; delete g.pos; delete g.x; delete g.y; delete g.angle;
  if(a === 0){ g.axis = 'y'; g.pos = y; }
  else if(a === 90){ g.axis = 'x'; g.pos = x; }
  else { g.x = x; g.y = y; g.angle = a; }
}
/* введённое в окне: непонятное и прежнее ничего не меняют и шага отмены не пишут.
   repeat — удержанная клавиша: шаг уже записан первым нажатием */
function commitGuideAngle(g, ray, text, pivot, repeat){
  var t = String(text).trim().replace(',', '.'), n = Number(t);
  if(!t || !isFinite(n) || normAngle(n) === guideAngle(g, ray)) return false;
  if(!repeat) pushUndo(guideSnapshot());
  setGuideAngle(g, ray, n, pivot);
  render(false);
  return true;
}

/* ---------- перетаскивание ---------- */
/* шаг отмены появляется, только если что-то изменилось */
function pushGuideStep(before){
  if(JSON.stringify(JSON.parse(before).guides) !== JSON.stringify(paneGuides())) pushUndo(before);
}
function endGuideDrag(){
  guideTip = null;
  document.getElementById('hudDrag').textContent = '';
  render(false);
}
/* общий ход любого перетаскивания направляющих. from — экранная точка нажатия;
   drag(p, ev) двигает; drop(ev) по желанию; click() — нажали и отпустили на месте.
   slack 0 — тянут новую из линейки, щелчком это не считается */
function guideGesture(before, from, slack, drag, drop, click){
  var moved = !slack;
  return {
    move: function(ev){
      var p = overlayPoint(ev);
      if(!moved && Math.hypot(p.x-from.x, p.y-from.y) < slack) return;
      moved = true;
      drag(p, ev);
      drawOverlay();
    },
    end: function(ev){
      if(!moved){ endGuideDrag(); click(); return; }
      if(drop) drop(ev);
      pushGuideStep(before);
      endGuideDrag();
    },
    cancel: function(){
      /* в тот список, откуда снят: Escape может прийти, когда текущей стала другая половина */
      var was = JSON.parse(before);
      setGuideList(was.role, was.guides);
      guideSel = guideRay = null;
      endGuideDrag();
    }
  };
}
/* обычная идёт по своей оси, как всегда */
function dragPlain(g, p){
  var placed = placeGuide(g.axis, p);
  g.pos = placed.pos;
  guideTip = {x:p.x, y:p.y, text:guideText(g.pos), point:placed.point};
  guideReadout('GUIDE <b>'+guideTip.text+'</b>');
}
/* наклонная едет за курсором, не поворачиваясь; у букв встаёт так, чтобы пройти через точку */
function dragSlanted(g, start, from, p){
  var c = screenToCanvas(p.x, p.y), c0 = screenToCanvas(from.x, from.y), point = null;
  g.x = start.x + (Math.round(c.x-c0.x) || 0);
  g.y = start.y + (Math.round(c.y-c0.y) || 0);
  var o = stuckLetters();
  if(o){
    var along = projectOnLine(c, guideLine(g, null));
    point = letterPointNearLine(o.subs, o.warped, g.angle, along, 6*unitsPerPx());
    if(point){
      var q = projectOnLine(point, guideLine(g, null));
      g.x += point.x-q.x; g.y += point.y-q.y;
    }
  }
  guideTip = {x:p.x, y:p.y, text:guideText(g.angle)+'°', point:point};
  guideReadout('GUIDE <b>'+guideText(g.angle)+'°</b>');
}
/* отпустили на линейке — удалить: обычную на своей, наклонную на любой */
function droppedOnRuler(g, ev){
  var p = overlayPoint(ev);
  return g.axis ? p[g.axis] < RULER : (p.x < RULER || p.y < RULER);
}
function moveGuideSession(hit, ev){
  var g = hit.g, from = overlayPoint(ev), start = {x:g.x, y:g.y};
  selectGuide(g.id, null);
  return guideGesture(guideSnapshot(), from, 3,
    function(p){ if(g.axis) dragPlain(g, p); else dragSlanted(g, start, from, p); },
    function(e){ if(droppedOnRuler(g, e)) removeGuide(g.id); },
    function(){
      var pivot = projectOnLine(screenToCanvas(from.x, from.y), guideLine(g, null));
      openGuidePopup({gid:g.id, ray:null, pivot:{x:pivot.x, y:pivot.y}}, from);
    });
}
function startGuide(axis, ev){
  var before = guideSnapshot(), from = overlayPoint(ev);
  var g = {id:nextGuideId(), axis:axis, pos:placeGuide(axis, from).pos};
  paneGuides().push(g);
  selectGuide(g.id, null);
  return guideGesture(before, from, 0,
    function(p){ dragPlain(g, p); },
    function(e){ if(droppedOnRuler(g, e)) removeGuide(g.id); });
}

/* ---------- на холсте ---------- */
overlayTool(80, function(p){
  if(!S.rulers) return null;
  var hit = guideAt(p); if(!hit) return null;
  var g = hit.g;
  return {key:'guide-'+g.id+'-'+hit.ray,
          cursor: g.axis ? (g.axis==='y' ? 'ns-resize' : 'ew-resize') : (g.rays ? 'grab' : 'move'),
          start: function(ev){ return g.rays ? turnSession(g, hit.ray, ev, false) : moveGuideSession(hit, ev); }};
});
/* наклонную рисуем куском вокруг середины холста: её точка может быть очень далеко */
function guidePath(g, l, cw, ch){
  if(g.axis){
    var at = Math.round(guideScreen(g)) + 0.5;
    return g.axis==='y' ? 'M0 '+at+'H'+cw : 'M'+at+' 0V'+ch;
  }
  var s = screenLine(l), q = projectOnLine({x:cw/2, y:ch/2}, s), far = cw+ch;
  return 'M'+(q.x-s.dx*far).toFixed(2)+' '+(q.y-s.dy*far).toFixed(2)+
         'L'+(q.x+s.dx*far).toFixed(2)+' '+(q.y+s.dy*far).toFixed(2);
}
overlayLayer(50, function(grp){
  if(!S.rulers) return;
  pruneGuideSelection();
  var pal = chrome(), cw = svg.clientWidth, ch = svg.clientHeight;
  paneGuides().forEach(function(g){
    guideLines([g], rulerZero()).forEach(function(l){
      var sel = selectionHere() && g.id === guideSel && (guideRay === null || guideRay === l.ray);
      svgEl('path', {d:guidePath(g, l, cw, ch), stroke: sel ? pal.handle : pal.guide, 'stroke-width': 0.5,
                     fill:'none', 'data-guide':g.id}, grp);
    });
    if(g.rays) drawSetMarks(grp, g, pal);
  });
  if(!selectionHere()) return;                  /* подсказка идёт за тем, что тянут */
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
