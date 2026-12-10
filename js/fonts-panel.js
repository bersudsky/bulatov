/* Default font in the Document inspector: family menu, style list and axes. */
"use strict";

/* ---------- общий шрифт ---------- */
var fontPickHost = document.getElementById('docDefaultFont');

function defaultPickHTML(){
  var fe = FONTS[DEFAULT_FONT_ID];
  return familyRowHTML(fe ? fe.family : (allFamilies().length ? 'Choose a font' : 'Add a font'), 'data-act="fontmenu"', 'data-act="fontadd"')+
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
    .then(function(){ settle(); renderFontsPanel(); return true; });
}
function chooseDefault(value){
  if(value === '__custom') return;
  return resolveStyle(value).then(function(r){
    if(!r){ renderFontsPanel(); return; }
    changeDefaultFont(FONTS[r.id], r.axes);
    settle(); renderFontsPanel();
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
/* the family button opens the font menu; the plus button the add menu */
fontPickHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button'); if(!b) return;
  var fe = FONTS[DEFAULT_FONT_ID];
  if(b.dataset.act === 'fontmenu') openFontMenu(b, {current:fe ? familyKey(fe.family) : null, onPick:chooseDefaultFamily});
  if(b.dataset.act === 'fontadd') openAddMenu(b, null);
});
/* ввод закончен: списки начертаний, карточка и блоки полей, наследующих общий шрифт, догоняют значение */
function defaultAxisChanged(){
  var fe = FONTS[DEFAULT_FONT_ID];
  if(fe) changeDefaultFont(fe, DEFAULT_AXES, false);      /* the scrub ends: one undo step */
  render();
  renderFontsPanel();
}
/* ось общего шрифта: меняется и сохраняется сразу, вид не перестраивается, пока идёт ввод */
fontPickHost.addEventListener('input', function(ev){
  var inp = ev.target, fe = FONTS[DEFAULT_FONT_ID];
  if(inp.dataset.pick !== 'axis' || !fe) return;
  changeDefaultFont(fe, withAxis(fe, DEFAULT_AXES, inp.dataset.tag, inp.value), true);
  settle();
});
