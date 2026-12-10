/* Dragging envelope points, snapping to whole degrees, manual kerning. */
"use strict";

/* рёбра, прилегающие к углу: горизонтальное слева направо, вертикальное сверху вниз */
var EDGES = {
  c00:{h:['c00','c10'], v:['c00','c01']},
  c10:{h:['c00','c10'], v:['c10','c11']},
  c11:{h:['c01','c11'], v:['c10','c11']},
  c01:{h:['c01','c11'], v:['c00','c01']}
};
/* прилипание: только целые градусы */
function quantAngle(a){
  return Math.round(a);
}
/* ставим угол так, чтобы оба прилегающих ребра имели целые углы:
   пересечение двух прямых, проведённых от неподвижных концов рёбер */
function snapCorner(key, nu, nv){
  var bb=envelope().box, e=EDGES[key];
  var Px=bb.x+nu*bb.w, Py=bb.y+nv*bb.h;
  var Aw = hPos(e.h[0]===key ? e.h[1] : e.h[0]);   // неподвижный конец гориз. ребра
  var Bw = hPos(e.v[0]===key ? e.v[1] : e.v[0]);   // неподвижный конец верт. ребра
  // текущие углы рёбер от неподвижных концов к точке
  var hAng = -Math.atan2(Py-Aw[1], Px-Aw[0])*180/Math.PI;
  var vAng =  Math.atan2(Px-Bw[0], Py-Bw[1])*180/Math.PI;
  if(e.h[0]===key) hAng = -Math.atan2(Aw[1]-Py, Aw[0]-Px)*180/Math.PI;
  if(e.v[0]===key) vAng =  Math.atan2(Bw[0]-Px, Bw[1]-Py)*180/Math.PI;
  var h = quantAngle(hAng), v = quantAngle(vAng);
  // пересечение двух лучей под целыми углами
  var hr=-h*Math.PI/180, vr=v*Math.PI/180;
  var dh=[Math.cos(hr), Math.sin(hr)], dv=[Math.sin(vr), Math.cos(vr)];
  var den = dv[0]*dh[1] - dh[0]*dv[1];
  if(Math.abs(den) < 1e-6) return [nu,nv];
  var t = (dv[0]*(Bw[1]-Aw[1]) - (Bw[0]-Aw[0])*dv[1]) / den;
  var qx = Aw[0] + t*dh[0], qy = Aw[1] + t*dh[1];
  if(!isFinite(qx) || !isFinite(qy)) return [nu,nv];
  if(Math.hypot(qx-Px, qy-Py) > 0.5*Math.max(bb.w,bb.h)) return [nu,nv];
  return [(qx-bb.x)/bb.w, (qy-bb.y)/bb.h];
}

function cornerAngles(key){
  var e=EDGES[key], a=hPos(e.h[0]), b=hPos(e.h[1]), c=hPos(e.v[0]), d=hPos(e.v[1]);
  return {
    h: -Math.atan2(b[1]-a[1], b[0]-a[0])*180/Math.PI,   // вверх вправо — плюс
    v:  Math.atan2(d[0]-c[0], d[1]-c[1])*180/Math.PI    // завал вправо — плюс
  };
}

/* ---------- перетаскивание точек ---------- */
var drag = {key:null};
function toSvg(ev){
  var pt = svg.createSVGPoint(); pt.x=ev.clientX; pt.y=ev.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
var pan = {on:false, x:0, y:0, vx:0, vy:0};
/* нажатие рядом с точкой искажения: точка берёт его, если рядом нет маркера размера */
function pointOwnsPress(ev, key){
  if(!key) return false;
  var p = overlayPoint(ev), h = hPos(key), s = canvasToScreen(h[0], h[1]);
  var cands = [{kind:'point', d:Math.hypot(s.x-p.x, s.y-p.y)}], n = nearestSizeCorner(p);
  if(n) cands.push({kind:'size', d:n.d});
  return pickMarker(cands) === 0;
}
canvasOn('pointerdown', function(ev){
  var key = ev.target.getAttribute && ev.target.getAttribute('data-key');
  if(key && !pointOwnsPress(ev, key)) key = null;       /* маркер размера рядом важнее */
  /* порядок: линейки, точки искажения, остальные инструменты слоя, кернинг, сдвиг холста */
  /* средняя кнопка, пробел и инструмент Hand двигают холст откуда угодно, кроме линеек */
  if(ev.button === 1 || (panHeld() && !ev.button)){
    if(!overlayPointerDown(ev, 100)){ ev.preventDefault(); startPan(ev); }
    return;
  }
  if(ev.button) return;
  deselectGuide();                      /* нажатие на направляющую выделит её снова */
  if(overlayPointerDown(ev, key ? 100 : 0)) return;
  if(S.kernMode && !key && textHere() && layerFocused()){
    var hit = glyphAt(bentCanvas() ? flatCanvas(overlayPoint(ev)) : toSvg(ev));
    if(hit){
      kernSel = {li:hit.li, j:hit.j};
      kernDrag = {startX:ev.clientX, step:undoSnapshot(),     /* шаг появится с первой переменой */
                  base:(S.lines[hit.li].kern && S.lines[hit.li].kern[hit.j]) || 0};
      svg.setPointerCapture(ev.pointerId);
      render();
      return;
    }
    if(kernSel){ kernSel = null; render(); }   /* мимо стыка — снять выбор и двигать холст */
  }
  if(!key){
    startMarquee(ev);
    return;
  }
  var env0 = envelope(), at = env0.h[key];
  drag.step = pointStep();               /* шаг появится с первой переменой: щелчок историю не тратит */
  /* drag.start — видимое место точки: замки осей держат направления экрана */
  drag.key=key; drag.start=skewUV(env0.skew, env0.box, at[0], at[1]); drag.axis=null;
  svg.setPointerCapture(ev.pointerId);
  document.getElementById('hudDrag').innerHTML = 'Point <b>'+key.toUpperCase()+'</b>';
  redrawPoints();
});
function startPan(ev){
  pan.on=true; pan.x=ev.clientX; pan.y=ev.clientY; pan.vx=view.x; pan.vy=view.y;
  svg.setPointerCapture(ev.pointerId);
  document.querySelector('.stage').classList.add('panning');
}
/* шаг отмены точки — той огибающей, чью точку взяли */
function blockPoints(){ var o = bendOwner(); return !!(o && o.block); }
function pointStep(){ return blockPoints() ? bendSnapshot() : undoSnapshot(); }
function pushPointStep(){ pushUndo(pointStep()); }
/* отложенный при нажатии шаг записывается, когда что-то и правда меняется */
function commitStep(held){
  if(!held.step) return;
  pushUndo(held.step); held.step = null;
}
/* точки блока не меняют раскладку: слои берутся готовыми */
function redrawPoints(){ render(!blockPoints()); }
/* направляющая главнее целых градусов. at — точка после них, free — до; обе в долях рамки.
   Без замка меряем от курсора, с замком — от самой точки: она идёт по свободному направлению,
   пока не встретит линию, а запертая координата не меняется */
function guidedPoint(p, at, free, axis){
  var bb = envelope().box, from = axis ? {x:bb.x+free[0]*bb.w, y:bb.y+free[1]*bb.h} : p;
  var gs = snapToGuides(from, paneGuides(), rulerZero(), 6*unitsPerPx(),
                        {x: axis!=='VERTICAL', y: axis!=='HORIZONTAL'});
  if(!gs.sx && !gs.sy) return at;
  var out = axis ? [axis==='VERTICAL' ? free[0] : at[0], axis==='HORIZONTAL' ? free[1] : at[1]] : [at[0], at[1]];
  if(gs.sx) out[0] = (gs.x-bb.x)/bb.w;
  if(gs.sy) out[1] = (gs.y-bb.y)/bb.h;
  return out;
}
var kernDrag = null;
/* ближайший стык между буквами под точкой холста */
function glyphAt(p){
  if(!geo.bb) return null;
  var bb=geo.bb, best=null;
  for(var i=0;i<GLYPH_HIT.length;i++){
    var g=GLYPH_HIT[i];
    if(g.last) continue;   // нет стыка после последней буквы ряда
    var cy=(g.yTop+g.yBot)/2;
    var q=warpUV((g.gapX-bb.x)/bb.w,(cy-bb.y)/bb.h);
    var wx=bb.x+q[0]*bb.w, wy=bb.y+q[1]*bb.h;
    var d=Math.hypot(p.x-wx, p.y-wy);
    if(best===null || d<best.d) best={d:d, g:g};
  }
  if(best && best.d < geo.bb.h*0.6) return best.g;
  return null;
}
/* точка под курсором крупнее и закрашена; сама перерисовка холста не нужна */
var pointHover = null;
function hoverPoint(key){
  if(key === pointHover) return;
  var k = unitsPerPx();
  [[pointHover, 'rest'], [key, 'hover']].forEach(function(it){
    var el = it[0] && it[0] !== drag.key && svg.querySelector('[data-vis="'+it[0]+'"]');
    if(el) applyPointStyle(el, it[1], k);
  });
  pointHover = key;
}
canvasOn('pointermove', function(ev){
  if(overlayPointerMove(ev, !!(drag.key || pan.on || kernDrag))) return;
  if(kernDrag && kernSel){
    var ln = S.lines[kernSel.li];
    if(!ln.kern) ln.kern = {};
    var dpx = (ev.clientX - kernDrag.startX) * unitsPerPx();
    var size = S.size*(ln.scale/100);
    var val = kernDrag.base + dpx/size*100;      // сдвиг в % от кегля строки
    val = Math.round(val*10)/10;
    if(val !== kernDrag.base) commitStep(kernDrag);
    ln.kern[kernSel.j] = val;
    render();
    return;
  }
  if(pan.on){
    var u = unitsPerPx();
    view.x = pan.vx - (ev.clientX-pan.x)*u;
    view.y = pan.vy - (ev.clientY-pan.y)*u;
    render(false);
    return;
  }
  var env = envelope();
  if(!drag.key || !env.box) return;
  var h = pointTarget(toSvg(ev), ev.shiftKey);
  document.getElementById('hudDrag').innerHTML =
    'Point <b>'+drag.key.toUpperCase()+'</b>' + (drag.axisName ? '&nbsp;&nbsp; Axis <b>'+drag.axisName+'</b>' : '');
  if(h[0] !== env.h[drag.key][0] || h[1] !== env.h[drag.key][1]) commitStep(drag);
  env.h[drag.key] = h;
  document.getElementById('hudDrag').innerHTML +=
    '&nbsp;&nbsp; H <b>'+cornerAngles(drag.key).h.toFixed(0)+'°</b>&nbsp;&nbsp; V <b>'+cornerAngles(drag.key).v.toFixed(0)+'°</b>';
  redrawPoints();
});
/* куда записать взятую точку, когда указатель в p. Замки и прилипание считают по видимому,
   ответ — место под наклоном, в долях рамки */
function pointTarget(p, shift){
  var env = envelope(), bb = env.box;
  var nu = (p.x-bb.x)/bb.w, nv=(p.y-bb.y)/bb.h, axis='';
  if(S.vlock && drag.start){
    nu = drag.start[0]; axis='VERTICAL';       // vertical lock
  } else if(shift && drag.start){
    /* ось выбирается один раз за перетаскивание и дальше не переключается */
    var mx = Math.abs(nu-drag.start[0])*bb.w, my = Math.abs(nv-drag.start[1])*bb.h;
    if(!drag.axis && Math.max(mx,my) > 3*unitsPerPx()) drag.axis = mx>=my ? 'h' : 'v';
    if(drag.axis==='h'){ nv=drag.start[1]; axis='HORIZONTAL'; }
    else if(drag.axis==='v'){ nu=drag.start[0]; axis='VERTICAL'; }
  } else {
    drag.axis = null;
  }
  var free = [nu, nv];
  if(S.snap){ var q=snapCorner(drag.key, nu, nv); nu=q[0]; nv=q[1]; }
  if(S.snap && S.rulers){ var held = guidedPoint(p, [nu,nv], free, axis); nu=held[0]; nv=held[1]; }
  drag.axisName = axis;
  return unskewUV(env.skew, bb, nu, nv);
}
function endDrag(ev){
  if(ev.type==='pointercancel') overlayCancel(); else if(overlayPointerUp(ev)) return;
  if(kernDrag){ kernDrag=null; render(); }      /* пока тянули, кривых не подбирали */
  if(pan.on){
    pan.on=false; document.querySelector('.stage').classList.remove('panning');
  }
  if(!drag.key) return;
  drag.key=null; drag.start=null; drag.axis=null; document.getElementById('hudDrag').textContent='';
  redrawPoints();
}
canvasOn('pointerup', endDrag);
canvasOn('pointercancel', endDrag);
canvasOn('dblclick', function(ev){
  var key = ev.target.getAttribute && ev.target.getAttribute('data-key');
  if(!key){
    if(textHere() && typingDoubleClick(overlayPoint(ev))) return;
    fitView(); render(false); return;
  }
  var at = envelope().h[key], home = defaultHandles()[key];
  if(Math.hypot(at[0]-home[0], at[1]-home[1]) < 1e-9) return;
  pushPointStep(); envelope().h[key] = home; redrawPoints();
});
