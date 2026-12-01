/* Registry of parsed fonts: metrics per font, which font a text field uses. */
"use strict";

/* ---------- реестр шрифтов ---------- */
var FONTS = {};              /* id -> {id, name, font, metrics, size} */
var DEFAULT_FONT_ID = null;

/* идентификатор по содержимому: FNV-1a плюс длина. crypto.subtle не годится —
   страница должна открываться и с диска */
function fontId(buf){
  var b = new Uint8Array(buf), h = 0x811c9dc5;
  for(var i=0;i<b.length;i++){ h ^= b[i]; h = Math.imul(h, 0x01000193); }
  return 'f' + (h>>>0).toString(16) + '-' + b.length;
}
function familyName(f, fallback){
  var n = f.names || {};
  return (n.fullName && (n.fullName.ru||n.fullName.en)) ||
         (n.fontFamily && (n.fontFamily.ru||n.fontFamily.en)) || fallback;
}
/* бросает исключение на неразборчивом файле, реестр при этом не меняется */
function registerFont(buf, name){
  var id = fontId(buf);
  if(FONTS[id]) return FONTS[id];
  var f = opentype.parse(buf);
  return (FONTS[id] = {id:id, name:familyName(f, name), font:f, metrics:computeMetrics(f), size:buf.byteLength});
}
function setDefaultFont(id){
  DEFAULT_FONT_ID = FONTS[id] ? id : null;
  font = DEFAULT_FONT_ID ? FONTS[id].font : null;
}
function fontFor(L){
  return (L && L.font && FONTS[L.font]) || FONTS[DEFAULT_FONT_ID] || null;
}
function isFontMissing(L){ return !!(L && L.font && !FONTS[L.font]); }
/* доля кегля, занятая прописными */
function capKOf(fe){ return fe ? fe.metrics.cap/fe.metrics.upm : 0.7; }
