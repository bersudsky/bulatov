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
function defaultPickHTML(){
  var fe = FONTS[DEFAULT_FONT_ID];
  /* общего шрифта ещё нет, а выбрать уже есть из чего */
  if(!fe) return allFamilies().length ? familyButtonHTML('Choose a font', 'data-pick="family"') : '';
  return familyButtonHTML(fe.family, 'data-pick="family"')+
    styleSelectHTML(fe.id, DEFAULT_AXES, 'class="fsel" data-pick="style"')+
    axisChipsHTML(fe, DEFAULT_AXES, 'data-pick="axis"');
}
function renderFontsPanel(){
  var fe = FONTS[DEFAULT_FONT_ID];
  fontPickHost.innerHTML = defaultPickHTML();
  if(typeof scrubAll === 'function') scrubAll();
  libSummary.textContent = LIB.length ? 'Library ('+plural(groupFamilies(LIB).length, 'family', 'families')+')' : 'Library';
  libListHost.innerHTML = LIB.length ?
    libraryRowsHTML(groupFamilies(LIB), referencedFontIds(allLines(), PRESETS), fe ? familyKey(fe.family) : null, libArmed) :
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
    .then(function(){ buildLineRows(); settle(); renderFontsPanel(); return true; });
}
function chooseDefault(value){
  if(value === '__custom') return;
  return resolveStyle(value).then(function(r){
    if(!r){ renderFontsPanel(); return; }
    useAsDefault(FONTS[r.id], r.axes);
    buildLineRows(); settle(); renderFontsPanel();
  });
}
/* смена семейства: тот же вес и наклон, а если такого нет — ближайшие */
function chooseDefaultFamily(key){
  var fam = allFamilies().filter(function(f){ return f.key === key; })[0], fe = FONTS[DEFAULT_FONT_ID];
  if(fam) return chooseDefault(pickStyle(fam.styles, fe ? {weight:fe.weight, italic:fe.italic} : {weight:400, italic:false}));
}
fontPickHost.addEventListener('change', function(ev){
  var sel = ev.target;
  if(sel.dataset.pick === 'axis'){ defaultAxisChanged(); return; }
  if(sel.tagName === 'SELECT' && sel.dataset.pick === 'style') chooseDefault(sel.value);
});
fontPickHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b || b.dataset.act !== 'fontmenu') return;
  var fe = FONTS[DEFAULT_FONT_ID];
  openFontMenu(b, {current:fe ? familyKey(fe.family) : null, onPick:chooseDefaultFamily});
});
/* ввод закончен: списки начертаний, карточка и блоки полей, наследующих общий шрифт, догоняют значение */
function defaultAxisChanged(){
  var fe = FONTS[DEFAULT_FONT_ID];
  if(fe) showFontCard(fontLabel(fe));
  buildLineRows();
  renderFontsPanel();
}
/* ось общего шрифта: меняется и сохраняется сразу, вид не перестраивается, пока идёт ввод */
fontPickHost.addEventListener('input', function(ev){
  var inp = ev.target, fe = FONTS[DEFAULT_FONT_ID];
  if(inp.dataset.pick !== 'axis' || !fe) return;
  setDefaultAxes(withAxis(fe, DEFAULT_AXES, inp.dataset.tag, inp.value));
  if(STORE && S.remember) fontStore.setDefaultAxes(DEFAULT_AXES);
  settle();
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
