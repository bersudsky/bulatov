/* Per-field font picker inside the text blocks: select, file dialog, file drop. */
"use strict";

/* ---------- шрифт поля ---------- */
var fieldFileInput = document.getElementById('fieldFile');
var fieldFileTarget = null;     /* само поле, а не номер: пока читается файл, порядок может измениться */

function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
}
function fieldFontHTML(L){
  function opt(value, label){
    return '<option value="'+escHtml(value)+'"'+((L.font||'')===value ? ' selected' : '')+'>'+escHtml(label)+'</option>';
  }
  var missing = isFontMissing(L);
  return '<div class="lfont'+(missing ? ' missing' : '')+'">'+
    '<select data-f="font" aria-label="Field font">'+
      opt('', 'Default font')+
      Object.keys(FONTS).map(function(id){ return opt(id, FONTS[id].name); }).join('')+
      (missing ? opt(L.font, 'Missing: '+(L.fontName || 'font')) : '')+
    '</select>'+
    '<button type="button" class="lload" data-act="loadfont" title="Load a font file for this field">Load</button>'+
    '</div>';
}
/* высота прописных в px при смене шрифта сохраняется */
function setLineFont(i, id){
  var L = S.lines[i]; if(!L) return;
  var px = lineCapExact(L);
  L.font = id || null;
  L.fontName = (id && FONTS[id]) ? FONTS[id].name : '';
  L.scale = capPxToScale(px, L);
  kernSel = null;
  buildLineRows(); refit();
}
function assignFontFile(i, file){
  var L = S.lines[i]; if(!L || !file) return;
  var reader = new FileReader();
  reader.onload = function(){
    var entry;
    try{ entry = registerFont(reader.result, file.name); }
    catch(e){
      buildLineRows();                        /* выбор в списке возвращается к прежнему */
      var row = lineHost.children[S.lines.indexOf(L)];
      if(row) row.querySelector('.lfont').insertAdjacentHTML('afterend',
        '<div class="hint lfont-err">Can’t read this file. If it’s woff2, re-save it as ttf or otf.</div>');
      return;
    }
    var at = S.lines.indexOf(L); if(at < 0) return;
    storeFont(entry, reader.result, false);
    setLineFont(at, entry.id);
  };
  reader.readAsArrayBuffer(file);
}
lineHost.addEventListener('change', function(ev){
  var sel = ev.target;
  if(sel.tagName !== 'SELECT' || sel.dataset.f !== 'font') return;
  var i = rowIndex(sel); if(i<0) return;
  setLineFont(i, sel.value || null);
});
/* окно выбора файла браузер открывает только прямо из щелчка —
   из смены значения в списке оно молча не появлялось */
lineHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b || b.dataset.act !== 'loadfont') return;
  var i = rowIndex(b); if(i<0) return;
  fieldFileTarget = S.lines[i];
  fieldFileInput.value = '';
  fieldFileInput.click();
});
fieldFileInput.addEventListener('change', function(){
  assignFontFile(S.lines.indexOf(fieldFileTarget), this.files[0]);
});
/* файл, брошенный на блок поля, достаётся этому полю и не доходит до общего обработчика */
lineHost.addEventListener('drop', function(ev){
  if(dragRow !== null || !ev.dataTransfer.files.length) return;
  var block = ev.target.closest('.lblock'); if(!block) return;
  ev.preventDefault(); ev.stopPropagation();
  assignFontFile(+block.dataset.i, ev.dataTransfer.files[0]);
});
lineHost.addEventListener('dragover', function(ev){
  if(dragRow === null) ev.preventDefault();
});
