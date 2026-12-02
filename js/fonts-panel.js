/* Font group of the panel: pickers of the default font and the library list. */
"use strict";

/* ---------- общий шрифт и библиотека ---------- */
var fontPickHost = document.getElementById('fontPick');
var libListHost = document.getElementById('libList');
var libSummary = document.getElementById('libSummary');
var libArmed = null, libArmTimer = null;      /* семейство, ждущее второго нажатия */

function plural(n, one, many){ return n+' '+(n === 1 ? one : many); }
/* строки библиотеки: семейство, число начертаний, пометка «используется»; общий шрифт не удаляется */
function libraryRowsHTML(families, usedIds, defaultKey, armedKey){
  return families.map(function(f){
    var used = f.styles.some(function(s){ return usedIds.indexOf(s.id) >= 0; });
    var isDefault = f.key === defaultKey, armed = f.key === armedKey;
    var note = plural(f.styles.length, 'style', 'styles') + (isDefault ? ', default' : (used ? ', in use' : ''));
    return '<div class="lrow">'+
      '<span class="lname">'+escHtml(f.family)+'</span><span class="lnote hint">'+note+'</span>'+
      '<button type="button" class="lrm'+(armed ? ' armed' : '')+'" data-act="libdel" data-key="'+escHtml(f.key)+'"'+
        (isDefault ? ' disabled title="This is the default font"' : ' title="Remove from the library"')+'>'+
        (armed ? 'Remove?' : '×')+'</button></div>';
  }).join('');
}
function renderFontsPanel(){
  var fe = FONTS[DEFAULT_FONT_ID];
  fontPickHost.innerHTML = fe ?
    '<select class="fsel" data-pick="family" aria-label="Font family">'+familyOptionsHTML(familyKey(fe.family))+'</select>'+
    (styleSelectHTML(fe.id, 'class="fsel" data-pick="style"')) : '';
  libSummary.textContent = LIB.length ? 'Library ('+plural(groupFamilies(LIB).length, 'family', 'families')+')' : 'Library';
  libListHost.innerHTML = LIB.length ?
    libraryRowsHTML(groupFamilies(LIB), referencedFontIds(S.lines, PRESETS), fe ? familyKey(fe.family) : null, libArmed) :
    '<div class="hint">Fonts you add are kept here.</div>';
}
function removeFamily(key){
  var fam = groupFamilies(LIB).filter(function(f){ return f.key === key; })[0];
  var def = FONTS[DEFAULT_FONT_ID];
  if(!fam || (def && familyKey(def.family) === key)) return Promise.resolve(false);
  var ids = fam.styles.map(function(s){ return s.id; });
  ids.forEach(function(id){ libraryDrop(id); delete FONTS[id]; delete FONT_BYTES[id]; });
  return Promise.all(ids.map(function(id){ return fontStore.remove(id); }))
    .then(function(){ return saveLibrary(); })
    .then(function(){ buildLineRows(); refit(); renderFontsPanel(); return true; });
}
function chooseDefault(id){
  ensureFont(id).then(function(e){
    if(!e){ renderFontsPanel(); return; }
    useAsDefault(e);
    buildLineRows(); refit(); renderFontsPanel();
  });
}
fontPickHost.addEventListener('change', function(ev){
  var sel = ev.target, fe = FONTS[DEFAULT_FONT_ID];
  if(sel.tagName !== 'SELECT') return;
  if(sel.dataset.pick === 'style'){ chooseDefault(sel.value); return; }
  var fam = groupFamilies(LIB).filter(function(f){ return f.key === sel.value; })[0];
  if(fam) chooseDefault(pickStyle(fam.styles, fe ? {weight:fe.weight, italic:fe.italic} : {weight:400, italic:false}));
});
/* удаление — вторым нажатием: первое только спрашивает */
libListHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b || b.dataset.act !== 'libdel' || b.disabled) return;
  clearTimeout(libArmTimer);
  if(libArmed !== b.dataset.key){
    libArmed = b.dataset.key;
    libArmTimer = setTimeout(function(){ libArmed = null; renderFontsPanel(); }, 3000);
    renderFontsPanel();
    return;
  }
  libArmed = null;
  removeFamily(b.dataset.key);
});
