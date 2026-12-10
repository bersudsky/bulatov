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
    rulerBg:    token('--ruler-bg', '#FAFAFA'),
    rulerLine:  token('--ruler-tick', '#D1D1D6'),
    rulerText:  token('--ruler-text', '#8E8E93'),
    guide:      token('--guide', '#E0218A'),
    leading:    handle,
    labelBg:    token('--label-bg', '#0A66FF'),
    onAccent:   token('--on-accent', '#FFFFFF')
  };
}

var COLOR_FIELDS = {bg:['bgPick','bgHex'], ink:['inkPick','inkHex']};
function syncColorsUI(){
  Object.keys(COLOR_FIELDS).forEach(function(key){
    COLOR_FIELDS[key].forEach(function(id){ document.getElementById(id).value = S[key]; });
  });
}
/* text colour goes to every selected layer, the background to the document; a picker drag
   (live inputs, then change) is one undo step */
function setColor(key, value, live){
  var hex = normalizeHex(value);
  if(hex && key === 'ink' && selectedUids().length){ editSelected('ink', hex, live); syncColorsUI(); syncInspector(); return; }
  if(hex) valueEdit(key, [key === 'ink' ? {uid:S.layer, prop:'ink'} : {doc:true, prop:key}],
                    function(){ S[key] = hex; }, live);
  syncColorsUI();
  if(hex) render(false);
}
/* the layer's colour and the background trade places, as one step */
function swapColors(){
  if(!layerFocused()) return;
  valueEdit('swap', [{uid:S.layer, prop:'ink'}, {doc:true, prop:'bg'}],
            function(){ var bg = S.bg; S.bg = S.ink; S.ink = bg; });
  syncColorsUI(); render(false);
}
Object.keys(COLOR_FIELDS).forEach(function(key){
  var pick = document.getElementById(COLOR_FIELDS[key][0]);
  var hex = document.getElementById(COLOR_FIELDS[key][1]);
  pick.addEventListener('input', function(){ setColor(key, pick.value, true); });     /* a drag is one undo step */
  pick.addEventListener('change', function(){ setColor(key, pick.value); });
  /* неверный код не применяется: поле возвращает прежнее значение */
  hex.addEventListener('change', function(){ setColor(key, hex.value); });
});
document.getElementById('swapColors').addEventListener('click', swapColors);
