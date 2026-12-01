/* Top and left rulers, their zero point, and fitting the view around them. */
"use strict";

/* ---------- линейки ---------- */
var RULER = 20;
function rulerInset(){ return S.rulers ? RULER : 0; }

/* шаг подписей из ряда 1, 2, 5 × 10ⁿ: не чаще чем раз в minPx экранных пикселей */
function rulerStep(pxPerUnit, minPx){
  var raw = (minPx||60)/pxPerUnit;
  if(raw <= 1) return 1;
  var base = Math.pow(10, Math.floor(Math.log10(raw)));
  var mult = [1,2,5,10].filter(function(m){ return m*base >= raw - 1e-9; })[0];
  return mult*base;
}
/* ноль: по Y — базовая линия опорной строки, по X — центр рамки. Берётся по
   неискажённой раскладке, поэтому точки искажения его не двигают */
var ZERO = {x:0, y:0};
function rulerZero(){
  if(typeof geo !== 'undefined' && geo.bb) ZERO = {x:geo.bb.x + geo.bb.w/2, y:0};
  return ZERO;
}

/* вид, в котором содержимое стоит по центру области, свободной от линеек */
function fitViewBox(b, cw, ch, inset){
  var w=Math.max(b.maxX-b.minX,1), h=Math.max(b.maxY-b.minY,1), pad=Math.max(w,h)*0.09+20;
  var aw=Math.max(cw-inset,1), ah=Math.max(ch-inset,1), ar=aw/ah;
  var vw=w+pad*2, vh=h+pad*2;
  if(vw/vh < ar) vw = vh*ar; else vh = vw/ar;
  var k = aw/vw;                               /* экранных пикселей в единице */
  return {x:(b.minX+b.maxX)/2 - vw/2 - inset/k, y:(b.minY+b.maxY)/2 - vh/2 - inset/k, w:cw/k, h:ch/k};
}
function viewCenter(){
  var half = rulerInset()/2 * view.w/Math.max(svg.clientWidth,1);
  return {x:view.x+view.w/2+half, y:view.y+view.h/2+half};
}

function drawRuler(g, horizontal, length, pal){
  var m = screenMap(), z = rulerZero();
  var origin = horizontal ? z.x*m.k+m.x : z.y*m.k+m.y;       /* ноль на экране */
  var step = rulerStep(m.k), parts = step >= 5 ? 5 : (step >= 2 ? 2 : 1), minor = step/parts;
  var d = '';
  for(var n=Math.ceil((RULER-origin)/m.k/minor); origin+n*minor*m.k <= length; n++){
    var at = Math.round(origin + n*minor*m.k) + 0.5, major = (n % parts === 0);
    var from = major ? 0 : RULER-5;
    d += horizontal ? 'M'+at+' '+from+'V'+RULER : 'M'+from+' '+at+'H'+RULER;
    if(!major) continue;
    var t = svgEl('text', {fill:pal.rulerText, 'font-size':11, 'font-weight':600,
      transform: horizontal ? 'translate('+(at+3)+' 11)' : 'translate(11 '+(at-3)+') rotate(-90)'}, g);
    t.textContent = Math.round(n*minor) || 0;
  }
  svgEl('path', {d:d, stroke:pal.rulerLine, 'stroke-width':1, fill:'none'}, g);
}
overlayLayer(100, function(g){
  if(!S.rulers) return;
  var pal = chrome(), cw = svg.clientWidth, ch = svg.clientHeight;
  svgEl('rect', {x:0, y:0, width:cw, height:RULER, fill:pal.rulerBg}, g);
  svgEl('rect', {x:0, y:0, width:RULER, height:ch, fill:pal.rulerBg}, g);
  drawRuler(g, true, cw, pal);
  drawRuler(g, false, ch, pal);
  svgEl('rect', {x:0, y:0, width:RULER, height:RULER, fill:pal.rulerBg}, g);
  svgEl('path', {d:'M0 '+(RULER+0.5)+'H'+cw+'M'+(RULER+0.5)+' 0V'+ch, stroke:pal.rulerLine, fill:'none'}, g);
});
/* нажатие на линейку не двигает холст */
overlayTool(100, function(p){
  if(!S.rulers || (p.x >= RULER && p.y >= RULER)) return null;
  var corner = p.x < RULER && p.y < RULER;
  var axis = p.y < RULER ? 'y' : 'x';          /* из верхней тянется горизонтальная */
  return {key:'ruler-'+(corner?'c':axis), cursor: corner ? 'default' : (axis==='y' ? 'ns-resize' : 'ew-resize'),
          start:function(ev){ return corner ? null : startGuide(axis, ev); }};
});
