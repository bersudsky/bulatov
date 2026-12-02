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
function useAsDefault(entry){
  setDefaultFont(entry.id);
  showFontCard(fontLabel(entry));
  if(STORE && S.remember) fontStore.setDefault(entry.id);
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
  var d;
  try{ d = font.getPath(sample, 0, 0, 100, {kerning:true}); }catch(e){ return; }
  var bb;
  try{ bb = d.getBoundingBox(); }catch(e){ return; }
  if(!bb || !isFinite(bb.x1) || (bb.x2-bb.x1)<=0 || (bb.y2-bb.y1)<=0) return;
  var pad = 4;
  svg.setAttribute('viewBox',
    (bb.x1-pad)+' '+(bb.y1-pad)+' '+((bb.x2-bb.x1)+pad*2)+' '+((bb.y2-bb.y1)+pad*2));
  var el = document.createElementNS('http://www.w3.org/2000/svg','path');
  el.setAttribute('d', d.toPathData(2));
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
