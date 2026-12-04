/* Shared state: settings object S, defaults, the canvas view. */
"use strict";

var svg = document.getElementById('svg');
var NS = 'http://www.w3.org/2000/svg';
var font = null;

/* ---------- состояние ---------- */
var KEYS = ['c00','c10','c11','c01'];
function defaultHandles(){
  return {c00:[0,0], c10:[1,0], c11:[1,1], c01:[0,1]};
}
/* наклон в градусах: x — стойки от вертикали (плюс вправо), y — базовая от горизонтали (плюс вверх) */
function noSkew(){ return {x:0, y:0}; }
var S = {
  size:180, track:0, softLead:120, align:'center', kern:true,
  lines:[{text:'TYPE WARP', scale:100, vscale:100, align:null, gap:100, space:120, track:0}],
  main:0,
  x:0, y:0,                     /* где стоит выбранный слой */
  stack:false,                  /* выбранный слой в блоке: место даёт блок, форма прямая */
  layers:[], layer:'',          /* записи слоёв от заднего к переднему и выбранный */
  vscaleAll:100,
  h:defaultHandles(), skew:noSkew(), mode:'persp', box:'metrics', capBox:true, snap:true, vlock:false, kernMode:false, expFrame:true,
  mesh:true, guides:false, rulers:true, rulerGuides:[], bg:'#16161a', ink:'#f4f3ef', remember:true,
  /* блок слоёв: gap — просвет между буквами соседей, x — линия выключки, top — верх */
  block:{gap:20, align:'center', x:0, top:0},
  /* плоскость: одна огибающая на всю композицию. on — она есть, open — открыт плоский
     редактор; guides — направляющие плоской части, split — доля ширины под неё */
  plane:{on:false, open:true, h:defaultHandles(), skew:noSkew(), mode:'persp', frame:null, guides:[], split:0.5}
};
var QUALITY = 8;   /* плотность выборки контура */
var DEF = JSON.parse(JSON.stringify(S));
var view = {x:-500,y:-300,w:1000,h:600};

/* ---------- события холста ---------- */
/* холстов может быть два: обработчик вешается на все и срабатывает в своей половине (panes.js) */
var CANVASES = [{el:svg, id:'main'}], CANVAS_EVENTS = [];
function bindCanvas(c, e){
  c.el.addEventListener(e.type, function(ev){ paneEvent(c.id, ev, e.fn); }, e.opts);
}
function canvasOn(type, fn, opts){
  var e = {type:type, fn:fn, opts:opts};
  CANVAS_EVENTS.push(e);
  CANVASES.forEach(function(c){ bindCanvas(c, e); });
}
function attachCanvas(el, id){
  var c = {el:el, id:id};
  CANVASES.push(c);
  CANVAS_EVENTS.forEach(function(e){ bindCanvas(c, e); });
}
function onCanvas(node){ return CANVASES.some(function(c){ return c.el.contains(node); }); }
