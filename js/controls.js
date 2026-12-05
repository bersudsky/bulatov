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
  inp.addEventListener('pointerdown', function(ev){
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
      if(!moved) inp.focus({preventScroll:true});
    }
    inp.addEventListener('pointermove',mv);
    inp.addEventListener('pointerup',up);
    inp.addEventListener('pointercancel',release);
  });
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

/* ---------- ввод ---------- */
/* прогресс-заливка плашки под слайдером */
function fillFor(r){
  var row=r.closest('.row'); if(!row) return;
  var f=row.querySelector('.fill');
  if(!f){ f=document.createElement('div'); f.className='fill'; row.insertBefore(f, row.firstChild); }
  var min=parseFloat(r.min), max=parseFloat(r.max), v=parseFloat(r.value);
  var pct=(max>min)?(v-min)/(max-min)*100:0;
  f.style.width=Math.max(0,Math.min(100,pct))+'%';
}
function initFills(){
  document.querySelectorAll('.row input[type=range]').forEach(function(r){
    fillFor(r);
    r.addEventListener('input',function(){ fillFor(r); });
  });
}
function pairNum(rangeId,numId,key,apply){
  var r=document.getElementById(rangeId), n=document.getElementById(numId);
  function set(v,fit){
    v=parseFloat(v); if(isNaN(v)) return;
    if(apply) apply(v); else S[key]=v;
    r.value=v; n.value=v; fillFor(r); if(fit) settle(); else render();
  }
  r.addEventListener('input',function(){set(r.value,false);});
  r.addEventListener('change',function(){set(r.value,true);});
  n.addEventListener('input',function(){set(n.value,false);});
  n.addEventListener('change',function(){set(n.value,true);});
}

function setAllTracking(v){
  S.track = v;
  S.lines.forEach(function(L){ L.track = v; });
  refreshTrackChips();
}
pairNum('track','trackN','track',setAllTracking);
function setAllSpacing(v){
  S.softLead = v;
  S.lines.forEach(function(L){ L.space = v; });
}
pairNum('softLead','softLeadN','softLead',setAllSpacing);

function setAllVscale(v, fit){
  S.vscaleAll = v;
  syncLines();
  S.lines.forEach(function(L){ L.vscale = v; });
  refreshCapChips();
  if(fit) settle(); else render();
}
/* сторона рамки, которая ближе к горизонтали — от неё и растём */
function flatEdge(){
  if(!geo.bb) return null;
  var c=layerCorners(), t0=c[0], t1=c[1], b1=c[2], b0=c[3];
  var topTilt=Math.abs(t1.y-t0.y), botTilt=Math.abs(b1.y-b0.y);
  var top = topTilt<=botTilt;
  return { y:(top ? (t0.y+t1.y) : (b0.y+b1.y))/2, top:top };
}
(function(){
  var r=document.getElementById('vsAll'), n=document.getElementById('vsAllN');
  function set(v, fit){
    v=parseFloat(v); if(isNaN(v)) return;
    if(Math.abs(v-100)<=2) v=100;
    v=Math.max(80,Math.min(120,v));
    /* это правка слоя: ровный край держится на месте там, где слои правят */
    withPane('main', function(){
      var e0=flatEdge();
      r.value=v; n.value=v; fillFor(r); setAllVscale(v, fit);
      var e1=flatEdge();
      if(e0 && e1){ view.y += (e1.y-e0.y); render(false); }
    });
  }
  r.addEventListener('input',function(){set(r.value,false);});
  r.addEventListener('change',function(){set(r.value,false);});
  n.addEventListener('input',function(){set(n.value,false);});
  n.addEventListener('change',function(){set(n.value,false);});
})();


document.getElementById('mode').addEventListener('click',function(ev){
  var b=ev.target.closest('button'); if(!b) return;
  setDistortionMode(b.dataset.m);
});
/* группа Distortion правит форму выделенного слоя или блока */
function distortionOwner(){ var o = bendOwner(); return o && o.block ? o.block : S; }
function setDistortionMode(m){
  if(!bendOwner()) return;
  distortionOwner().mode = m;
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
    var r = document.getElementById(p[0]), n = document.getElementById(p[0]+'N');
    r.value = skew[p[1]];
    if(document.activeElement !== n) n.value = skew[p[1]];     /* набираемое не трогаем */
    r.disabled = n.disabled = flat;
    fillFor(r);
  });
  document.getElementById('resetSkew').disabled = flat;
}
[['skewX','x'], ['skewY','y']].forEach(function(p){
  var r = document.getElementById(p[0]), n = document.getElementById(p[0]+'N');
  function from(el, done){
    return function(){
      setSkew(p[1], el.value, done);
      if(el === r) n.value = distortionOwner().skew[p[1]];
      else {
        r.value = distortionOwner().skew[p[1]]; fillFor(r);
        if(done) n.value = distortionOwner().skew[p[1]];   /* принятое число могли обрезать по краю */
      }
    };
  }
  r.addEventListener('input', from(r, false)); r.addEventListener('change', from(r, true));
  n.addEventListener('input', from(n, false)); n.addEventListener('change', from(n, true));
  n.addEventListener('blur', function(){ SKEW_STEP = null; syncSkewUI(); });
});
document.getElementById('resetSkew').addEventListener('click', resetSkew);

document.getElementById('boxMetrics').addEventListener('change',function(){
  S.box = this.checked ? 'metrics' : 'ink';
  syncBoxUI(); settle();
});
document.getElementById('capBox').addEventListener('change',function(){
  S.capBox = this.checked;
  settle();
});
/* вторая галочка имеет смысл только в режиме метрик */
function syncBoxUI(){
  var on = (S.box === 'metrics'), row = document.getElementById('capBoxRow');
  document.getElementById('capBox').disabled = !on;
  row.style.opacity = on ? '' : '.45';
  row.style.pointerEvents = on ? '' : 'none';
}
document.getElementById('resetHandles').addEventListener('click', resetDistortion);
document.getElementById('kernReset').addEventListener('click',function(){
  pushUndo();
  S.lines.forEach(function(L){ L.kern = {}; });
  kernSel = null; render();
});
['kern','kernMode','snap','vlock','expFrame','rulers'].forEach(function(id){
  document.getElementById(id).addEventListener('change',function(){
    S[id]=this.checked;
    if(id==='kernMode' && !this.checked) kernSel=null;
    render();
  });
});

/* ---------- сброс ---------- */
function syncUI(){
  document.getElementById('track').value=S.track;
  document.getElementById('trackN').value=S.track;
  document.getElementById('softLead').value=S.softLead;
  document.getElementById('softLeadN').value=S.softLead;
  document.getElementById('vsAll').value=S.vscaleAll;
  document.getElementById('vsAllN').value=S.vscaleAll;
  document.querySelectorAll('.row input[type=range]').forEach(fillFor);
  ['kern','kernMode','snap','vlock','expFrame','rulers','remember'].forEach(function(id){ document.getElementById(id).checked=S[id]; });
  buildLineRows();
  buildLayerRows();
  syncModeUI();
  syncSkewUI();
  document.getElementById('boxMetrics').checked = (S.box==='metrics');
  document.getElementById('capBox').checked = !!S.capBox;
  syncBoxUI();
  syncColorsUI();
  syncViewButtons();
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
