/* Default font in the Document inspector: family menu, style list and axes. The library list lives in font-menu.js. */
"use strict";

/* ---------- общий шрифт ---------- */
var fontPickHost = document.getElementById('docDefaultFont');

function defaultPickHTML(){
  var fe = FONTS[DEFAULT_FONT_ID];
  return familyRowHTML(fe ? fe.family : emptyState(), 'data-act="fontmenu"', 'data-act="fontadd"')+
    (fe ? styleSelectHTML(fe.id, DEFAULT_AXES, 'class="fsel" data-pick="style"')+
          axisChipsHTML(fe, DEFAULT_AXES, 'data-pick="axis"') : '');
}
function renderFontsPanel(){
  fontPickHost.innerHTML = defaultPickHTML();
  if(typeof scrubAll === 'function') scrubAll();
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
  var v = parseStyleValue(value);
  ensureFont(v.id).then(function(e){
    if(!e){ renderFontsPanel(); return; }
    useAsDefault(e, v.axes);
    buildLineRows(); settle(); renderFontsPanel();
  });
}
function chooseDefaultFamily(key){
  var fe = FONTS[DEFAULT_FONT_ID];
  var fam = groupFamilies(LIB).filter(function(f){ return f.key === key; })[0];
  if(fam) chooseDefault(pickStyle(fam.styles, fe ? {weight:fe.weight, italic:fe.italic} : {weight:400, italic:false}));
}
fontPickHost.addEventListener('change', function(ev){
  var sel = ev.target;
  if(sel.dataset.pick === 'axis'){ defaultAxisChanged(); return; }
  if(sel.tagName === 'SELECT' && sel.dataset.pick === 'style') chooseDefault(sel.value);
});
/* the family button opens the font menu; the plus button the add menu */
fontPickHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b) return;
  var fe = FONTS[DEFAULT_FONT_ID];
  if(b.dataset.act === 'fontmenu') openFontMenu(b, chooseDefaultFamily, {currentKey: fe ? familyKey(fe.family) : ''});
  if(b.dataset.act === 'fontadd') openAddMenu(b, null);
});
/* ввод закончен: списки начертаний, карточка и блоки полей, наследующих общий шрифт, догоняют значение */
function defaultAxisChanged(){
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
