/* Cursor math for typing on the canvas. Pure functions in unwarped layout coordinates. */
"use strict";

/* ---------- курсор ---------- */
/* позиции внутри поля считаются в знаках (кодовых точках), перенос — тоже знак.
   Ряд поля: start — позиция его начала, stops — x перед каждой буквой и после последней */
function caretRows(rows, hits, xs, li){
  var out = [], at = 0;
  rows.forEach(function(r, i){
    var len = Array.from(r.text).length;
    if(r.li === li && xs[i]){
      var stops = hits.slice(at, at+len).map(function(h){ return h.x0; });
      stops.push(len ? xs[i].x1 : xs[i].x0);
      var cap = r.capK*r.size*r.vs;
      out.push({start:r.off, stops:stops, top:r.y - cap*1.12, bottom:r.y + cap*0.12});
    }
    at += len;
  });
  return out;
}
function caretPos(crows, index){
  var k = crows.length-1;
  while(k > 0 && crows[k].start > index) k--;
  var r = crows[k];
  return {k:k, x:r.stops[Math.max(0, Math.min(index - r.start, r.stops.length-1))]};
}
function nearestStop(row, x){
  var best = 0;
  row.stops.forEach(function(s, i){ if(Math.abs(s-x) < Math.abs(row.stops[best]-x)) best = i; });
  return row.start + best;
}
/* вверх и вниз по рядам поля; за крайним рядом — в начало или конец текста */
function caretVertical(crows, index, dir, wantX){
  var k = caretPos(crows, index).k + dir;
  if(k < 0) return 0;
  if(k >= crows.length){
    var last = crows[crows.length-1];
    return last.start + last.stops.length - 1;
  }
  return nearestStop(crows[k], wantX);
}
function selectionSpans(crows, a, b){
  var from = Math.min(a,b), to = Math.max(a,b), out = [];
  crows.forEach(function(r, k){
    var end = r.stops.length-1;
    var i = Math.max(0, Math.min(from - r.start, end)), j = Math.max(0, Math.min(to - r.start, end));
    if(j > i) out.push({k:k, x0:r.stops[i], x1:r.stops[j]});
  });
  return out;
}
/* segments — курсоры всех позиций уже на экране: {index, a, b} */
function caretHit(segments, p){
  var best = 0, bestD = Infinity;
  segments.forEach(function(s){
    var dx = s.b.x-s.a.x, dy = s.b.y-s.a.y, len = dx*dx+dy*dy;
    var t = len ? Math.max(0, Math.min(1, ((p.x-s.a.x)*dx + (p.y-s.a.y)*dy)/len)) : 0;
    var d = Math.hypot(s.a.x+dx*t-p.x, s.a.y+dy*t-p.y);
    if(d < bestD){ bestD = d; best = s.index; }
  });
  return best;
}
/* textarea считает в единицах UTF-16: эмодзи там занимает две позиции */
function cpIndex(text, u16){ return Array.from(text.slice(0, u16)).length; }
function u16Index(text, cp){ return Array.from(text).slice(0, cp).join('').length; }
function wordRange(text, cp){
  var chars = Array.from(text);
  function isWord(i){ return i >= 0 && i < chars.length && /[\p{L}\p{N}]/u.test(chars[i]); }
  var at = isWord(cp) ? cp : (isWord(cp-1) ? cp-1 : -1);
  if(at < 0) return [Math.min(cp, chars.length), Math.min(cp+1, chars.length)];
  var a = at, b = at+1;
  while(isWord(a-1)) a--;
  while(isWord(b)) b++;
  return [a, b];
}
