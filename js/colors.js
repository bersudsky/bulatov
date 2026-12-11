/* Background and text colors, plus the palette for canvas chrome. */
"use strict";

/* ---------- цвета ---------- */
function normalizeHex(str){
  var s = String(str).trim().replace(/^#/,'').toLowerCase();
  if(!/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) return null;
  if(s.length===3) s = s.replace(/./g,'$&$&');
  return '#'+s;
}
function isLightColor(hex){
  var n = parseInt((normalizeHex(hex)||'#000000').slice(1),16);
  return (0.2126*(n>>16) + 0.7152*((n>>8)&255) + 0.0722*(n&255))/255 > 0.5;
}
/* токен из таблицы стилей; без неё (проверки, голая страница) — запасное значение */
function token(name, fallback){
  try{
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }catch(e){ return fallback; }
}
/* служебные цвета холста берутся из токенов css/tokens.css; от яркости фона зависит только light */
function chrome(){
  var handle = token('--handle', '#0A66FF');
  return {
    light:      isLightColor(S.bg),
    box:        token('--box', '#5B9BFF'),
    frame:      handle,
    handle:     handle,
    handleFill: token('--handle-fill', '#FFFFFF'),
    rulerBg:    token('--ruler-bg', '#1B1B1D'),
    rulerLine:  token('--ruler-tick', '#3A3A3E'),
    rulerText:  token('--ruler-text', '#8B8B92'),
    guide:      token('--guide', '#E0218A'),
    leading:    handle,
    labelBg:    token('--label-bg', '#0A66FF'),
    onAccent:   token('--on-accent', '#FFFFFF')
  };
}

/* what a colour row shows: {hex, mixed, alpha, alphaMixed}. Several layers or a block with different
   values are Mixed; the picker then starts from the working layer's value */
function inkShown(){
  var uids = typeof selectedUids === 'function' ? selectedUids() : [];
  var o = {hex:S.ink, mixed:false, alpha:opacityOf(S.inkOpacity), alphaMixed:false};
  if(uids.length > 1){
    var c = sharedFieldValue('ink'), a = sharedFieldValue('inkOpacity');
    if(c.mixed) o.mixed = true; else if(c.value) o.hex = c.value;
    if(a.mixed) o.alphaMixed = true; else if(a.value !== null) o.alpha = opacityOf(a.value);
  }
  return o;
}
function bgShown(){ return {hex:S.bg, mixed:false, alpha:1, alphaMixed:false}; }
/* the swatch: the colour at its opacity over a checkerboard; Mixed shows no colour */
function paintSwatch(btn, shown){
  var fill = btn.querySelector('.swfill');
  if(fill) fill.style.background = shown.mixed ? '' : cssRgba(shown.hex, shown.alphaMixed ? 1 : shown.alpha);
  btn.classList.toggle('mixed', !!shown.mixed);
}
/* hex is written like the picker's field: six capitals, no # */
function hexText(hex){ return (normalizeHex(hex) || '#000000').slice(1).toUpperCase(); }
function showField(el, text, mixed){
  if(mixed){ el.placeholder = 'Mixed'; if(document.activeElement !== el) el.value = ''; return; }
  el.placeholder = '';
  if(document.activeElement !== el) el.value = text;
}
var COLOR_ROWS = {bg:{pick:'bgPick', hex:'bgHex', shown:bgShown}, ink:{pick:'inkPick', hex:'inkHex', alpha:'inkAlpha', shown:inkShown}};
function syncColorsUI(){
  Object.keys(COLOR_ROWS).forEach(function(key){
    var row = COLOR_ROWS[key], shown = row.shown();
    paintSwatch(document.getElementById(row.pick), shown);
    showField(document.getElementById(row.hex), hexText(shown.hex), shown.mixed);
    if(row.alpha) showField(document.getElementById(row.alpha), String(Math.round(shown.alpha*100)), shown.alphaMixed);
  });
  if(typeof syncColorPicker === 'function') syncColorPicker();
}
/* text colour goes to every selected layer, the background to the document; a picker drag
   (live calls, then one without live) is one undo step */
function setColor(key, value, live){
  var hex = normalizeHex(value);
  if(hex && key === 'ink' && selectedUids().length){ editSelected('ink', hex, live); syncInspector(); return; }
  if(hex) valueEdit(key, [key === 'ink' ? {uid:S.layer, prop:'ink'} : {doc:true, prop:key}],
                    function(){ S[key] = hex; }, live);
  syncColorsUI();
  if(hex) render(false);
}
/* opacity of the text colour, 0..1, for every selected layer */
function setInkOpacity(value, live){
  var a = opacityOf(value);
  if(selectedUids().length){ editSelected('inkOpacity', a, live); syncInspector(); return; }
  valueEdit('inkOpacity', [{uid:S.layer, prop:'inkOpacity'}], function(){ S.inkOpacity = a; }, live);
  syncColorsUI();
  render(false);
}
/* what the picker edits for each swatch (color-picker.js) */
var COLOR_TARGETS = {
  ink:{opacity:true, contrast:true, read:inkShown,
       setHex:function(hex, live){ setColor('ink', hex, live); },
       setAlpha:function(a, live){ setInkOpacity(a, live); }},
  bg:{opacity:false, contrast:false, read:bgShown,
      setHex:function(hex, live){ setColor('bg', hex, live); }}
};
/* the layer's colour and the background trade places, as one step */
function swapColors(){
  if(!layerFocused()) return;
  valueEdit('swap', [{uid:S.layer, prop:'ink'}, {doc:true, prop:'bg'}],
            function(){ var bg = S.bg; S.bg = S.ink; S.ink = bg; });
  syncColorsUI(); render(false);
}
Object.keys(COLOR_ROWS).forEach(function(key){
  var row = COLOR_ROWS[key];
  var pick = document.getElementById(row.pick), hex = document.getElementById(row.hex);
  pick.addEventListener('click', function(){ toggleColorPicker(pick, COLOR_TARGETS[key]); });
  /* неверный код не применяется: поле возвращает прежнее значение */
  hex.addEventListener('change', function(){
    if(normalizeHex(hex.value)) setColor(key, hex.value);
    else syncColorsUI();
  });
  if(!row.alpha) return;
  /* opacity: a scrub (the field without focus) is live, typing applies on Enter or leaving the field */
  var alpha = document.getElementById(row.alpha);
  alpha.addEventListener('input', function(){
    var p = parsePercent(alpha.value);
    if(p !== null && document.activeElement !== alpha) setInkOpacity(p/100, true);
  });
  alpha.addEventListener('change', function(){
    var p = parsePercent(alpha.value);
    if(p !== null) setInkOpacity(p/100); else syncColorsUI();
  });
});
document.getElementById('swapColors').addEventListener('click', swapColors);
