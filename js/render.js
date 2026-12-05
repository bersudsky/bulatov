/* Recompute geometry and draw the canvas: outline, kerning cursor, envelope points. */
"use strict";

/* ---------- рендер ---------- */
var geo = {subs:[], bb:null, warped:[], d:'', pts:0};
var PREV = null;
var roughTyping = false;                 /* набирают без пауз: кривые подождут */

/* что-то тянут или набирают: контуры рисуются ломаной, кривые подбираются после */
function gesturing(){
  return !!(drag && drag.key) || (typeof pan !== 'undefined' && pan.on) ||
         (typeof kernDrag !== 'undefined' && !!kernDrag) || roughTyping || isInteracting();
}

function recompute(){
  /* участники блока встают на места до раскладки */
  if(typeof settleBlocks === 'function' && !AWAY) settleBlocks();
  updateMatrix();
  if(!font){ geo={subs:[],bb:null,warped:[],d:'',pts:0}; return; }
  var subs = flatten(buildPath());
  var minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9, pts=0;
  subs.forEach(function(sp){ sp.pts.forEach(function(p){
    pts++;
    if(p[0]<minX)minX=p[0]; if(p[0]>maxX)maxX=p[0];
    if(p[1]<minY)minY=p[1]; if(p[1]>maxY)maxY=p[1];
  });});
  if(pts===0){ geo={subs:[],bb:null,warped:[],d:'',pts:0}; return; }
  if(S.box==='metrics'){
    var M = metricExtents();
    if(M && (M.bottom - M.top) > 1){ minY = M.top; maxY = M.bottom; }
  }
  var bb={x:minX,y:minY,w:Math.max(maxX-minX,1),h:Math.max(maxY-minY,1)};
  /* точки хранятся в долях рамки: при изменении её размеров (число строк,
     высота строк, кегль) тот же сдвиг даёт другой угол. Пересчитываем сдвиги,
     чтобы углы рёбер оставались прежними */
  var refit = refitHandles(S.h, PREV, bb);
  if(refit !== S.h){ S.h = refit; updateMatrix(); }
  PREV = {w:bb.w, h:bb.h};
  var warped = subs.map(function(sp){
    return sp.pts.map(function(p){
      var q = ownWarpUV((p[0]-bb.x)/bb.w, (p[1]-bb.y)/bb.h, bb);
      return [bb.x + q[0]*bb.w, bb.y + q[1]*bb.h];
    });
  });
  var d = polyPath(warped);
  geo = {subs:subs, bb:bb, warped:warped, d:d, pts:pts};
  if(!gesturing()){ var cd = curvePathData(QUALITY*2); if(cd) geo.d = cd; }
  showCounts();
}
/* те же углы рёбер в рамке to: точки записаны в долях рамки from. Без перемены размеров —
   тот же самый объект */
function refitHandles(h, from, to){
  if(!from || (Math.abs(from.w-to.w)<=0.01 && Math.abs(from.h-to.h)<=0.01)) return h;
  var kx = (from.w/to.w)*(to.h/from.h), ky = (from.h/to.h)*(to.w/from.w);
  if(!isFinite(kx) || !isFinite(ky)) return h;
  var df = defaultHandles(), out = {};
  KEYS.forEach(function(key){
    out[key] = [df[key][0] + (h[key][0]-df[key][0])*kx, df[key][1] + (h[key][1]-df[key][1])*ky];
  });
  return out;
}
function showCounts(){
  document.getElementById('hudPts').textContent = geo.pts;
  document.getElementById('hudSub').textContent = geo.warped.length;
}

/* где точка видна: сохранённое место, пропущенное через наклон */
function hPos(k){
  var e=envelope(), bb=e.box, q=skewUV(e.skew, bb, e.h[k][0], e.h[k][1]);
  return [bb.x + q[0]*bb.w, bb.y + q[1]*bb.h];
}

/* тот же центр и тот же масштаб на холсте другого размера */
function resizedView(v, fromW, fromH, toW, toH){
  var u = Math.max(v.w/fromW, v.h/fromH);
  return {x:v.x + v.w/2 - toW*u/2, y:v.y + v.h/2 - toH*u/2, w:toW*u, h:toH*u};
}
/* вид помнит, для какого размера холста посчитан; только что вписанный этого ещё не знает */
function keepView(){
  var w = svg.clientWidth, h = svg.clientHeight, was = view.px;
  if(!w || !h) return;
  if(was && (was.w !== w || was.h !== h)){
    var to = resizedView(view, was.w, was.h, w, h);
    view.x = to.x; view.y = to.y; view.w = to.w; view.h = to.h;
  }
  view.px = {w:w, h:h};
}
function render(recalc){
  var moved = followSelection();
  applyPanes();
  eachPane(keepView);
  if(recalc!==false) recompute(); else updateMatrix();
  var empty = document.getElementById('empty');
  /* пока на холсте набирают, стёртый текст — не повод просить шрифт */
  var typingNow = typeof typing !== 'undefined' && typing;
  var shapes = font ? visibleShapes() : [];
  empty.style.display = (font && (shapes.length || typingNow)) ? 'none' : 'flex';
  var stage = document.querySelector('.stage');
  var pal = chrome();
  stage.style.background = S.bg;
  stage.classList.toggle('light', pal.light);
  stage.classList.toggle('kern', S.kernMode);
  stage.classList.toggle('rulers', S.rulers);
  scheduleSave();
  settleBends(shapes);                     /* и слой над холстом рисуется по нынешним рамкам */
  if(moved) withPane('main', fitView);     /* в редакторе другой предмет или он закрылся */
  drawOverlay();
  if(typeof buildLayerRows === 'function') buildLayerRows();
  eachPane(function(){ drawPane(shapes, pal); });
}
/* один холст: flat — плоские фигуры видимых слоёв, половина берёт из них своё и гнёт */
function drawPane(flat, pal){
  var shapes = paneShapes(flat, gesturing());
  svg.innerHTML = '';
  updateZoomLabel();
  svg.setAttribute('viewBox', view.x+' '+view.y+' '+view.w+' '+view.h);
  if(!shapes.length) return;
  var k = view.w / Math.max(svg.clientWidth,1);   // единиц viewBox на пиксель

  /* буквы и контур не ловят указатель: нажатие приходит на сам холст, и перерисовка
     между двумя щелчками не отнимает у браузера двойной */
  var letters = svgEl('g', {'pointer-events':'none'});
  shapes.forEach(function(s){
    svgEl('path', {d:s.d, fill:s.ink, 'fill-rule':'nonzero', 'data-layer':s.uid}, letters);
  });
  svg.appendChild(letters);
  if(!textHere() || !layerFocused()){ /* кернинг принадлежит плоской стороне и выделенному слою */ }
  else if(S.kernMode && kernSel){
    var gh=null;
    for(var gi=0;gi<GLYPH_HIT.length;gi++){
      if(GLYPH_HIT[gi].li===kernSel.li && GLYPH_HIT[gi].j===kernSel.j){ gh=GLYPH_HIT[gi]; break; }
    }
    if(gh){
      var bb2=geo.bb;
      var q0=warpUV((gh.gapX-bb2.x)/bb2.w,(gh.yTop-bb2.y)/bb2.h);
      var q1=warpUV((gh.gapX-bb2.x)/bb2.w,(gh.yBot-bb2.y)/bb2.h);
      var a=shownPoint({x:bb2.x+q0[0]*bb2.w, y:bb2.y+q0[1]*bb2.h});
      var z=shownPoint({x:bb2.x+q1[0]*bb2.w, y:bb2.y+q1[1]*bb2.h});
      var cur=document.createElementNS(NS,'line');
      cur.setAttribute('x1',a.x.toFixed(1));
      cur.setAttribute('y1',a.y.toFixed(1));
      cur.setAttribute('x2',z.x.toFixed(1));
      cur.setAttribute('y2',z.y.toFixed(1));
      cur.setAttribute('stroke','#2545f5');
      cur.setAttribute('stroke-width', 2.5*(view.w/Math.max(svg.clientWidth,1)));
      svg.appendChild(cur);
      var kv=(S.lines[kernSel.li].kern && S.lines[kernSel.li].kern[kernSel.j])||0;
      document.getElementById('hudDrag').innerHTML =
        'KERNING <b>'+(kv>0?'+':'')+kv.toFixed(1)+'%</b>';
    }
  } else if(S.kernMode){
    document.getElementById('hudDrag').textContent='';
  }

  if(!S.mesh || !pointsHere()) return;
  var env = envelope();                            /* дальше — служебное той огибающей, что под рукой */
  if(!env.box) return;

  svg.appendChild(svgEl('path', {d:framePath(env.box), fill:'none', stroke:pal.frame,
                                 'stroke-width':1*k, 'data-frame':'', 'pointer-events':'none'}));
  // точки
  var hg = document.createElementNS(NS,'g');
  KEYS.forEach(function(key){
    var p=hPos(key), e=document.createElementNS(NS,'rect');
    e.setAttribute('x',p[0]-5*k); e.setAttribute('y',p[1]-5*k);
    e.setAttribute('width',10*k); e.setAttribute('height',10*k);
    e.setAttribute('fill', key===drag.key ? '#ff3b15' : '#2545f5');
    e.setAttribute('stroke', key===drag.key ? '#ff3b15' : '#2545f5');
    e.setAttribute('stroke-width', 1.5*k);
    e.setAttribute('data-key', key);
    e.style.cursor='grab';
    hg.appendChild(e);
  });
  svg.appendChild(hg);

  if(drag.key){
    var A = cornerAngles(drag.key), p0 = hPos(drag.key);
    var right = env.h[drag.key][0] > 0.5, below = env.h[drag.key][1] > 0.5;
    var lab = document.createElementNS(NS,'g');
    lab.setAttribute('fill','#ff3b15');
    lab.setAttribute('stroke','none');
    ['horiz '+A.h.toFixed(0)+'°', 'vert '+A.v.toFixed(0)+'°'].forEach(function(t,i){
      var e=document.createElementNS(NS,'text');
      e.setAttribute('x', p0[0] + (right?-14:14)*k);
      e.setAttribute('y', p0[1] + (below ? 20+i*15 : -22+i*15)*k);
      e.setAttribute('text-anchor', right?'end':'start');
      e.setAttribute('font-size', 13*k);
      e.setAttribute('font-family','ui-monospace,Menlo,monospace');
      e.textContent = t;
      lab.appendChild(e);
    });
    svg.appendChild(lab);
  }
}

/* граница всей области: четыре ребра огибающей по кругу */
function framePath(bb){
  var e = envelope(), N = 40, d = '', i;
  function to(u, v){
    var q = e.warp(u, v);
    d += (d?'L':'M') + (bb.x+q[0]*bb.w).toFixed(2) + ' ' + (bb.y+q[1]*bb.h).toFixed(2);
  }
  for(i=0;i<N;i++) to(i/N, 0);
  for(i=0;i<N;i++) to(1, i/N);
  for(i=0;i<N;i++) to(1-i/N, 1);
  for(i=0;i<=N;i++) to(0, 1-i/N);
  return d+'Z';
}

/* габариты искажённой рамки: границы огибающей, без учёта чернил */
function frameBounds(){
  if(!geo.bb) return null;
  var bb=geo.bb, nx=1e9, ny=1e9, xx=-1e9, xy=-1e9;
  function add(u,v){
    var q=ownWarpUV(u,v), px=bb.x+q[0]*bb.w, py=bb.y+q[1]*bb.h;
    if(px<nx)nx=px; if(px>xx)xx=px; if(py<ny)ny=py; if(py>xy)xy=py;
  }
  for(var i=0;i<=32;i++){ var t=i/32; add(t,0); add(t,1); add(0,t); add(1,t); }
  return {x:nx, y:ny, w:Math.max(xx-nx,1), h:Math.max(xy-ny,1)};
}
/* ---------- вписать ---------- */
/* после правки: сначала пересчитать геометрию, потом вписать — иначе вид отстаёт на шаг */
function refit(){ applyPanes(); recompute(); eachPane(fitView); render(false); }
/* после правки вид остаётся где был: вписывается только то, что ещё ни разу не вписывали */
var FITTED = false;
function settle(){ if(FITTED) render(); else refit(); }
function fitView(){
  if(!geo.bb) recompute();
  var flat = visibleShapes();
  settleBends(flat);
  var shapes = paneShapes(flat, false);
  if(!shapes.length) return;
  var minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
  shapes.forEach(function(s){ s.warped.forEach(function(sp){sp.forEach(function(p){
    if(p[0]<minX)minX=p[0]; if(p[0]>maxX)maxX=p[0];
    if(p[1]<minY)minY=p[1]; if(p[1]>maxY)maxY=p[1];
  });});});
  if(S.mesh && pointsHere() && envelope().box) KEYS.forEach(function(key){
    var p=hPos(key);
    if(p[0]<minX)minX=p[0]; if(p[0]>maxX)maxX=p[0];
    if(p[1]<minY)minY=p[1]; if(p[1]>maxY)maxY=p[1];
  });
  FITTED = true;
  view = fitViewBox({minX:minX, minY:minY, maxX:maxX, maxY:maxY},
                    svg.clientWidth||1000, svg.clientHeight||600, rulerInset());
}
