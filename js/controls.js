/* Panel controls: scrubbable number fields, sliders, toggles, reset. */
"use strict";

/* ---------- числовые поля с протяжкой ---------- */
/* v0 плюс n шагов: сотые, уже набранные в поле, не теряются */
function decimalsOf(v, step){
  function count(x){ return (String(Math.round(x*100)/100).split('.')[1]||'').length; }
  return Math.max(count(v), count(step));
}
function stepped(v0, n, step){ return (v0 + n*step).toFixed(decimalsOf(v0, step)); }
function scrubbable(inp){
  if(inp.dataset.scrub) return;
  inp.dataset.scrub = '1';
  var step = parseFloat(inp.step)||1;
  var snap = inp.dataset.snap!==undefined ? parseFloat(inp.dataset.snap) : null;
  function magnet(v){ return (snap!==null && Math.abs(v-snap)<=2) ? snap : v; }
  /* протяжка начинается и на самом поле, и на значке перед ним (как в Figma) */
  function begin(ev, fromIcon){
    if(ev.button) return;
    ev.preventDefault();
    var sx=ev.clientX, v0=parseFloat(inp.value)||0, moved=false;
    inp.setPointerCapture(ev.pointerId);
    function clamp(v){
      var mn=parseFloat(inp.min), mx=parseFloat(inp.max);
      if(!isNaN(mn)) v=Math.max(v,mn);
      if(!isNaN(mx)) v=Math.min(v,mx);
      return v;
    }
    function mv(e){
      if(e.buttons === 0) return release();      /* отпустили, а события об этом не было */
      var d=e.clientX-sx;
      if(!moved && Math.abs(d)<3) return;
      moved = true;
      var n = Math.round(d/2) * (e.shiftKey ? 10 : 1);
      inp.value = magnet(clamp(parseFloat(stepped(v0, n, step)))).toFixed(decimalsOf(v0, step));
      inp.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function release(){
      inp.removeEventListener('pointermove',mv);
      inp.removeEventListener('pointerup',up);
      inp.removeEventListener('pointercancel',release);
      if(moved) inp.dispatchEvent(new Event('change',{bubbles:true}));
    }
    function up(){
      inp.releasePointerCapture(ev.pointerId);
      release();
      if(!moved && !fromIcon) inp.focus({preventScroll:true});
    }
    inp.addEventListener('pointermove',mv);
    inp.addEventListener('pointerup',up);
    inp.addEventListener('pointercancel',release);
  }
  inp.addEventListener('pointerdown', function(ev){ begin(ev, false); });
  var ico = inp.parentNode && inp.parentNode.querySelector ? inp.parentNode.querySelector('.cico') : null;
  if(ico) ico.addEventListener('pointerdown', function(ev){ begin(ev, true); });
  inp.addEventListener('keydown', function(ev){
    if(ev.key!=='ArrowUp' && ev.key!=='ArrowDown') return;
    ev.preventDefault();
    var v0 = parseFloat(inp.value)||0, n = (ev.key==='ArrowUp'?1:-1) * (ev.shiftKey ? 10 : 1);
    var v = parseFloat(stepped(v0, n, step));
    var mn=parseFloat(inp.min), mx=parseFloat(inp.max);
    if(!isNaN(mn)) v=Math.max(v,mn);
    if(!isNaN(mx)) v=Math.min(v,mx);
    inp.value = magnet(v).toFixed(decimalsOf(v0, step));
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.dispatchEvent(new Event('change',{bubbles:true}));
  });
}
function scrubAll(){ document.querySelectorAll('.num').forEach(scrubbable); }
/* number fields are text fields, so a decimal is always written with a dot: a typed comma becomes one
   before any field's own input handler reads the value (capture phase on the document) */
function dotDecimal(ev){
  var t = ev.target;
  if(!t || !t.classList || !t.classList.contains('num') || t.value.indexOf(',') < 0) return;
  var at = t.selectionStart;
  t.value = t.value.replace(/,/g, '.');
  if(at !== null && t.setSelectionRange) t.setSelectionRange(at, at);
}
if(typeof document.addEventListener === 'function') document.addEventListener('input', dotDecimal, true);

/* ---------- ввод ---------- */
/* rangeId может быть null: у поля нет ползунка. Число — единственный ввод */
function pairNum(rangeId,numId,key,apply){
  var r=rangeId ? document.getElementById(rangeId) : null, n=document.getElementById(numId);
  function set(v,fit){
    v=parseFloat(v); if(isNaN(v)) return;
    if(apply) apply(v, fit); else S[key]=v;
    if(r) r.value=v;
    n.value=v; if(fit) settle(); else render();
  }
  if(r){
    r.addEventListener('input',function(){set(r.value,false);});
    r.addEventListener('change',function(){set(r.value,true);});
  }
  n.addEventListener('input',function(){set(n.value,false);});
  n.addEventListener('change',function(){set(n.value,true);});
}

/* сторона рамки, которая ближе к горизонтали — от неё и растём */
function flatEdge(){
  if(!geo.bb) return null;
  var c=layerCorners(), t0=c[0], t1=c[1], b1=c[2], b0=c[3];
  var topTilt=Math.abs(t1.y-t0.y), botTilt=Math.abs(b1.y-b0.y);
  var top = topTilt<=botTilt;
  return { y:(top ? (t0.y+t1.y) : (b0.y+b1.y))/2, top:top };
}
/* the four field inputs edit the first field of every selected layer */
function fieldInput(id, prop, prepare){
  var n = document.getElementById(id);
  function set(done){
    var v = parseFloat(n.value); if(isNaN(v)) return;
    if(prepare) v = prepare(v);
    if(prop === 'vscale'){
      /* a flat edge stays where it is while the stretch changes */
      withPane('main', function(){
        var e0 = flatEdge();
        editSelected(prop, v, !done);
        var e1 = flatEdge();
        if(e0 && e1){ view.y += (e1.y-e0.y); render(false); }
      });
    } else editSelected(prop, v, !done);
    if(done) n.value = v;
  }
  n.addEventListener('input', function(){ set(false); });
  n.addEventListener('change', function(){ set(true); });
}
fieldInput('fCap', 'cap', function(v){ return Math.max(1, v); });
fieldInput('fLead', 'gap');
fieldInput('fTrack', 'track');
fieldInput('fStretch', 'vscale', function(v){ return Math.max(80, Math.min(120, Math.abs(v-100) <= 2 ? 100 : v)); });

document.getElementById('fAlign').addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b || !selectedUids().length) return;
  editSelected('align', b.dataset.a, false);
  syncUI();
});

document.getElementById('mode').addEventListener('click',function(ev){
  var b=ev.target.closest('button'); if(!b) return;
  setDistortionMode(b.dataset.m);
});
/* группа Distortion правит форму выделенного слоя или блока */
function distortionOwner(){ var o = bendOwner(); return o && o.block ? o.block : S; }
function setDistortionMode(m){
  var o = bendOwner(); if(!o) return;
  valueEdit('mode', [o.block ? {blk:o.block.id, prop:'mode'} : {uid:S.layer, prop:'mode'}],
            function(){ distortionOwner().mode = m; });
  syncModeUI(); settle();
}
function syncModeUI(){
  var mode = distortionOwner().mode;
  [].forEach.call(document.getElementById('mode').children,function(c){
    c.classList.toggle('on', c.dataset.m===mode);
  });
}
function resetDistortion(){
  var o = bendOwner(); if(!o) return;
  if(o.block){ pushUndo(bendSnapshot()); o.block.h = defaultHandles(); }
  else { pushUndo(); S.h = defaultHandles(); }
  settle();
}
/* the context bar's Reset: corners and skew of what is bent, each its own undo step */
function canResetDistortion(){
  var o = bendOwner(); if(!o) return false;
  return !isUnbent({h:o.h, skew:o.skew});
}
function resetAllDistortion(){
  var o = bendOwner(); if(!o) return false;
  if(o.skew && (o.skew.x || o.skew.y)) resetSkew();
  if(!sameShape(bendOwner().h, defaultHandles())) resetDistortion();
  syncUI();
  return true;
}
/* ---------- наклон ---------- */
var SKEW_MAX = 44;          /* при 45 и 45 фигура сложилась бы в линию */
var SKEW_STEP = null;       /* шаг отмены идущего жеста: пока он верхний, новых не пишут */
/* done — жест окончен: ползунок отпущен или число принято */
function setSkew(axis, v, done){
  if(!bendOwner()) return;
  v = parseFloat(v);
  if(!isNaN(v)){
    v = Math.round(Math.max(-SKEW_MAX, Math.min(SKEW_MAX, v))*10)/10;
    var owner = distortionOwner(), now = owner.skew || noSkew();
    if(v !== now[axis]){
      if(!SKEW_STEP || UNDO[UNDO.length-1] !== SKEW_STEP){ SKEW_STEP = skewSnapshot(); pushUndo(SKEW_STEP); }
      var next = {x:now.x, y:now.y};
      next[axis] = v;
      owner.skew = next;
    }
  }
  if(done){ SKEW_STEP = null; syncSkewUI(); settle(); } else render();
}
function resetSkew(){
  if(!bendOwner()) return;
  var owner = distortionOwner();
  if(!owner.skew.x && !owner.skew.y) return;
  SKEW_STEP = null;
  pushUndo(skewSnapshot());
  owner.skew = noSkew();
  syncSkewUI(); settle();
}
function syncSkewUI(){
  var skew = distortionOwner().skew || noSkew(), flat = !bendOwner();
  [['skewX','x'], ['skewY','y']].forEach(function(p){
    var n = document.getElementById(p[0]+'N');
    if(document.activeElement !== n) n.value = skew[p[1]];     /* набираемое не трогаем */
    n.disabled = flat;
  });
  document.getElementById('resetSkew').disabled = flat;
}
[['skewX','x'], ['skewY','y']].forEach(function(p){
  var n = document.getElementById(p[0]+'N');
  function from(done){
    return function(){
      setSkew(p[1], n.value, done);
      if(done) n.value = distortionOwner().skew[p[1]];   /* принятое число могли обрезать по краю */
    };
  }
  n.addEventListener('input', from(false)); n.addEventListener('change', from(true));
  n.addEventListener('blur', function(){ SKEW_STEP = null; syncSkewUI(); });
});
document.getElementById('resetSkew').addEventListener('click', resetSkew);

/* Vertical trim and Cap to baseline belong to every selected layer (each member of a block) */
function setTrim(prop, value){
  if(selectedUids().length) editSelected(prop, value);
  else { S[prop] = value; settle(); }
  syncBoxUI();
}
document.getElementById('boxMetrics').addEventListener('change',function(){
  setTrim('box', this.checked ? 'metrics' : 'ink');
});
document.getElementById('capBox').addEventListener('change',function(){
  setTrim('capBox', this.checked);
});
/* вторая галочка имеет смысл только в режиме метрик */
function syncBoxUI(){
  var on = (S.box === 'metrics'), row = document.getElementById('capBoxRow');
  document.getElementById('capBox').disabled = !on;
  row.style.opacity = on ? '' : '.45';
  row.style.pointerEvents = on ? '' : 'none';
}
document.getElementById('resetHandles').addEventListener('click', resetDistortion);
/* font kerning and the manual pairs belong to every selected layer */
function setFontKerning(on){
  if(selectedUids().length) editSelected('kern', !!on);
  else { S.kern = !!on; render(); }
}
function resetKerning(){
  kernSel = null;
  if(selectedUids().length) editSelected('pairs', {});
  else render();
}
document.getElementById('kern').addEventListener('change', function(){ setFontKerning(this.checked); });
document.getElementById('kernReset').addEventListener('click', resetKerning);
/* Kern: dragging between letters sets manual kerning; typing and size handles rest meanwhile */
function setKernMode(on){
  on = !!on;
  if(on) finishTyping();
  S.kernMode = on;
  if(!on){ kernSel = null; clearReadout(); }
  syncUI(); render();
}
['snap','vlock','expFrame','rulers'].forEach(function(id){
  document.getElementById(id).addEventListener('change',function(){
    S[id]=this.checked;
    render();
  });
});

/* ---------- сброс ---------- */
function syncUI(){
  ['kern','snap','vlock','expFrame','rulers','remember'].forEach(function(id){ document.getElementById(id).checked=S[id]; });
  buildLayerRows();
  syncModeUI();
  syncSkewUI();
  document.getElementById('boxMetrics').checked = (S.box==='metrics');
  document.getElementById('capBox').checked = !!S.capBox;
  syncBoxUI();
  syncColorsUI();
  syncViewButtons();
  syncInspector();
}
var resetBtn=document.getElementById('resetAll'), armed=null;
resetBtn.addEventListener('click',function(){
  if(!armed){
    armed=setTimeout(function(){ armed=null; resetBtn.classList.remove('armed'); resetBtn.textContent='Reset all settings'; },3000);
    resetBtn.classList.add('armed'); resetBtn.textContent='Tap again to confirm';
    return;
  }
  clearTimeout(armed); armed=null;
  resetBtn.classList.remove('armed'); resetBtn.textContent='Reset all settings';
  resetAllSettings();
});
function resetAllSettings(){
  finishTyping();
  pushUndo(JSON.stringify({op:'state', state:presetSnapshot()}));
  resetLayers(DEF);
  var keep = {layers:S.layers, layer:S.layer, remember:S.remember, rulerGuides:S.rulerGuides, blocks:S.blocks,
              editor:S.editor};
  S = JSON.parse(JSON.stringify(DEF));
  Object.keys(keep).forEach(function(k){ S[k] = keep[k]; });
  S.blocks.forEach(straightenBlock);       /* блоки и их раскладка остаются, изгиб выпрямляется */
  adoptLayers();
  resetSelection();
  syncUI(); settle();
}
