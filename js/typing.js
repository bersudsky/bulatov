/* Typing on the canvas: a hidden textarea holds the text, the caret is drawn along the warp. */
"use strict";

/* ---------- набор на холсте ---------- */
/* буквы набирает сам браузер в невидимом поле: вставка, выделение, отмена и методы ввода
   достаются бесплатно. Здесь только то, что он не знает: где буквы стоят на холсте */
var typeProxy = document.getElementById('typeProxy');
var typing = null;       /* {field, added, cx, wantX, caretAt} */

function typingActive(){ return typing !== null; }
function typingRows(){
  return caretRows(lineLayout(), GLYPH_HIT, LAYOUT_X, S.lines.indexOf(typing.field));
}
function compositionCentre(){ return geo.bb ? geo.bb.x + geo.bb.w/2 : null; }
/* без refit(): масштаб не меняется, вид только едет за центром набора, чтобы тот не уползал вбок.
   Пока весь текст стёрт, помним последний центр */
/* набор живёт на плоской (или единственной) половине, где бы ни нажимали перед этим */
function redrawInPlace(){
  withPane('main', function(){
    recompute();
    var cx = compositionCentre();
    /* в блоке на месте стоит линия выключки: за центром слоя вид не едет */
    if(typing && cx !== null){
      if(typing.cx !== null && !autoPlaced()) view.x += cx - typing.cx;
      typing.cx = cx;
    }
    render(false);
  });
}

/* ---------- позиции в тексте и на экране ---------- */
function caretSegment(row, x){ return {a:fieldPoint(x, row.top), b:fieldPoint(x, row.bottom)}; }
function hitIndex(rows, p){
  var segments = [];
  rows.forEach(function(row){
    row.stops.forEach(function(x, i){
      var s = caretSegment(row, x);
      segments.push({index:row.start+i, a:s.a, b:s.b});
    });
  });
  return caretHit(segments, p);
}
/* anchor — неподвижный конец выделения, head — тот, где курсор */
function typedRange(){
  var v = typeProxy.value;
  var a = cpIndex(v, typeProxy.selectionStart), b = cpIndex(v, typeProxy.selectionEnd);
  return typeProxy.selectionDirection === 'backward' ? {anchor:b, head:a} : {anchor:a, head:b};
}
function selectTyped(anchor, head){
  var v = typeProxy.value;
  typeProxy.setSelectionRange(u16Index(v, Math.min(anchor,head)), u16Index(v, Math.max(anchor,head)),
                              head < anchor ? 'backward' : 'forward');
  drawOverlay();
}

/* ---------- начало и конец ---------- */
function editField(L){
  typing.field = L; typing.wantX = null;
  typeProxy.value = L.text;
  typeProxy.focus({preventScroll:true});
}
function startTyping(L, p){
  if(!font || !geo.bb || S.kernMode || !L || !textHere() || !layerFocused()) return;
  finishTyping();
  openPanelField(L);
  typing = {field:L, added:[], cx:compositionCentre(), wantX:null, caretAt:null};
  editField(L);
  var at = p ? hitIndex(typingRows(), p) : Array.from(L.text).length;
  selectTyped(at, at);
}
/* панель перестроена: возвращаем курсор в тот же элемент того же поля */
function refocusPanel(L, name){
  var block = lineHost.children[S.lines.indexOf(L)];
  var el = block && name && block.querySelector('[data-f="'+name+'"]');
  if(el) el.focus();
}
function finishTyping(){
  if(!typing) return false;
  return withPane('main', endTyping);
}
function endTyping(){
  var t = typing;
  typing = null;
  clearTimeout(refineTimer); roughTyping = false;
  typeProxy.blur();
  /* пустое поле, заведённое по Enter, убирается — кроме того, в блок которого перешли */
  var focus = document.activeElement;
  var inBlock = focus && focus.closest && focus.closest('.lblock') ? rowIndex(focus) : -1;
  var focusLine = S.lines[inBlock], removed = false;
  t.added.forEach(function(L){
    var i = S.lines.indexOf(L);
    if(i >= 0 && L !== focusLine && !L.text.trim()){ removeLine(i, render); removed = true; }
  });
  if(removed && focusLine) refocusPanel(focusLine, focus.dataset.f);
  render();
  return true;
}
/* двойной щелчок: по набираемому полю — слово, по другому тексту — начать набор там */
function typingDoubleClick(p){
  /* по участнику невошедшего блока — шаг внутрь: выделяется он сам */
  var under = layerAt(p);
  if(under && itemOf(under) !== under){ selectLayer(under); return true; }
  var L = fieldAt(p);
  if(typing && L === typing.field){
    var range = wordRange(typing.field.text, hitIndex(typingRows(), p));
    selectTyped(range[0], range[1]);
    return true;
  }
  if(!L) return false;
  startTyping(L, p);
  return typingActive();
}
/* Enter, как в панели, заводит новое поле — набор переходит в него */
function typeNewField(){
  var L = addLine(redrawInPlace);
  typing.added.push(L);
  editField(L);
  selectTyped(0, 0);
}
/* свои вверх и вниз: у невидимого поля буквы стоят не там, где на холсте */
function typeVertical(dir, extend){
  var rows = typingRows(), r = typedRange();
  if(typing.wantX === null) typing.wantX = caretPos(rows, r.head).x;
  var head = caretVertical(rows, r.head, dir, typing.wantX);
  selectTyped(extend ? r.anchor : head, head);
}

/* ---------- невидимое поле ---------- */
typeProxy.addEventListener('keydown', function(ev){
  withPane('main', function(){ typingKey(ev); });
});
function typingKey(ev){
  if(!typing || ev.isComposing) return;
  if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); finishTyping(); return; }
  if(ev.key === 'Enter' && !ev.shiftKey){ ev.preventDefault(); typeNewField(); return; }
  if((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && !ev.metaKey && !ev.ctrlKey && !ev.altKey){
    ev.preventDefault(); typeVertical(ev.key === 'ArrowUp' ? -1 : 1, ev.shiftKey); return;
  }
  if(ev.key !== 'Shift') typing.wantX = null;
}
function typingInput(){
  if(!typing) return;
  var L = typing.field, i = S.lines.indexOf(L);
  L.text = typeProxy.value;
  var box = lineHost.children[i] && lineHost.children[i].querySelector('.ltext');
  if(box){ box.value = L.text; autoGrow(box); }
  roughTyping = true;
  clearTimeout(refineTimer);
  redrawInPlace();
  refineTimer = setTimeout(refineTyping, 150);
}
/* набор приостановился: кривые */
var refineTimer = null;
function refineTyping(){
  clearTimeout(refineTimer); refineTimer = null;
  if(!roughTyping) return;
  roughTyping = false;
  if(typing) redrawInPlace();
}
typeProxy.addEventListener('input', typingInput);
typeProxy.addEventListener('keyup', function(){ if(typing) drawOverlay(); });
document.addEventListener('selectionchange', function(){
  if(typing && document.activeElement === typeProxy) drawOverlay();
});
/* щелчок мимо уводит фокус и заканчивает набор. При переключении окон фокус остаётся
   за полем, и набор продолжается */
typeProxy.addEventListener('blur', function(){
  setTimeout(function(){ if(document.activeElement !== typeProxy) finishTyping(); }, 0);
});

/* ---------- на холсте ---------- */
function insideTyped(p){
  var b = currentBox(S.lines.indexOf(typing.field), 8);
  return !!b && pointInPolygon(p, boxOutline(b));
}
overlayTool(85, function(p){
  if(!typing || !insideTyped(p)) return null;
  return {key:'type', cursor:'text', start:function(ev){
    ev.preventDefault();                       /* иначе нажатие увело бы фокус из поля */
    var at = hitIndex(typingRows(), overlayPoint(ev));
    var anchor = ev.shiftKey ? typedRange().anchor : at;
    typing.wantX = null;
    selectTyped(anchor, at);
    return {
      move: function(e){ if(typing) selectTyped(anchor, hitIndex(typingRows(), overlayPoint(e))); },
      end: function(){}, cancel: function(){}
    };
  }};
}, 'text');
overlayLayer(75, function(g){
  if(!typing) return;
  /* весь текст стёрт — рамки нет, курсор остаётся там, где был */
  var caret = typing.caretAt;
  if(geo.bb){
    var rows = typingRows(), r = typedRange(); if(!rows.length) return;
    selectionSpans(rows, r.anchor, r.head).forEach(function(span){
      var row = rows[span.k], top = [], bottom = [];
      for(var i=0;i<=8;i++){
        var x = span.x0 + (span.x1-span.x0)*i/8;
        top.push(fieldPoint(x, row.top)); bottom.unshift(fieldPoint(x, row.bottom));
      }
      svgEl('path', {d:pathOf(top.concat(bottom))+'Z', fill:'rgba(37,99,245,.4)', 'data-selection':''}, g);
    });
    var pos = caretPos(rows, r.head);
    caret = typing.caretAt = caretSegment(rows[pos.k], pos.x);
  }
  if(!caret) return;
  var line = pathOf([caret.a, caret.b]), light = chrome().light;
  var blink = svgEl('g', {'class':'type-caret'}, g);
  svgEl('path', {d:line, stroke:S.bg, 'stroke-width':4, fill:'none'}, blink);
  svgEl('path', {d:line, stroke: light ? '#111111' : '#ffffff', 'stroke-width':2, fill:'none',
                 'data-caret':''}, blink);
  /* окно метода ввода появляется возле невидимого поля — держим его у курсора */
  typeProxy.style.left = Math.max(0, Math.min(caret.b.x, svg.clientWidth-2)) + 'px';
  typeProxy.style.top = Math.max(0, Math.min(caret.b.y, svg.clientHeight-20)) + 'px';
}, 'text');
