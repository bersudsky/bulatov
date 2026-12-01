/* Font metrics (cap height, x-height, ascender, descender) and the Vertical trim frame. */
"use strict";

/* ---------- метрики шрифта ---------- */
function glyphBox(font, chars){
  for(var i=0;i<chars.length;i++){
    var idx = font.charToGlyphIndex(chars[i]);
    if(!idx) continue;
    try{
      var bb = font.glyphs.get(idx).getBoundingBox();
      if(bb && isFinite(bb.y1) && isFinite(bb.y2) && (bb.y2-bb.y1)>0) return bb;
    }catch(e){}
  }
  return null;
}
function computeMetrics(font){
  var os2 = (font.tables && font.tables.os2) || {};
  var flatCap = glyphBox(font, ['Н','H','Е','E','П','I','B','Т']);
  var flatX   = glyphBox(font, ['н','x','и','z','п','v']);
  var tallAsc = glyphBox(font, ['б','l','h','k','b','d','f']);
  var deep    = glyphBox(font, ['у','р','p','y','g','q','ц','щ','j']);
  /* измерение по плоским глифам надёжнее OS/2 — её часто заполняют небрежно */
  var cap = (flatCap ? flatCap.y2 : 0) || (os2.sCapHeight>0 ? os2.sCapHeight : 0) || font.ascender*0.7;
  var xh  = (flatX ? flatX.y2 : 0)  || (os2.sxHeight>0 ? os2.sxHeight : 0)  || cap*0.72;
  var asc = tallAsc ? Math.max(tallAsc.y2, cap) : font.ascender;
  /* та же проверка для верха: если «строчные» или «выносные» практически совпали
     с прописными, значит их не измерить — лишние линии только путают классификацию */
  if(asc < cap + 0.02*font.unitsPerEm) asc = cap;
  if(xh > cap - 0.02*font.unitsPerEm) xh = cap;
  var descRaw = deep ? Math.min(deep.y1, 0) : font.descender;
  /* у титульных гарнитур в слотах строчных часто лежат прописные: измеренная
     «глубина» тогда равна овершуту, а не выносному элементу. Настоящий выносной
     уходит на 150–250‰ em, овершут — на 10–30‰, поэтому отсекаем по 60‰. */
  var desc = descRaw < -0.06*font.unitsPerEm ? descRaw : 0;
  return {cap:cap, xh:xh, asc:asc, desc:desc, upm:font.unitsPerEm};
}
/* Вертикальные границы — от линии прописных до базовой, а не по крайним точкам. */
function metricExtents(){
  if(!font) return null;
  var LL = lineLayout().filter(function(ln){ return ln.fe; });
  var minY=1e9, maxY=-1e9, used=false;

  if(S.capBox){
    /* только прописные: рамка от линии прописных до базовой, выносные и овершуты
       снаружи — высота не зависит от того, какие буквы набраны */
    LL.forEach(function(ln){
      var hasGlyph = false;
      Array.from(ln.text).forEach(function(ch){
        if(!ch.trim()) return;
        if(ln.fe.font.charToGlyphIndex(ch)) hasGlyph = true;
      });
      if(!hasGlyph) return;
      used = true;
      var m = ln.fe.metrics, k = ln.size/m.upm*ln.vs;
      var ty = ln.y - m.cap*k;
      if(ty < minY) minY = ty;
      if(ln.y > maxY) maxY = ln.y;
    });
    return used ? {top:minY, bottom:maxY} : null;
  }

  /* по всем опорным линиям: каждый глиф относится к своей линии, рамка
     захватывает выносные, но овершуты и подрезки остаются снаружи */
  function topRefsOf(m){
    var refs=[];
    [m.cap, m.xh, m.asc].forEach(function(v){
      if(!refs.some(function(r){ return Math.abs(r-v)<=1; })) refs.push(v);
    });
    return refs;
  }
  function nearestRef(refs, v){
    var bv=refs[0], bd=Infinity;
    for(var i=0;i<refs.length;i++){ var d=Math.abs(refs[i]-v); if(d<bd){ bd=d; bv=refs[i]; } }
    return bv;
  }
  LL.forEach(function(ln){
    var m = ln.fe.metrics, k = ln.size/m.upm*ln.vs, base = ln.y;
    var topRefs = topRefsOf(m), hasDesc = m.desc < -1;
    Array.from(ln.text).forEach(function(ch){
      if(!ch.trim()) return;
      var idx = ln.fe.font.charToGlyphIndex(ch); if(!idx) return;
      var bb; try{ bb = ln.fe.font.glyphs.get(idx).getBoundingBox(); }catch(e){ return; }
      if(!bb || !isFinite(bb.y1) || !isFinite(bb.y2) || (bb.y2-bb.y1)<=0) return;
      used = true;
      /* на линию выносных глиф уходит только если опустился заметно ниже
         половины пути до неё — иначе это овершут круглой, место ему на базовой */
      var deepGlyph = hasDesc && bb.y1 < 0.45*m.desc;
      var ty = base - nearestRef(topRefs, bb.y2)*k;
      var by = base - (deepGlyph ? m.desc : 0)*k;
      if(ty < minY) minY = ty;
      if(by > maxY) maxY = by;
    });
  });
  return used ? {top:minY, bottom:maxY} : null;
}
