/* Adding font files to the library. */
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
  if(STORE && S.remember){ fontStore.setDefault(entry.id); fontStore.setDefaultAxes(DEFAULT_AXES); }
}
/* The default font is stored outside the document, so it has its own undo step: {op:'deffont'}.
   A gesture (an axis scrub: live calls, then one without) is one step; one that ends where it
   started is none */
var DEFAULT_STEP = null;
function defaultFontStep(){ return JSON.stringify({op:'deffont', id:DEFAULT_FONT_ID, axes:DEFAULT_AXES}); }
function changeDefaultFont(entry, axes, live){
  if(!entry) return;
  var before = defaultFontStep();
  if(DEFAULT_STEP && UNDO[UNDO.length-1] !== DEFAULT_STEP) DEFAULT_STEP = null;
  useAsDefault(entry, axes);
  if(!DEFAULT_STEP && defaultFontStep() !== before){ DEFAULT_STEP = before; pushUndo(before); }
  if(live) return;
  if(DEFAULT_STEP && UNDO[UNDO.length-1] === DEFAULT_STEP && defaultFontStep() === DEFAULT_STEP) UNDO.pop();
  DEFAULT_STEP = null;
}
/* a font removed from the library since cannot come back as the default: the step does nothing */
function restoreDefaultFont(u){
  DEFAULT_STEP = null;
  if(!u.id || !FONTS[u.id]) return;
  useAsDefault(FONTS[u.id], u.axes);
  settle(); renderFontsPanel();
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
    var lead = pickRegular(entries);
    if(lead && opts.selection){
      setSelectionFont(lead.id, null);
    } else if(lead && opts.field){
      setFieldFont(opts.field, lead.id);
    } else if(lead && (opts.asDefault || !DEFAULT_FONT_ID)){
      if(DEFAULT_FONT_ID) changeDefaultFont(lead, null); else useAsDefault(lead);
      settle();
    } else if(lead){ render(); }
    renderFontsPanel();
    if(failed.length) showMessage('Can\u2019t read '+failed.join(', ')+'. If it\u2019s woff2, re-save it as ttf or otf.', 'error');
    if(!opts.field && !opts.selection) document.getElementById('fontinfo').innerHTML = failed.length ?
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
var fileInput = document.getElementById('file');
fileInput.addEventListener('change',function(){ addFontFiles(this.files, {asDefault:true}); });
window.addEventListener('dragover',function(e){e.preventDefault();});
window.addEventListener('drop',function(e){
  e.preventDefault();
  if(e.dataTransfer.files.length) addFontFiles(e.dataTransfer.files, {asDefault:true});
});
