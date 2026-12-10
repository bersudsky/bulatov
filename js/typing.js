/* Typing on the canvas: a hidden textarea holds the text, the caret is drawn along the warp. */
"use strict";

/* ---------- набор на холсте ---------- */
/* буквы набирает сам браузер в невидимом поле: вставка, выделение, отмена и методы ввода
   достаются бесплатно. Здесь только то, что он не знает: где буквы стоят на холсте */
var typeProxy = document.getElementById('typeProxy');
var typing = null;       /* {field, added: [{uid, prev}] слои, заведённые Enter, cx, wantX, caretAt} */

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
/* what was typed into one field in one session is one undo step: the text it started with is kept
   until the session leaves that field */
function flushTypedText(t){
  var w = t && t.was; if(!w) return;
  t.was = null;
  if(t.field.text === w.text || !layerRecord(w.uid)) return;
  pushUndo(JSON.stringify({op:'fields', entries:[{uid:w.uid, prop:'text', was:w.text}]}));
}
function editField(L){
  flushTypedText(typing);
  typing.field = L; typing.wantX = null;
  typing.was = {uid:S.layer, text:L.text};
  typeProxy.value = L.text;
  typeProxy.focus({preventScroll:true});
}
/* an empty field has no frame yet: its caret stands at the layer's anchor, as tall as its capitals */
function anchorCaret(L){
  var cap = lineCapExact(L), a = shownPoint({x:S.x, y:S.y - cap}), b = shownPoint({x:S.x, y:S.y});
  return {a:canvasToScreen(a.x, a.y), b:canvasToScreen(b.x, b.y)};
}
/* onEnd runs once when this typing session finishes (the Text tool gives the island back to Select) */
function startTyping(L, p, onEnd){
  if(!font || S.kernMode || !L || !textHere() || !layerFocused()) return;
  if(!geo.bb && L.text.trim()) return;
  finishTyping();
  if(selectedField !== L) selectField(L);
  typing = {field:L, added:[], cx:compositionCentre(), wantX:null, caretAt:geo.bb ? null : anchorCaret(L), onEnd:onEnd || null};
  editField(L);
  var at = p && geo.bb ? hitIndex(typingRows(), p) : Array.from(L.text).length;
  selectTyped(at, at);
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
  flushTypedText(t);
  dropEmptyAdded(t.added);
  if(t.onEnd) t.onEnd();
  render();
  return true;
}
/* слой, заведённый по Enter и оставшийся пустым, убирается вместе со своим шагом отмены */
function dropEmptyAdded(added){
  var back = null;
  added.slice().reverse().forEach(function(a){
    var r = layerRecord(a.uid);
    if(!r || layerLines(r)[0].text.trim() || S.layers.length < 2) return;
    var top = UNDO.length ? UNDO[UNDO.length-1] : '';
    if(typeof top === 'string' && top.indexOf('"op":"add"') > 0 && top.indexOf(a.uid) > 0) UNDO.pop();
    undoLayerStep({op:'add', uid:a.uid, prev:a.prev});
    back = a.prev;
  });
  if(back && layerRecord(back)){ openLayer(back); setSelection([back], blockOf(back)); }
  else if(back){ setSelection([S.layer], blockOf(S.layer)); }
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
/* Enter заводит новый слой под этим, с тем же кеглем, шрифтом, трекингом и цветом, в том же блоке:
   набор переходит в него. selectLayer кончает набор, поэтому на время он снимается */
function typeNewField(){
  var t = typing, prev = S.layer;
  flushTypedText(t);
  typing = null;
  var r = addLayerBelow(true, '');
  typing = t;
  t.added.push({uid:r.uid, prev:prev});
  t.field = S.lines[0];
  editField(t.field);
  selectTyped(0, 0);
  redrawInPlace();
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
  typing.field.text = typeProxy.value;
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
