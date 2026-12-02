/* Registry of parsed fonts and the font library: metrics per font, styles, which font a field uses. */
"use strict";

/* ---------- реестр шрифтов ---------- */
var FONTS = {};              /* id -> {id, name, family, style, weight, italic, font, metrics, size} */
var DEFAULT_FONT_ID = null;
var LIB = [];                /* библиотека: {id, name, family, style, weight, italic, size} */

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
function nameIn(n){
  if(!n) return '';
  return n.en || n.ru || n[Object.keys(n)[0]] || '';
}
/* семейство, начертание, вес и наклон — как в таблице имён и OS/2 */
function fontMeta(f, fallback){
  var n = f.names || {}, os2 = (f.tables && f.tables.os2) || {};
  var style = nameIn(n.preferredSubfamily) || nameIn(n.fontSubfamily) || 'Regular';
  return {
    family: nameIn(n.preferredFamily) || nameIn(n.fontFamily) || String(fallback||'').replace(/\.[^.]+$/, '') || 'Font',
    style: style,
    weight: os2.usWeightClass || 400,
    italic: !!((os2.fsSelection & 1) || /italic|oblique/i.test(style))
  };
}
/* бросает исключение на неразборчивом файле, реестр при этом не меняется */
function registerFont(buf, name){
  var id = fontId(buf);
  if(FONTS[id]) return FONTS[id];
  var f = opentype.parse(buf), m = fontMeta(f, name);
  var entry = (FONTS[id] = {id:id, name:familyName(f, name), family:m.family, style:m.style, weight:m.weight,
                            italic:m.italic, font:f, metrics:computeMetrics(f), size:buf.byteLength});
  libraryPut(entry);
  return entry;
}

/* подпись в карточке и подсказках: семейство и начертание, а не полное имя на языке шрифта */
function fontLabel(e){ return e.family + (e.style && e.style !== 'Regular' ? ' '+e.style : ''); }

/* ---------- библиотека ---------- */
function libraryPut(e){
  var meta = {id:e.id, name:e.name, family:e.family, style:e.style, weight:e.weight, italic:e.italic, size:e.size};
  for(var i=0;i<LIB.length;i++) if(LIB[i].id === e.id){ LIB[i] = meta; return; }
  LIB.push(meta);
}
function libraryDrop(id){ LIB = LIB.filter(function(m){ return m.id !== id; }); }
function familyKey(name){ return String(name||'').trim().toLowerCase(); }
/* семейства по алфавиту; внутри — по весу, прямые перед наклонными. Одинаковые
   подписи нумеруются, чтобы их можно было различить */
function groupFamilies(lib){
  var by = {}, order = [];
  lib.forEach(function(m){
    var k = familyKey(m.family);
    if(!by[k]){ by[k] = {key:k, family:m.family, styles:[]}; order.push(k); }
    by[k].styles.push({id:m.id, label:m.style, weight:m.weight, italic:m.italic});
  });
  var out = order.map(function(k){ return by[k]; });
  out.sort(function(a,b){ return a.family.localeCompare(b.family); });
  out.forEach(function(f){
    f.styles.sort(function(a,b){ return (a.weight-b.weight) || ((a.italic?1:0)-(b.italic?1:0)); });
    var seen = {};
    f.styles.forEach(function(s){
      seen[s.label] = (seen[s.label]||0) + 1;
      if(seen[s.label] > 1) s.label += ' ('+seen[s.label]+')';
    });
  });
  return out;
}
/* ближайшее начертание: тот же наклон важнее, дальше — ближайший вес */
function pickStyle(styles, want){
  var best = null, bestScore = Infinity;
  styles.forEach(function(s){
    var score = Math.abs(s.weight - want.weight) + (s.italic === !!want.italic ? 0 : 1000);
    if(score < bestScore){ best = s; bestScore = score; }
  });
  return best && best.id;
}
/* из нескольких добавленных файлов ведущим становится обычное начертание */
function pickRegular(entries){
  var id = pickStyle(entries.map(function(e){ return {id:e.id, weight:e.weight, italic:e.italic}; }),
                     {weight:400, italic:false});
  return entries.filter(function(e){ return e.id === id; })[0] || null;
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
