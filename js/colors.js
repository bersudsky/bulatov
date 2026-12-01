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
/* служебные цвета холста выбираются по яркости фона */
function chrome(){
  var light = isLightColor(S.bg);
  return {
    light:      light,
    mesh:       light ? 'rgba(37,69,245,.35)' : 'rgba(120,140,255,.32)',
    fontLine:   light ? 'rgba(196,110,0,.85)' : 'rgba(255,176,32,.85)',
    measure:    light ? 'rgba(196,110,0,.95)' : 'rgba(255,176,32,.95)',
    whisker:    light ? 'rgba(25,26,30,.35)' : 'rgba(255,255,255,.28)',
    handleFill: S.bg,
    rulerBg:    light ? '#ffffff' : '#222228',
    rulerLine:  light ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.18)',
    rulerText:  light ? '#6b6c75' : '#9a9ba4',
    guide:      light ? '#d10f8a' : '#ff4fc3',
    leading:    light ? '#0a8f6a' : '#35e0ac'
  };
}

var COLOR_FIELDS = {bg:['bgPick','bgHex'], ink:['inkPick','inkHex']};
function syncColorsUI(){
  Object.keys(COLOR_FIELDS).forEach(function(key){
    COLOR_FIELDS[key].forEach(function(id){ document.getElementById(id).value = S[key]; });
  });
}
function setColor(key, value){
  var hex = normalizeHex(value);
  if(hex) S[key] = hex;
  syncColorsUI();
  if(hex) render(false);
}
Object.keys(COLOR_FIELDS).forEach(function(key){
  var pick = document.getElementById(COLOR_FIELDS[key][0]);
  var hex = document.getElementById(COLOR_FIELDS[key][1]);
  pick.addEventListener('input', function(){ setColor(key, pick.value); });
  /* неверный код не применяется: поле возвращает прежнее значение */
  hex.addEventListener('change', function(){ setColor(key, hex.value); });
});
document.getElementById('swapColors').addEventListener('click', function(){
  var bg = S.bg; S.bg = S.ink; S.ink = bg;
  syncColorsUI(); render(false);
});
