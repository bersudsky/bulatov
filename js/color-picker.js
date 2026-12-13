/* The colour picker window: saturation and brightness square, hue, opacity, eyedropper, Hex/RGB/HSL
   fields and opacity. A popover anchored to its swatch (popover.js); what it edits is a target from
   colors.js. A drag is one undo step, every move is drawn on the canvas. */
"use strict";

var cpEl = document.getElementById('colorPicker');
/* target: {anchor, opacity, contrast, read(), setHex(hex, live), setAlpha(a, live)}.
   hsv is kept here, so the hue survives grey and black; hex is what was last applied or read */
var CP = {target:null, hsv:{h:0, s:0, v:0}, hex:null, alpha:1, mixed:false, alphaMixed:false, format:'hex', cancel:false};
var CP_RATIO = 4.5;          /* WCAG AA for body text */
var CP_LABELS = {rgb:['Red', 'Green', 'Blue'], hsl:['Hue', 'Saturation', 'Lightness']};
var CP_MAX = {rgb:[255, 255, 255], hsl:[360, 100, 100]};
function cpById(id){ return document.getElementById(id); }

function colorPickerOpen(){ return typeof POPOVER !== 'undefined' && !!POPOVER && POPOVER.el === cpEl; }
/* a second press on the same swatch closes it */
function toggleColorPicker(anchor, target){
  if(colorPickerOpen() && CP.target && CP.target.anchor === anchor){ closePopover(); return; }
  openColorPicker(anchor, target);
}
function openColorPicker(anchor, target){
  CP.target = Object.assign({anchor:anchor}, target);
  CP.hex = null;
  openPopover(cpEl, anchor, function(){ pullColor(); });
  drawColorPicker();
  placeColorPicker();
}
/* the target's value comes in only when it differs from what the picker holds: a drag keeps its hue */
function pullColor(){
  var v = CP.target.read(), hex = normalizeHex(v.hex) || '#000000';
  if(hex !== CP.hex){ CP.hsv = hsvFromHex(hex, CP.hsv); CP.hex = hex; }
  CP.mixed = !!v.mixed;
  CP.alpha = opacityOf(v.alpha);
  CP.alphaMixed = !!v.alphaMixed;
}
/* called whenever the colour rows are drawn (colors.js): undo, redo, another selection */
function syncColorPicker(){
  if(!colorPickerOpen() || !CP.target) return;
  var sect = CP.target.anchor.closest && CP.target.anchor.closest('[data-sect]');
  if(sect && sect.hidden){ closePopover(); return; }
  pullColor();
  drawColorPicker();
}

/* ---------- placing ---------- */
/* left of the inspector, level with the swatch; on a narrow window it may cover the panel */
function placeColorPicker(){
  var a = CP.target.anchor.getBoundingClientRect();
  var panel = CP.target.anchor.closest && CP.target.anchor.closest('.panel');
  var p = panel ? panel.getBoundingClientRect() : a;
  var W = cpEl.offsetWidth || 240, H = cpEl.offsetHeight || 340, gap = 8;
  var vw = window.innerWidth || 1000, vh = window.innerHeight || 600;
  var left = p.left - W - gap;
  if(left < gap) left = a.right + gap;
  left = Math.max(gap, Math.min(left, vw - W - gap));
  var top = Math.max(gap, Math.min(a.top - gap, vh - H - gap));
  cpEl.style.left = Math.round(left) + 'px';
  cpEl.style.top = Math.round(top) + 'px';
}
if(typeof addEventListener === 'function') addEventListener('resize', function(){ if(colorPickerOpen()) placeColorPicker(); });

/* ---------- drawing ---------- */
function pct(x){ return (x*100).toFixed(3) + '%'; }
/* a thumb's centre on its track: inside by its radius at both ends */
var CP_THUMB = 7;
function onTrack(x){ return 'calc(' + CP_THUMB + 'px + (100% - ' + 2*CP_THUMB + 'px) * ' + x.toFixed(4) + ')'; }
function drawColorPicker(){
  if(!CP.target) return;
  var t = CP.target, hsv = CP.hsv, c = hexToRgb(CP.hex) || {r:0, g:0, b:0};
  var pure = rgbToHex(hsvToRgb({h:hsv.h, s:1, v:1}));
  cpById('cpSv').style.backgroundColor = pure;
  var knob = cpById('cpSvKnob');
  knob.style.left = pct(hsv.s); knob.style.top = pct(1 - hsv.v);
  knob.style.backgroundColor = CP.mixed ? '' : CP.hex;
  var hk = cpById('cpHueKnob');
  hk.style.left = onTrack(hsv.h/360); hk.style.backgroundColor = pure;
  cpById('cpHue').setAttribute('aria-valuenow', String(Math.round(hsv.h)));
  /* opacity: only for a layer's fill */
  cpById('cpAlpha').hidden = !t.opacity;
  cpById('cpOpBox').hidden = !t.opacity;
  if(t.opacity){
    cpById('cpAlphaFill').style.backgroundImage =
      'linear-gradient(to right,rgba(' + c.r + ',' + c.g + ',' + c.b + ',0),rgb(' + c.r + ',' + c.g + ',' + c.b + '))';
    var ak = cpById('cpAlphaKnob');
    ak.style.left = onTrack(CP.alpha); ak.style.backgroundColor = cssRgba(CP.hex, CP.alpha);
    cpById('cpAlpha').setAttribute('aria-valuenow', String(Math.round(CP.alpha*100)));
    showField(cpById('cpOp'), String(Math.round(CP.alpha*100)), CP.alphaMixed);
  }
  drawContrast();
  drawColorFields();
  /* the eyedropper exists in Chromium browsers only */
  cpById('cpDrop').hidden = typeof window === 'undefined' || typeof window.EyeDropper !== 'function';
}
/* text against the canvas background: the band of colours under 4.5:1 is dotted, its edge drawn */
var CP_HINT = (function(){ try{ return localStorage.getItem('typewarp:cphint') !== '0'; }catch(e){ return true; } })();
function drawContrast(){
  var svgC = cpById('cpContrast'), hint = cpById('cpHint');
  hint.hidden = !CP.target.contrast;
  hint.setAttribute('aria-pressed', String(CP_HINT));
  cpById('cpHintUse').setAttribute('href', CP_HINT ? '#i-eye' : '#i-eye-off');
  svgC.style.display = CP.target.contrast && CP_HINT ? '' : 'none';
  if(!CP.target.contrast || !CP_HINT) return;
  var paths = contrastPaths(contrastRegion(CP.hsv.h, S.bg, CP.alpha, CP_RATIO, 41), 200, 200);
  cpById('cpBand').setAttribute('d', paths.band);
  cpById('cpEdge').setAttribute('d', paths.edge);
  svgC.classList.toggle('onlight', isLightColor(S.bg));
}
function drawColorFields(){
  var f = CP.format;
  cpById('cpFormat').value = f;
  var hexIn = cpById('cpHex');
  hexIn.hidden = f !== 'hex';
  var vals = colorFields(CP.hex, f) || [];
  if(f === 'hex') showField(hexIn, vals[0], CP.mixed);
  [0, 1, 2].forEach(function(i){
    var el = cpById('cpC' + i);
    el.hidden = f === 'hex';
    if(f === 'hex') return;
    el.setAttribute('aria-label', CP_LABELS[f][i]);
    el.max = CP_MAX[f][i];
    showField(el, String(vals[i]), CP.mixed);
  });
}

/* ---------- applying ---------- */
function cpApplyHsv(hsv, live){
  CP.hsv = hsv; CP.hex = rgbToHex(hsvToRgb(hsv)); CP.mixed = false;
  CP.target.setHex(CP.hex, live);
  drawColorPicker();
}
function cpApplyHex(hex, live){
  CP.hsv = hsvFromHex(hex, CP.hsv); CP.hex = hex; CP.mixed = false;
  CP.target.setHex(hex, live);
  drawColorPicker();
}
function cpApplyAlpha(a, live){
  CP.alpha = opacityOf(a); CP.alphaMixed = false;
  CP.target.setAlpha(CP.alpha, live);
  drawColorPicker();
}
/* a press and drag over a square or a track: live while it moves, one undo step when it is let go */
function cpDrag(el, apply, inset){
  inset = inset || 0;
  el.addEventListener('pointerdown', function(ev){
    if(ev.button || !CP.target) return;
    ev.preventDefault();
    if(el.focus) el.focus({preventScroll:true});
    var r = el.getBoundingClientRect(), id = ev.pointerId;
    function at(e, live){
      apply(Math.max(0, Math.min(1, (e.clientX - r.left - inset)/Math.max(1, r.width - 2*inset))),
            Math.max(0, Math.min(1, (e.clientY - r.top)/(r.height || 1))), live);
    }
    function move(e){ if(e.buttons === 0) return end(e); at(e, true); }
    function end(e){
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      if(el.releasePointerCapture){ try{ el.releasePointerCapture(id); }catch(x){} }
      at(e, false);
    }
    if(el.setPointerCapture) el.setPointerCapture(id);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    at(ev, true);
  });
}
cpDrag(cpById('cpSv'), function(x, y, live){ cpApplyHsv({h:CP.hsv.h, s:x, v:1 - y}, live); });
cpDrag(cpById('cpHue'), function(x, y, live){ cpApplyHsv({h:Math.min(x*360, 359.9), s:CP.hsv.s, v:CP.hsv.v}, live); }, CP_THUMB);
cpDrag(cpById('cpAlpha'), function(x, y, live){ cpApplyAlpha(Math.round(x*100)/100, live); }, CP_THUMB);

/* arrows move a track by one (ten with Shift); each press is its own step */
function cpTrackKey(el, step){
  el.addEventListener('keydown', function(ev){
    var d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0);
    if(!d || !CP.target) return;
    ev.preventDefault(); ev.stopPropagation();
    step(d*(ev.shiftKey ? 10 : 1));
  });
}
cpTrackKey(cpById('cpHue'), function(n){
  cpApplyHsv({h:Math.max(0, Math.min(359, Math.round(CP.hsv.h) + n)), s:CP.hsv.s, v:CP.hsv.v}, false);
});
cpTrackKey(cpById('cpAlpha'), function(n){ cpApplyAlpha(Math.round(CP.alpha*100 + n)/100, false); });

/* ---------- fields ---------- */
cpById('cpFormat').addEventListener('change', function(){
  if(COLOR_FORMATS.indexOf(this.value) >= 0) CP.format = this.value;
  drawColorPicker();
});
function cpReadFields(){
  if(CP.format === 'hex') return parseColorFields([cpById('cpHex').value], 'hex');
  return parseColorFields([0, 1, 2].map(function(i){ return cpById('cpC' + i).value; }), CP.format);
}
/* typing applies on Enter or on leaving the field; a scrub (no focus) is live. A wrong value is put back */
function cpFieldChanged(live){
  if(CP.cancel || !CP.target) return;
  var hex = cpReadFields();
  if(hex) cpApplyHex(hex, live);
  else if(!live) drawColorPicker();
}
cpById('cpHex').addEventListener('change', function(){ cpFieldChanged(false); });
[0, 1, 2].forEach(function(i){
  var el = cpById('cpC' + i);
  el.addEventListener('input', function(){ if(document.activeElement !== el) cpFieldChanged(true); });
  el.addEventListener('change', function(){ cpFieldChanged(false); });
});
var cpOp = cpById('cpOp');
cpOp.addEventListener('input', function(){
  var p = parsePercent(cpOp.value);
  if(p !== null && document.activeElement !== cpOp && CP.target) cpApplyAlpha(p/100, true);
});
cpOp.addEventListener('change', function(){
  if(CP.cancel || !CP.target) return;
  var p = parsePercent(cpOp.value);
  if(p !== null) cpApplyAlpha(p/100, false); else drawColorPicker();
});

/* ---------- eyedropper ---------- */
/* sRGBHex is '#rrggbb'; some builds gave 'rgb(r, g, b)' */
function eyedropperHex(s){
  var hex = normalizeHex(s); if(hex) return hex;
  var m = String(s).match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  return m ? rgbToHex({r:+m[1], g:+m[2], b:+m[3]}) : null;
}
cpById('cpDrop').addEventListener('click', function(){
  if(typeof window.EyeDropper !== 'function' || !CP.target) return;
  var target = CP.target;
  new window.EyeDropper().open().then(function(r){
    var hex = r && eyedropperHex(r.sRGBHex);
    if(hex && CP.target === target) cpApplyHex(hex, false);
    else if(hex) target.setHex(hex, false);
  }, function(){ /* Escape: nothing picked */ });
});

/* ---------- Escape ---------- */
/* inside the picker Escape closes it, also from a field: what was typed there is dropped. Other keys
   pressed on the square or a track stay here (no nudging or deleting layers); undo and redo go through */
cpEl.addEventListener('keydown', function(ev){
  if(ev.key !== 'Escape'){
    if(!(ev.metaKey || ev.ctrlKey)) ev.stopPropagation();
    return;
  }
  if(!colorPickerOpen()) return;
  ev.preventDefault(); ev.stopPropagation();
  var anchor = CP.target && CP.target.anchor;
  CP.cancel = true;
  try{
    var f = document.activeElement;
    if(f && cpEl.contains(f) && f.blur) f.blur();
  } finally { CP.cancel = false; }
  closePopover();
  if(anchor && anchor.focus) anchor.focus({preventScroll:true});
});

/* the dotted band can be switched off; the choice is kept in this browser */
cpById('cpHint').addEventListener('click', function(){
  CP_HINT = !CP_HINT;
  try{ localStorage.setItem('typewarp:cphint', CP_HINT ? '1' : '0'); }catch(e){}
  drawColorPicker();
});
