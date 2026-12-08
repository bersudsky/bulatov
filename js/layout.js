/* Text layout: fields and wrapped rows, line height, leading, kerning, glyph outlines. */
"use strict";

/* ---------- строки набора ---------- */
/* строка — самостоятельная сущность: свой текст, кегль, отступ, выключка */
function syncLines(){
  if(!S.lines || !S.lines.length) S.lines = [{text:'', scale:100, vscale:100, align:null, gap:100}];
  S.lines.forEach(function(L){ if(L.text===undefined) L.text=''; });
  if(S.main===undefined || S.main<0 || S.main>=S.lines.length) S.main = 0;
  return S.lines.length;
}
/* кегль строки — % от общего; отступ — просвет до предыдущей строки в % от общего кегля.
   Опорная строка стоит на нуле, остальные отсчитываются цепочкой от неё */
function lineLayout(){
  syncLines();
  return layoutRows(S.lines, S.main, {size:S.size, y:S.y, softLead:S.softLead, track:S.track, align:S.align});
}
/* the same layout for any list of fields: ctx = {size, y (baseline of the anchor field), softLead, track, align} */
function layoutRows(lines, main, ctx){
  /* два независимых интервала, оба в % от кегля своего ряда:
       L.gap   — интерлиньяж внутри поля, между рядами Shift+Enter
       L.space — зазор перед полем; S.softLead задаёт все такие зазоры разом */
  var out = [], mainRow = 0;
  var between = (ctx.softLead===undefined ? 120 : ctx.softLead);
  lines.forEach(function(L, li){
    var vs = Math.max(80, Math.min(120, L.vscale===undefined?100:L.vscale))/100;
    var scaleRel = L.scale/100;
    var parts = String(L.text).split('\n'), off = 0, fe = fontFor(L);
    if(li === main) mainRow = out.length;
    var coords = effectiveCoords(fe, (L.font && FONTS[L.font]) ? L.axes : DEFAULT_AXES);
    parts.forEach(function(t, k){
      out.push({text:t, size:ctx.size*scaleRel, track:(L.track===undefined ? ctx.track : L.track),
                align:(L.align||ctx.align), y:0, vs:vs,
                gap:(k===0 ? (L.space===undefined ? between : L.space) : L.gap), li:li, off:off, fe:fe, capK:capKOf(fe),
                axes:coords});
      off += Array.from(t).length + 1;   /* +1 — сам перенос */
    });
  });
  var m = mainRow;
  out[m].y = ctx.y || 0;
  /* интерлиньяж от кегля (как в Фигме), но с поправкой на сжатие букв:
     базовая едет вместе с высотой прописных, поэтому визуальный просвет
     между краями строк не зависит от «Высота всех строк» */
  for(var i=m+1;i<out.length;i++){
    var lead = (out[i].gap/100)*out[i].size;
    var shrink = out[i].capK*out[i].size*(1 - out[i].vs);   // насколько ниже стали буквы
    out[i].y = out[i-1].y + lead - shrink;
  }
  for(var j=m-1;j>=0;j--){
    var lead2 = (out[j+1].gap/100)*out[j+1].size;
    var shrink2 = out[j+1].capK*out[j+1].size*(1 - out[j+1].vs);
    out[j].y = out[j+1].y - lead2 + shrink2;
  }
  return out;
}

/* контуры одной буквы. Вся строка в opentype.js 2.x бывает не по силам шрифту с контекстными
   заменами (тот бросает «not yet supported») — тогда берём контур прямо у глифа */
function charCommands(fe, ch, x, y, size, coords){
  var opts = coords ? {kerning:false, variation:coords} : {kerning:false};
  try{
    return fe.font.getPath(ch, x, y, size, opts).commands;
  }catch(e){
    return fe.font.charToGlyph(ch).getPath(x, y, size, opts, fe.font).commands;
  }
}

/* ---------- контуры текста ---------- */
var LAYOUT_X = [];    /* фактические левый и правый край каждой строки */
var GLYPH_HIT = [];   /* боксы букв в координатах текста для клика */
var kernSel = null;   /* {li, j} выбранная буква для кернинга */
/* сжатие глифов по вертикали относительно базовой линии строки */
function squashY(cmds, base, vs){
  return cmds.map(function(c){
    var o={type:c.type};
    if(c.x!==undefined){ o.x=c.x; o.y=base+(c.y-base)*vs; }
    if(c.x1!==undefined){ o.x1=c.x1; o.y1=base+(c.y1-base)*vs; }
    if(c.x2!==undefined){ o.x2=c.x2; o.y2=base+(c.y2-base)*vs; }
    return o;
  });
}
/* advances and width of one row: font kerning (fontKern), manual kerning and tracking included */
function rowAdvances(ln, manualKern, fontKern){
  var f = ln.fe.font, sc = ln.size/f.unitsPerEm, trk = ln.track/100*ln.size;
  var chars = Array.from(ln.text);
  var glyphs = chars.map(function(c){return f.charToGlyph(c);});
  var adv=[], w=0;
  for(var i=0;i<glyphs.length;i++){
    /* вариативный шрифт: ширина зависит от координат, и общая буква хранит последнюю */
    var a = ((ln.axes ? f.variation.getTransform(glyphs[i], ln.axes).advanceWidth : glyphs[i].advanceWidth)||0)*sc;
    if(fontKern && i<glyphs.length-1){
      try{ a += f.getKerningValue(glyphs[i],glyphs[i+1])*sc; }catch(e){}
    }
    a += trk;
    if(manualKern[ln.off+i]) a += manualKern[ln.off+i]/100*ln.size;    // ручной кернинг после буквы i
    adv.push(a); w += a;
  }
  if(adv.length) w -= trk;
  return {chars:chars, adv:adv, w:w, ln:ln, trk:trk};
}
function columnWidth(data){
  return Math.max.apply(null, data.map(function(d){return d.w;}).concat([1]));
}
/* left edge of a row in a column of width maxW whose middle stands at x */
function rowLeft(d, maxW, x){
  var al = d.ln.align;
  return x - maxW/2 + (al==='center' ? (maxW-d.w)/2 : (al==='right' ? maxW-d.w : 0));
}
function buildPath(){
  var LL = lineLayout();
  GLYPH_HIT = [];
  var data = LL.map(function(ln){
    return rowAdvances(ln, (S.lines[ln.li] && S.lines[ln.li].kern) || {}, S.kern);
  });
  var maxW = columnWidth(data);
  var cmds = [];
  LAYOUT_X = [];
  data.forEach(function(d, li){
    /* середина колонки стоит в S.x: дальше все координаты уже холстовые */
    var x = rowLeft(d, maxW, S.x || 0), x0 = x;
    d.chars.forEach(function(ch,j){
      if(ch !== ' '){
        var cs = charCommands(d.ln.fe, ch, x, d.ln.y, d.ln.size, d.ln.axes);
        if(d.ln.vs !== 1) cs = squashY(cs, d.ln.y, d.ln.vs);
        for(var c=0;c<cs.length;c++) cmds.push(cs[c]);     /* concat копировал бы весь список на каждой букве */
      }
      GLYPH_HIT.push({li:d.ln.li, j:d.ln.off+j, last:(j===d.chars.length-1), x0:x, x1:x+d.adv[j],
                      yTop:d.ln.y-d.ln.size, yBot:d.ln.y+d.ln.size*0.3,
                      gapX:x+d.adv[j]});   // gapX — позиция стыка после буквы j
      x += d.adv[j];
    });
    LAYOUT_X[li] = {x0:x0, x1:x - d.trk};
  });
  return cmds;
}

function flatten(cmds, q){
  var step = 34/(q||QUALITY), subs=[], cur=null, px=0,py=0,sx=0,sy=0;
  function dist(ax,ay,bx,by){return Math.hypot(bx-ax,by-ay);}
  function nSeg(len,mn){ var n=Math.ceil(len/step); return Math.max(mn, Math.min(n,200)); }
  function close(){ if(cur && cur.pts.length>2) subs.push(cur); cur=null; }
  for(var i=0;i<cmds.length;i++){
    var c=cmds[i], a;
    if(c.type==='M'){ close(); cur={pts:[[c.x,c.y]], segs:[]}; px=sx=c.x; py=sy=c.y; }
    else if(!cur){ continue; }
    else if(c.type==='L'){
      a=cur.pts.length-1;
      var n=nSeg(dist(px,py,c.x,c.y),4);
      for(var k=1;k<=n;k++){var t=k/n;cur.pts.push([px+(c.x-px)*t, py+(c.y-py)*t]);}
      cur.segs.push({a:a,b:cur.pts.length-1,line:true});
      px=c.x;py=c.y;
    }
    else if(c.type==='C' || c.type==='Q'){
      a=cur.pts.length-1;
      var c1,c2,len;
      if(c.type==='C'){
        c1=[c.x1,c.y1]; c2=[c.x2,c.y2];
        len=dist(px,py,c.x1,c.y1)+dist(c.x1,c.y1,c.x2,c.y2)+dist(c.x2,c.y2,c.x,c.y);
      } else {
        c1=[px+2/3*(c.x1-px), py+2/3*(c.y1-py)];
        c2=[c.x+2/3*(c.x1-c.x), c.y+2/3*(c.y1-c.y)];
        len=dist(px,py,c.x1,c.y1)+dist(c.x1,c.y1,c.x,c.y);
      }
      var n2=nSeg(len,10);
      for(var k2=1;k2<=n2;k2++){ cur.pts.push(bez([px,py],c1,c2,[c.x,c.y],k2/n2)); }
      cur.segs.push({a:a,b:cur.pts.length-1,line:false});
      px=c.x;py=c.y;
    }
    else if(c.type==='Z'){
      if(cur){
        if(dist(px,py,sx,sy)>1e-6){
          a=cur.pts.length-1;
          var n3=nSeg(dist(px,py,sx,sy),4);
          for(var k3=1;k3<=n3;k3++){var t3=k3/n3;cur.pts.push([px+(sx-px)*t3, py+(sy-py)*t3]);}
          cur.segs.push({a:a,b:cur.pts.length-1,line:true});
        }
        close();
      }
      px=sx;py=sy;
    }
  }
  close();
  return subs;
}
