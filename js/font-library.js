/* Registry of parsed fonts and the font library: metrics per font, styles, which font a field uses. */
"use strict";

/* ---------- реестр шрифтов ---------- */
var FONTS = {};              /* id -> {id, name, family, style, weight, italic, font, metrics, size} */
var DEFAULT_FONT_ID = null;
var DEFAULT_AXES = null;     /* координаты осей общего шрифта; null — по умолчанию */
var META_V = 2;              /* версия описания в индексе: 2 — оси и имена 2.x */
var LIB = [];                /* библиотека: {id, name, family, style, weight, italic, size} */
var INSTALLED = [];          /* семейства, установленные на компьютере (local-fonts.js); не сохраняются */

/* идентификатор по содержимому: FNV-1a плюс длина. crypto.subtle не годится —
   страница должна открываться и с диска */
function fontId(buf){
  var b = new Uint8Array(buf), h = 0x811c9dc5;
  for(var i=0;i<b.length;i++){ h ^= b[i]; h = Math.imul(h, 0x01000193); }
  return 'f' + (h>>>0).toString(16) + '-' + b.length;
}
/* opentype.js 1.x хранит имена плоско, 2.x — по платформам. Приводим к плоскому виду:
   Windows главнее, остальное дополняет языки, которых у неё нет */
function flatNames(f){
  var n = f.names || {};
  if(!n.windows && !n.macintosh && !n.unicode) return n;
  var out = {};
  ['unicode','macintosh','windows'].forEach(function(p){
    Object.keys(n[p] || {}).forEach(function(k){ out[k] = Object.assign({}, out[k], n[p][k]); });
  });
  return out;
}
function familyName(f, fallback){
  var n = flatNames(f);
  return (n.fullName && (n.fullName.ru||n.fullName.en)) ||
         (n.fontFamily && (n.fontFamily.ru||n.fontFamily.en)) || fallback;
}
function nameIn(n){
  if(!n) return '';
  return n.en || n.ru || n[Object.keys(n)[0]] || '';
}
/* семейство, начертание, вес и наклон — как в таблице имён и OS/2 */
function fontMeta(f, fallback){
  var n = flatNames(f), os2 = (f.tables && f.tables.os2) || {};
  var style = nameIn(n.preferredSubfamily) || nameIn(n.fontSubfamily) || 'Regular';
  return {
    family: nameIn(n.preferredFamily) || nameIn(n.fontFamily) || String(fallback||'').replace(/\.[^.]+$/, '') || 'Font',
    style: style,
    weight: os2.usWeightClass || 400,
    italic: !!((os2.fsSelection & 1) || /italic|oblique/i.test(style))
  };
}
/* opentype.js отказывается от всего шрифта, если натыкается на таблицу cmap незнакомого формата,
   хотя рядом лежит пригодная (Helvetica, Menlo в macOS). Копия файла без таких записей;
   null — убирать нечего, не останется ничего пригодного или это не sfnt */
function readableCmap(buf){
  try{
    var head = new DataView(buf).getUint32(0);
    if(head !== 0x00010000 && head !== 0x74727565 && head !== 0x4f54544f) return null;
    var out = buf.slice(0), v = new DataView(out), table = 0;
    for(var t=0;t<v.getUint16(4);t++) if(v.getUint32(12+t*16) === 0x636d6170) table = v.getUint32(12+t*16+8);
    if(!table) return null;
    var n = v.getUint16(table+2), keep = [], unicode = false;
    for(var i=0;i<n;i++){
      var at = table+4+i*8, platform = v.getUint16(at), encoding = v.getUint16(at+2), offset = v.getUint32(at+4);
      var format = v.getUint16(table+offset);
      if(format === 4 || format === 12 || format === 14 || (format === 0 && platform === 1 && encoding === 0)){
        keep.push([platform, encoding, offset]);
        if((platform === 0 || platform === 3) && (format === 4 || format === 12)) unicode = true;
      }
    }
    if(keep.length === n || !unicode) return null;
    keep.forEach(function(r, i){
      var at = table+4+i*8;
      v.setUint16(at, r[0]); v.setUint16(at+2, r[1]); v.setUint32(at+4, r[2]);
    });
    v.setUint16(table+2, keep.length);
    return out;
  }catch(e){ return null; }
}
function parseFont(buf){
  try{ return opentype.parse(buf); }
  catch(e){
    var repaired = readableCmap(buf);
    if(!repaired) throw e;
    return opentype.parse(repaired);
  }
}
/* бросает исключение на неразборчивом файле и на отвергнутом accept, реестр при этом не меняется */
function registerFont(buf, name, accept){
  var id = fontId(buf);
  if(FONTS[id]) return FONTS[id];
  var f = parseFont(buf);
  if(accept && !accept(f)) throw new Error('rejected');
  var m = fontMeta(f, name), v = fontAxes(f);
  var entry = (FONTS[id] = {id:id, name:familyName(f, name), family:m.family, style:m.style, weight:m.weight,
                            italic:m.italic, axes:v.axes, instances:v.instances,
                            font:f, metrics:computeMetrics(f), size:buf.byteLength});
  libraryPut(entry);
  return entry;
}
/* оси и именованные начертания вариативного шрифта; у обычного — пусто */
function fontAxes(f){
  var fv = f.variation && f.tables && f.tables.fvar;
  if(!fv) return {axes:[], instances:[]};
  return {
    axes: fv.axes.map(function(a){
      return {tag:a.tag, name:nameIn(a.name) || a.tag, min:a.minValue, def:a.defaultValue, max:a.maxValue};
    }),
    instances: (fv.instances || []).map(function(i){ return {name:nameIn(i.name), coords:i.coordinates}; })
      .filter(function(i){ return i.name; })
  };
}
/* полные координаты в пределах осей; у обычного шрифта их нет. Всегда полные: читающая
   сторона шрифта меняет ширину общей буквы, и недостающие оси достались бы от прошлого вызова */
function effectiveCoords(entry, axes){
  if(!entry || !entry.axes || !entry.axes.length) return null;
  var out = {};
  entry.axes.forEach(function(a){
    var v = (axes && typeof axes[a.tag] === 'number' && isFinite(axes[a.tag])) ? axes[a.tag] : a.def;
    out[a.tag] = Math.max(a.min, Math.min(a.max, v));
  });
  return out;
}
function withAxis(entry, axes, tag, value){
  var base = effectiveCoords(entry, axes), n = parseFloat(value);
  if(!base || !isFinite(n)) return base;
  base[tag] = n;
  return effectiveCoords(entry, base);
}
/* вес и ширину ищут первыми — их ждут от списка осей */
var AXIS_ORDER = ['wght','wdth','slnt','ital','opsz'];
function axesInOrder(entry){
  return entry.axes.slice().sort(function(a,b){
    var i = AXIS_ORDER.indexOf(a.tag), j = AXIS_ORDER.indexOf(b.tag);
    return (i<0 ? 99 : i) - (j<0 ? 99 : j);
  });
}

/* подпись в карточке и подсказках: семейство и начертание, а не полное имя на языке шрифта */
function fontLabel(e){ return e.family + (e.style && e.style !== 'Regular' ? ' '+e.style : ''); }

/* ---------- библиотека ---------- */
function libraryPut(e){
  var meta = {id:e.id, name:e.name, family:e.family, style:e.style, weight:e.weight, italic:e.italic, size:e.size,
              axes:e.axes, instances:e.instances, v:META_V};
  for(var i=0;i<LIB.length;i++) if(LIB[i].id === e.id){
    var old = LIB[i];
    if(old.sys){ meta.sys = old.sys; meta.family = e.family = old.sys; }
    if(old.ps) meta.ps = old.ps;
    LIB[i] = meta; return;
  }
  LIB.push(meta);
}
/* шрифт взят из установленных: ps — какие начертания уже в библиотеке; family — имя семейства,
   под которым его знает компьютер (null — оставить своё). Оно переживает повторный разбор файла */
function libraryAdopt(entry, family, ps){
  var m = LIB.filter(function(x){ return x.id === entry.id; })[0];
  if(!m) return;
  if(family) m.sys = m.family = entry.family = family;
  if(!m.ps) m.ps = [];
  if(m.ps.indexOf(ps) < 0) m.ps.push(ps);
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
    var inst = (m.axes && m.axes.length) ? (m.instances || []) : [];
    if(inst.length) inst.forEach(function(i){
      var c = i.coords || {};
      by[k].styles.push({id:m.id, axes:c, label:i.name, weight:c.wght || m.weight,
                         italic:c.ital === 1 || c.slnt < 0 || /italic|oblique/i.test(i.name)});
    });
    else by[k].styles.push({id:m.id, axes:null, label:m.style, weight:m.weight, italic:m.italic});
  });
  return sortFamilies(order.map(function(k){ return by[k]; }));
}
function sortStyles(styles){
  return styles.sort(function(a,b){
    return (a.weight-b.weight) || ((a.italic?1:0)-(b.italic?1:0)) || ((a.wide?1:0)-(b.wide?1:0));
  });
}
function sortFamilies(out){
  out.sort(function(a,b){ return a.family.localeCompare(b.family); });
  out.forEach(function(f){
    sortStyles(f.styles);
    var seen = {};
    f.styles.forEach(function(s){
      seen[s.label] = (seen[s.label]||0) + 1;
      if(seen[s.label] > 1) s.label += ' ('+seen[s.label]+')';
    });
  });
  return out;
}
function styleKey(label){ return String(label||'').toLowerCase().replace(/[\s_-]+/g, ''); }
/* всё, что можно выбрать: библиотека и установленное. Семейство, что есть и там и там, одно:
   к начертаниям библиотеки добавляются те установленные, которых в ней нет */
function allFamilies(){
  var out = groupFamilies(LIB);
  if(!INSTALLED.length) return out;
  var taken = {}, by = {};
  LIB.forEach(function(m){ (m.ps||[]).forEach(function(p){ taken[p] = 1; }); });
  out.forEach(function(f){ by[f.key] = f; });
  INSTALLED.forEach(function(f){
    var own = by[f.key];
    if(!own){ out.push(f); return; }
    var have = {};
    own.styles.forEach(function(s){ have[styleKey(s.label)] = 1; });
    own.styles = sortStyles(own.styles.concat(f.styles.filter(function(s){
      return !taken[s.local] && !have[styleKey(s.label)];
    })));
  });
  return out.sort(function(a,b){ return a.family.localeCompare(b.family); });
}
/* значение пункта списка начертаний: файл, а у вариативного ещё и координаты */
function axesKey(a){
  return Object.keys(a).sort().map(function(t){ return t+'='+a[t]; }).join(',');
}
function styleValue(s){ return s.local ? 'local:'+s.local : (s.axes ? s.id+'|'+axesKey(s.axes) : s.id); }
function parseStyleValue(v){
  var at = String(v).indexOf('|');
  if(at < 0) return {id:v, axes:null};
  var axes = {};
  v.slice(at+1).split(',').forEach(function(p){ var kv = p.split('='); axes[kv[0]] = parseFloat(kv[1]); });
  return {id:v.slice(0, at), axes:axes};
}
/* ближайшее начертание: тот же наклон важнее, дальше — ближайший вес. Возвращает значение пункта */
function pickStyle(styles, want){
  var best = null, bestScore = Infinity;
  styles.forEach(function(s){
    var score = Math.abs(s.weight - want.weight) + (s.italic === !!want.italic ? 0 : 1000) + (s.wide ? 1 : 0);
    if(score < bestScore){ best = s; bestScore = score; }
  });
  return best && styleValue(best);
}
/* из нескольких добавленных файлов ведущим становится обычное начертание */
function pickRegular(entries){
  var id = pickStyle(entries.map(function(e){ return {id:e.id, weight:e.weight, italic:e.italic}; }),
                     {weight:400, italic:false});
  return entries.filter(function(e){ return e.id === id; })[0] || null;
}
function setDefaultAxes(a){ DEFAULT_AXES = a || null; }
function setDefaultFont(id){
  DEFAULT_FONT_ID = FONTS[id] ? id : null;
  font = DEFAULT_FONT_ID ? FONTS[id].font : null;
}
function fontFor(L){
  return (L && L.font && FONTS[L.font]) || FONTS[DEFAULT_FONT_ID] || null;
}
function plural(n, one, many){ return n+' '+(n === 1 ? one : many); }
function isFontMissing(L){ return !!(L && L.font && !FONTS[L.font]); }
/* доля кегля, занятая прописными */
function capKOf(fe){ return fe ? fe.metrics.cap/fe.metrics.upm : 0.7; }
