/* Converging sets: guides that meet at one point, their markers and the Converge button. */
"use strict";

/* ---------- связки направляющих ---------- */
/* {id, x, y, rays:[{id, angle, grip}]}: grip — расстояние маркера от точки вдоль линии,
   со знаком (минус — по другую сторону точки) */
var GRIP_PX = 120;

function rayById(g, id){ return (g.rays || []).filter(function(r){ return r.id === id; })[0] || null; }
function setCenter(g){ var z = rulerZero(); return {x:z.x+g.x, y:z.y+g.y}; }
function addGuideSet(){
  if(typeof finishTyping === 'function') finishTyping();
  closeGuidePopup(true);
  pushUndo(guideSnapshot());
  if(!S.rulers){                               /* без линеек направляющих не видно */
    S.rulers = true;
    document.getElementById('rulers').checked = true;
  }
  var c = viewCenter(), z = rulerZero(), grip = GRIP_PX*unitsPerPx();
  var g = {id:nextGuideId(), x:Math.round(c.x-z.x) || 0, y:Math.round(c.y-z.y) || 0,
           rays:[{id:1, angle:20, grip:grip}, {id:2, angle:160, grip:grip}]};
  paneGuides().push(g);
  selectGuide(g.id, null);
  render(false);
}
/* насколько повернуть линию против часовой, чтобы лечь на следующую */
function gapAfter(g, ray){
  return g.rays.reduce(function(best, r){
    var d = wrapAngle(r.angle - ray.angle);
    return (d > 1e-9 && d < best) ? d : best;
  }, 180);
}
/* новая — посередине между выбранной и следующей; от точки — в самый широкий просвет */
function addRay(g, rayId){
  var base = rayId === null ? g.rays.reduce(function(a, b){ return gapAfter(g, b) > gapAfter(g, a) ? b : a; })
                            : rayById(g, rayId);
  var raw = base.angle + gapAfter(g, base)/2;
  var ray = {id: g.rays.reduce(function(m, r){ return Math.max(m, r.id); }, 0) + 1,
             angle: normAngle(raw), grip: raw >= 180 ? -base.grip : base.grip};
  g.rays.push(ray);
  return ray;
}
/* осталась одна линия — это уже не связка, а наклонная направляющая через ту же точку */
function removeRay(g, rayId){
  g.rays = g.rays.filter(function(r){ return r.id !== rayId; });
  guideRay = null;
  if(g.rays.length > 1) return;
  var a = g.rays[0].angle, x = g.x, y = g.y;
  delete g.rays;
  if(a === 0 || a === 90){
    delete g.x; delete g.y;
    g.axis = a ? 'x' : 'y'; g.pos = a ? x : y;
  } else g.angle = a;
}
/* наименьший угол до другой линии связки */
function rayGap(g, rayId){
  var ray = rayById(g, rayId);
  return g.rays.reduce(function(best, r){
    if(r === ray) return best;
    var d = wrapAngle(r.angle - ray.angle);
    return Math.min(best, d, 180-d);
  }, 180);
}

/* ---------- маркеры ---------- */
/* где нарисовать маркер (экран): на своём месте. Если оно за краем, а точка видна — дальше
   по своей стороне линии, насколько пускает экран (или по другой, когда на своей тесно);
   если не видна и точка — посередине видимой части. null — линии не видно */
function markerPoint(g, ray){
  var d = dirOf(ray.angle), c = setCenter(g);
  var at = canvasToScreen(c.x + d.x*ray.grip, c.y + d.y*ray.grip);
  var lo = {x:rulerInset()+10, y:rulerInset()+10}, hi = {x:svg.clientWidth-10, y:svg.clientHeight-10};
  if(at.x >= lo.x && at.x <= hi.x && at.y >= lo.y && at.y <= hi.y) return at;
  var p = canvasToScreen(c.x, c.y), t0 = -Infinity, t1 = Infinity;
  ['x','y'].forEach(function(k){
    if(Math.abs(d[k]) < 1e-9){ if(p[k] < lo[k] || p[k] > hi[k]) t1 = -Infinity; return; }
    var a = (lo[k]-p[k])/d[k], b = (hi[k]-p[k])/d[k];
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  });
  if(!(t0 <= t1)) return null;
  var t = (t0+t1)/2;
  if(t0 <= 0 && t1 >= 0){
    var reach = Math.hypot(at.x-p.x, at.y-p.y), side = ray.grip < 0 ? -1 : 1;
    function room(s){ return s > 0 ? t1 : -t0; }
    if(room(side) < 40 && room(-side) > room(side)) side = -side;
    t = side * Math.min(reach, Math.max(room(side)-30, room(side)/2));
  }
  return {x:p.x + d.x*t, y:p.y + d.y*t};
}
function setMarkAt(p){
  var list = paneGuides();
  for(var i=list.length-1;i>=0;i--){
    var g = list[i]; if(!g.rays) continue;
    var c = setCenter(g), s = canvasToScreen(c.x, c.y);
    if(Math.hypot(p.x-s.x, p.y-s.y) <= 8) return {g:g, ray:null};
    for(var j=g.rays.length-1;j>=0;j--){
      var m = markerPoint(g, g.rays[j]);
      if(m && Math.hypot(p.x-m.x, p.y-m.y) <= 8) return {g:g, ray:g.rays[j].id};
    }
  }
  return null;
}
function drawSetMarks(grp, g, pal){
  var c = setCenter(g), s = canvasToScreen(c.x, c.y), own = selectionHere() && g.id === guideSel;
  function color(ray){ return own && (guideRay === null || guideRay === ray) ? pal.handle : pal.guide; }
  g.rays.forEach(function(r){
    var m = markerPoint(g, r);
    if(m) svgEl('circle', {cx:m.x, cy:m.y, r:5, fill:pal.handleFill, stroke:color(r.id),
                           'stroke-width':1.5, 'data-marker':g.id+'-'+r.id}, grp);
  });
  svgEl('path', {d:'M'+s.x+' '+(s.y-7)+'L'+(s.x+7)+' '+s.y+'L'+s.x+' '+(s.y+7)+'L'+(s.x-7)+' '+s.y+'Z',
                 fill: own && guideRay === null ? pal.handle : pal.guide, 'data-meet':g.id}, grp);
}

/* ---------- поворот линии ---------- */
/* точка буквы под курсором важнее целых градусов; вершины кривых меряются поперёк линии */
function turnTo(c, center){
  var a = angleTo(center, c);
  if(!S.snap) return {angle:normAngle(a), point:null};
  var o = stuckLetters();
  var point = o ? nearestPoint(c, letterPointsAt(o.subs, o.warped, a), 6*unitsPerPx()) : null;
  if(point && Math.hypot(point.x-center.x, point.y-center.y) > unitsPerPx())
    return {angle:angleTo(center, point), point:point};      /* без округления: линия идёт ровно через точку */
  return {angle:normAngle(Math.round(a)), point:null};
}
/* byMarker — тянут за маркер, и он идёт за курсором; за саму линию — остаётся на своём расстоянии */
function turnSession(g, rayId, ev, byMarker){
  var ray = rayById(g, rayId), from = overlayPoint(ev);
  selectGuide(g.id, rayId);
  return guideGesture(guideSnapshot(), from, 3, function(p){
    var c = screenToCanvas(p.x, p.y), center = setCenter(g);
    if(Math.hypot(c.x-center.x, c.y-center.y) < unitsPerPx()) return;   /* в самой точке угла нет */
    var was = dirOf(ray.angle), to = turnTo(c, center), d = dirOf(to.angle);
    ray.angle = to.angle;
    if(byMarker){
      var t = (c.x-center.x)*d.x + (c.y-center.y)*d.y;
      ray.grip = (t < 0 ? -1 : 1) * Math.max(Math.abs(t), 20*unitsPerPx());
    } else if(was.x*d.x + was.y*d.y < 0) ray.grip = -ray.grip;
    guideTip = {x:p.x, y:p.y, text:guideText(ray.angle)+'°', point:to.point};
    guideReadout('LINE <b>'+guideText(ray.angle)+'°</b>&nbsp;&nbsp; TO NEXT <b>'+guideText(rayGap(g, rayId))+'°</b>');
  }, null, function(){
    openGuidePopup({gid:g.id, ray:rayId, pivot:null}, from);
  });
}

/* ---------- перенос точки ---------- */
/* куда встаёт общая точка: на точку буквы, иначе на пересечение других направляющих,
   иначе на одну из них, иначе на целый px */
function placeMeet(g, target){
  var zero = rulerZero();
  var free = {x:zero.x + (Math.round(target.x-zero.x) || 0), y:zero.y + (Math.round(target.y-zero.y) || 0)};
  if(!S.snap) return {at:free, point:null};
  var tol = 6*unitsPerPx();
  var o = stuckLetters();
  var letters = o ? letterPoints(o.subs, o.warped, 'x').concat(letterPoints(o.subs, o.warped, 'y')) : [];
  var letter = nearestPoint(target, letters, tol);
  if(letter) return {at:letter, point:letter};
  var lines = guideLines(paneGuides().filter(function(other){ return other !== g; }), zero);
  var cross = nearestPoint(target, crossings(lines), tol);
  if(cross) return {at:cross, point:cross};
  if(shiftToLines([target], lines, tol, {x:true, y:true})){
    var s = shiftToLines([free], lines, 2*tol, {x:true, y:true});
    if(s) return {at:{x:free.x+s.dx, y:free.y+s.dy}, point:null};
  }
  return {at:free, point:null};
}
function pointSession(g, ev){
  var from = overlayPoint(ev), start = setCenter(g);
  selectGuide(g.id, null);
  return guideGesture(guideSnapshot(), from, 3, function(p){
    var c = screenToCanvas(p.x, p.y), c0 = screenToCanvas(from.x, from.y), zero = rulerZero();
    var placed = placeMeet(g, {x:start.x+c.x-c0.x, y:start.y+c.y-c0.y});
    g.x = placed.at.x-zero.x; g.y = placed.at.y-zero.y;
    guideTip = {x:p.x, y:p.y, text:guideText(g.x)+', '+guideText(g.y), point:placed.point};
    guideReadout('POINT OF GUIDES <b>'+guideTip.text+'</b>');
  }, null, function(){
    openGuidePopup({gid:g.id, ray:null, pivot:null}, from);
  });
}

overlayTool(82, function(p){
  if(!S.rulers) return null;
  var hit = setMarkAt(p); if(!hit) return null;
  return {key:'set-'+hit.g.id+'-'+hit.ray, cursor: hit.ray === null ? 'move' : 'grab',
          start: function(ev){ return hit.ray === null ? pointSession(hit.g, ev) : turnSession(hit.g, hit.ray, ev, true); }};
});
document.getElementById('btnConverge').addEventListener('click', addGuideSet);
