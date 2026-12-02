/* Text panel: one block per text field (one open at a time), size/leading/alignment, drag to reorder. */
"use strict";

/* ---------- панель строк ---------- */
var lineHost = document.getElementById('lineRows');
/* ---------- открытое поле ---------- */
var openField = null;          /* само поле, а не номер: переживает перестановку */
function openIndex(){
  var i = S.lines.indexOf(openField);
  if(i >= 0) return i;
  i = S.lines[S.main] ? S.main : 0;
  openField = S.lines[i];
  return i;
}
/* только класс, без перестройки: фокус и курсор остаются на месте */
function showOpenField(L){
  openField = L;
  var at = openIndex();
  [].forEach.call(lineHost.children, function(b, i){ b.classList.toggle('open', i===at); });
}
/* открытое в панели выделяется и на холсте — видно, чьи это настройки */
function openPanelField(L){
  showOpenField(L);
  if(selectedField !== L) selectField(L);
}
function buildLineRows(){
  var n = syncLines();
  lineHost.innerHTML = '';
  S.lines.forEach(function(L,i){
    var al = L.align || S.align;
    var wrap = document.createElement('div');
    wrap.className = 'lblock';
    wrap.draggable = true;
    wrap.dataset.i = i;
    wrap.classList.toggle('open', i===openIndex());
    wrap.innerHTML =
      '<div class="ltextrow">'+
        '<textarea class="ltext" data-f="text" spellcheck="false" rows="1">'+
          String(L.text).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</textarea>'+
        '<button class="lmain lgrip'+(i===S.main?' on':'')+'" data-act="main" title="Anchor line, drag to reorder">●</button>'+
      '</div>'+
      '<div class="lctl">'+
        '<label class="lchip" title="Cap height, px"><span>Cap</span><input class="num" data-f="capPx" type="number" step="1" min="1" value="'+lineCapPx(L)+'"></label>'+
        '<label class="lchip" title="Leading — spacing between wrapped lines in this field, % of size"><span>Lead</span>'+
          '<input class="num" data-f="gap" type="number" step="1" value="'+L.gap+'"></label>'+
        '<label class="lchip" title="Tracking of this field, % of size"><span>Track</span>'+
          '<input class="num" data-f="track" type="number" step="0.1" value="'+(L.track===undefined ? S.track : L.track)+'"></label>'+
      '</div>'+
      '<div class="lalign">'+
        '<span class="seg mini align">'+
          '<button data-a="left" title="Align left"'+(al==='left'?' class="on"':'')+'><i class="ico-l"></i></button>'+
          '<button data-a="center" title="Align centre"'+(al==='center'?' class="on"':'')+'><i class="ico-c"></i></button>'+
          '<button data-a="right" title="Align right"'+(al==='right'?' class="on"':'')+'><i class="ico-r"></i></button></span>'+
        (n>1 ? '<button class="ldel" data-act="del" title="Delete line">×</button>' : '')+
      '</div>';
    wrap.insertAdjacentHTML('beforeend', fieldFontHTML(L));
    lineHost.appendChild(wrap);
  });
  scrubAll();
  requestAnimationFrame(function(){
    lineHost.querySelectorAll('.ltext').forEach(function(t){ autoGrow(t); });
  });
}
/* чип показывает высоту прописных в px — с учётом вертикального растяжения,
   как и замер на холсте */
function lineVs(L){ return Math.max(80, Math.min(120, L.vscale===undefined?100:L.vscale))/100; }
function lineCapExact(L){ return S.size*(L.scale/100)*capKOf(fontFor(L))*lineVs(L); }
function lineCapPx(L){ return Math.round(lineCapExact(L)*100)/100; }
function capPxToScale(px, L){
  return Math.max(1, px/(S.size*capKOf(fontFor(L))*lineVs(L))*100);
}
/* обновить значения чипов без перестройки — фокус и курсор не теряются */
function refreshCapChips(){
  lineHost.querySelectorAll('input[data-f="capPx"]').forEach(function(inp){
    if(inp === document.activeElement) return;
    var i = rowIndex(inp);
    if(S.lines[i]) inp.value = lineCapPx(S.lines[i]);
  });
}
function refreshTrackChips(){
  lineHost.querySelectorAll('input[data-f="track"]').forEach(function(inp){
    if(inp === document.activeElement) return;
    var i = rowIndex(inp);
    if(S.lines[i]) inp.value = S.lines[i].track;
  });
}
function refreshLeadingChips(){
  lineHost.querySelectorAll('input[data-f="gap"]').forEach(function(inp){
    if(inp === document.activeElement) return;
    var i = rowIndex(inp);
    if(S.lines[i]) inp.value = S.lines[i].gap;
  });
}
function autoGrow(ta){
  if(!ta) return;
  ta.style.height = '0px';
  ta.style.height = Math.max(ta.scrollHeight, 20) + 'px';
}
/* перенос строки перетаскиванием */
var dragRow = null;
lineHost.addEventListener('keydown', function(ev){
  if(ev.key!=='Enter') return;
  var ta = ev.target;
  if(!ta.classList || !ta.classList.contains('ltext')) return;
  if(ev.shiftKey) return;              /* Shift+Enter — мягкий перенос внутри строки */
  ev.preventDefault();                 /* Enter — новая строка-сущность */
  document.getElementById('lineAdd').click();
});
lineHost.addEventListener('dragstart', function(ev){
  var r = ev.target.closest('.lblock'); if(!r) return;
  if(ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA'){ ev.preventDefault(); return; }
  dragRow = +r.dataset.i;
  r.classList.add('drag');
  ev.dataTransfer.effectAllowed = 'move';
  try{ ev.dataTransfer.setData('text/plain', String(dragRow)); }catch(e){}
});
lineHost.addEventListener('dragover', function(ev){
  if(dragRow===null) return;
  ev.preventDefault();
  var r = ev.target.closest('.lblock');
  [].forEach.call(lineHost.children, function(c){ c.classList.remove('over'); });
  if(r) r.classList.add('over');
});
lineHost.addEventListener('drop', function(ev){
  if(dragRow===null) return;
  ev.preventDefault();
  var r = ev.target.closest('.lblock');
  if(r){
    var to = +r.dataset.i;
    if(to !== dragRow) reorderLine(dragRow, to);
  }
  dragRow = null;
});
lineHost.addEventListener('dragend', function(){
  dragRow = null;
  [].forEach.call(lineHost.children, function(c){ c.classList.remove('drag','over'); });
});
/* отступы принадлежат стыкам, а не строкам: после переноса цепочка сохраняет зазоры */
function reorderLine(from, to){
  var gaps = S.lines.map(function(L){ return L.gap; });
  var spaces = S.lines.map(function(L){ return L.space; });
  var mainLine = S.lines[S.main];
  var moved = S.lines.splice(from,1)[0];
  S.lines.splice(to,0,moved);
  S.lines.forEach(function(L,i){ L.gap = gaps[i]; L.space = spaces[i]; });
  S.main = S.lines.indexOf(mainLine);
  buildLineRows(); refit();
}
function rowIndex(el){ var b=el.closest('.lblock'); return b ? (+b.dataset.i) : -1; }
lineHost.addEventListener('input', function(ev){
  var inp = ev.target;
  if(inp.tagName!=='INPUT' && inp.tagName!=='TEXTAREA') return;
  var i = rowIndex(inp); if(i<0 || !S.lines[i]) return;
  if(inp.dataset.f === 'text'){
    S.lines[i].text = inp.value; autoGrow(inp); refit(); return;
  }
  var v = parseFloat(inp.value);
  if(isNaN(v)) return;
  if(inp.dataset.f === 'axis'){ setFieldAxis(S.lines[i], inp.dataset.tag, v); return; }
  if(inp.dataset.f === 'capPx'){ S.lines[i].scale = capPxToScale(v, S.lines[i]); refit(); return; }
  S.lines[i][inp.dataset.f] = v;
  render();
});
/* значение оси: поле «Default font» при правке получает свой шрифт, равный общему */
function setFieldAxis(L, tag, value){
  var fe = fontFor(L); if(!fe) return;
  if(!L.font){ L.font = fe.id; L.fontName = fontLabel(fe); L.axes = DEFAULT_AXES; }
  L.axes = withAxis(fe, L.axes, tag, value);
  refit();
}
lineHost.addEventListener('change', function(ev){
  if(ev.target.tagName==='INPUT'){
    refit();
    if(ev.target.dataset.f === 'axis') buildLineRows();     /* список начертаний покажет новое значение */
  }
});
lineHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b) return;
  var i = rowIndex(b); if(i<0 || !S.lines[i]) return;
  var act = b.dataset.act;
  if(act==='del'){ removeLine(i); return; }
  if(act==='main'){ S.main=i; buildLineRows(); render(); return; }
  if(!b.dataset.a) return;
  S.lines[i].align = b.dataset.a;
  [].forEach.call(b.parentNode.children,function(c){ c.classList.toggle('on', c===b); });
  refit();
});
/* redraw — чем перерисовать холст; набор на холсте не даёт виду подстраиваться */
function removeLine(i, redraw){
  if(S.lines.length<2) return;
  var gone = S.lines.splice(i,1)[0];
  if(S.main>=S.lines.length) S.main=S.lines.length-1;
  else if(S.main>i) S.main--;
  if(openField === gone) openField = S.lines[Math.min(i, S.lines.length-1)];
  if(selectedField === gone) selectedField = null;
  kernSel = null;
  buildLineRows(); (redraw || refit)();
}
function addLine(redraw){
  syncLines();
  var last = S.lines[S.lines.length-1];
  var L = {text:'', scale:last.scale, vscale:last.vscale, align:last.align, gap:last.gap||100, space:S.softLead,
           track:last.track===undefined ? S.track : last.track,
           font:last.font||null, fontName:last.fontName||''};
  S.lines.push(L);
  openField = L;
  buildLineRows(); (redraw || refit)();
  openPanelField(L);
  return L;
}
document.getElementById('lineAdd').addEventListener('click', function(){
  addLine();
  var rows = lineHost.querySelectorAll('.ltext');
  if(rows.length) rows[rows.length-1].focus();
});
/* фокус или щелчок по блоку открывает поле; точка опорной строки и крестик — свои действия */
function openFromEvent(ev){
  var act = ev.target.dataset && ev.target.dataset.act;
  if(act==='main' || act==='del') return;
  var i = rowIndex(ev.target);
  if(i>=0 && S.lines[i]) openPanelField(S.lines[i]);
}
lineHost.addEventListener('focusin', openFromEvent);
lineHost.addEventListener('click', openFromEvent);
