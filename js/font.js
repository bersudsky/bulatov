/* Adding font files to the library and the font card. */
"use strict";

/* ---------- добавление шрифтов ---------- */
function fileBuffer(f){
  if(f.arrayBuffer) return f.arrayBuffer();
  return new Promise(function(ok, bad){
    var r = new FileReader();
    r.onload = function(){ ok(r.result); };
    r.onerror = function(){ bad(r.error); };
    r.readAsArrayBuffer(f);
  });
}
/* разобрать, внести в библиотеку и сохранить; null — файл не шрифт или не поддерживается */
function addFontBuffer(buf, name, pending){
  var entry;
  try{ entry = registerFont(buf, name); }catch(err){ return null; }
  pending.push(storeFont(entry, buf, false, true));
  return entry;
}
function useAsDefault(entry, axes){
  setDefaultFont(entry.id);
  setDefaultAxes(axes);
  showFontCard(fontLabel(entry));
  if(STORE && S.remember){ fontStore.setDefault(entry.id); fontStore.setDefaultAxes(DEFAULT_AXES); }
}
/* Файлы идут в библиотеку все. Ведущим становится обычное начертание: общим шрифтом
   (opts.asDefault или пока общего нет) или шрифтом поля (opts.field) */
function addFontFiles(files, opts){
  opts = opts || {};
  var list = [].slice.call(files || []);
  return Promise.all(list.map(function(f){
    return fileBuffer(f).then(function(buf){ return {name:f.name, buf:buf}; },
                              function(){ return {name:f.name, buf:null}; });
  })).then(function(read){
    var entries = [], failed = [], pending = [];
    read.forEach(function(r){
      var e = r.buf ? addFontBuffer(r.buf, r.name, pending) : null;
      if(e) entries.push(e); else failed.push(r.name);
    });
    var lead = pickRegular(entries), at = opts.field ? S.lines.indexOf(opts.field) : -1;
    if(lead && opts.field){
      if(at >= 0) setLineFont(at, lead.id);
    } else if(lead && (opts.asDefault || !DEFAULT_FONT_ID)){
      useAsDefault(lead);
      buildLineRows(); refit();
    } else if(lead){ buildLineRows(); }
    renderFontsPanel();
    if(!opts.field) document.getElementById('fontinfo').innerHTML = failed.length ?
      '<b style="color:var(--accent)">Can\u2019t read '+escHtml(failed.join(', '))+'.</b> If it\u2019s woff2, re-save it as ttf or otf.' : '';
    return Promise.all(pending).then(function(stored){
      saveLibrary();
      if(entries.length && STORE && S.remember){
        if(stored.indexOf(false) >= 0)
          memSay('Some fonts could not be stored — add them again after a refresh. Your states are still saved.');
        else memSay(entries.length === 1 ? 'Font added — '+kb(entries[0].size)+'.' : entries.length+' fonts added.');
      }
      return {entries:entries, failed:failed};
    });
  });
}
/* образец по буквам: контуры, границы и строка пути */
function sampleShape(fe, text, coords){
  var cmds = [], x = 0, upm = fe.font.unitsPerEm;
  Array.from(text).forEach(function(ch){
    var g = fe.font.charToGlyph(ch);
    var adv = coords ? fe.font.variation.getTransform(g, coords).advanceWidth : g.advanceWidth;
    try{ cmds = cmds.concat(charCommands(fe, ch, x, 0, 100, coords)); }catch(e){}
    x += (adv||0) * 100/upm;
  });
  var x1=1e9, y1=1e9, x2=-1e9, y2=-1e9, d='';
  function n(v){ return Math.round(v*100)/100; }
  cmds.forEach(function(c){
    [['x','y'],['x1','y1'],['x2','y2']].forEach(function(k){
      if(typeof c[k[0]] !== 'number') return;
      x1 = Math.min(x1, c[k[0]]); x2 = Math.max(x2, c[k[0]]);
      y1 = Math.min(y1, c[k[1]]); y2 = Math.max(y2, c[k[1]]);
    });
    d += c.type === 'Z' ? 'Z' : c.type + [c.x1, c.y1, c.x2, c.y2, c.x, c.y]
      .filter(function(v){ return v !== undefined; }).map(n).join(' ');
  });
  if(!isFinite(x1) || x2-x1 <= 0 || y2-y1 <= 0) return null;
  return {d:d, bb:{x1:x1, y1:y1, x2:x2, y2:y2}};
}
/* карточка шрифта: имя плюс образец, набранный самим шрифтом */
function hasAll(t){
  for(var i=0;i<t.length;i++){
    if(t[i]===' ') continue;
    if(!font.charToGlyphIndex(t[i])) return false;
  }
  return true;
}
function showFontCard(fam){
  document.getElementById('fontinfo').textContent = '';
  document.getElementById('dropEmpty').hidden = true;
  document.getElementById('dropLoaded').hidden = false;
  var nameEl = document.getElementById('fontName');
  nameEl.textContent = fam;
  nameEl.title = fam;

  var svg = document.getElementById('fontSample');
  svg.innerHTML = '';
  var sample = ['AaBbCc', 'АаБбВв', fam].filter(hasAll)[0];
  if(!sample) return;
  /* вариативному шрифту нужны явные координаты: без них буквы получаются пустыми */
  var sp = sampleShape(FONTS[DEFAULT_FONT_ID], sample, effectiveCoords(FONTS[DEFAULT_FONT_ID], DEFAULT_AXES));
  if(!sp) return;
  var bb = sp.bb;
  var pad = 4;
  svg.setAttribute('viewBox',
    (bb.x1-pad)+' '+(bb.y1-pad)+' '+((bb.x2-bb.x1)+pad*2)+' '+((bb.y2-bb.y1)+pad*2));
  var el = document.createElementNS('http://www.w3.org/2000/svg','path');
  el.setAttribute('d', sp.d);
  el.setAttribute('fill','currentColor');
  svg.appendChild(el);
}
var drop=document.getElementById('drop'), fileInput=document.getElementById('file');
drop.addEventListener('click',function(){fileInput.click();});
fileInput.addEventListener('change',function(){ addFontFiles(this.files, {asDefault:true}); });
['dragenter','dragover'].forEach(function(e){
  drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over');});
});
['dragleave','drop'].forEach(function(e){
  drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('over');});
});
window.addEventListener('dragover',function(e){e.preventDefault();});
window.addEventListener('drop',function(e){
  e.preventDefault();
  if(e.dataTransfer.files.length) addFontFiles(e.dataTransfer.files, {asDefault:true});
});
