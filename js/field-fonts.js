/* Font pickers of a text field and the shared family and style lists: family, style, file dialog, file drop. */
"use strict";

/* ---------- шрифт поля ---------- */
var fieldFileInput = document.getElementById('fieldFile');
var fieldFileTarget = null;     /* само поле, а не номер: пока читается файл, порядок может измениться */

function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function opt(value, label, selected){
  return '<option value="'+escHtml(value)+'"'+(selected ? ' selected' : '')+'>'+escHtml(label)+'</option>';
}
/* начертания семейства, к которому относится шрифт id; когда оно одно, выбирать нечего.
   У вариативного шрифта отмечено то начертание, чьим координатам равны текущие, иначе — Custom */
function styleSelectHTML(id, axes, attrs){
  var m = LIB.filter(function(x){ return x.id === id; })[0];
  if(!m) return '';
  var fam = allFamilies().filter(function(f){ return f.key === familyKey(m.family); })[0];
  if(!fam || fam.styles.length < 2) return '';
  var cur = effectiveCoords(FONTS[id], axes), found = false;
  var options = fam.styles.map(function(s){
    var same = s.id === id && !found && (!s.axes || !cur || Object.keys(cur).every(function(t){
      return s.axes[t] === undefined || s.axes[t] === cur[t];
    }));
    if(same) found = true;
    return opt(styleValue(s), s.label, same);
  }).join('');
  return '<select '+attrs+' aria-label="Font style">'+options+
    (found ? '' : opt('__custom', 'Custom', true))+'</select>';
}
var AXIS_NAMES = {wght:'Weight', wdth:'Width', slnt:'Slant', ital:'Italic', opsz:'Optical size'};
/* ряд плашек по осям вариативного шрифта: не больше шести, вес и ширина первыми */
function axisChipsHTML(entry, axes, attrs){
  if(!entry || !entry.axes || !entry.axes.length) return '';
  var cur = effectiveCoords(entry, axes);
  return '<div class="lax">'+axesInOrder(entry).slice(0, 6).map(function(a){
    var label = a.name || AXIS_NAMES[a.tag] || a.tag;
    return '<label class="lchip" title="'+escHtml(label)+' ('+escHtml(a.tag)+')"><span>'+escHtml(label)+'</span>'+
      '<input class="num" '+attrs+' data-tag="'+escHtml(a.tag)+'" type="number" step="1" min="'+a.min+'" max="'+a.max+
      '" value="'+(Math.round(cur[a.tag]*100)/100)+'"></label>';
  }).join('')+'</div>';
}
/* семейств с установленными сотни — вместо списка кнопка, открывающая список с поиском */
function familyButtonHTML(label, attrs){
  return '<button type="button" class="fbtn" '+attrs+' data-act="fontmenu" aria-haspopup="listbox" title="'+escHtml(label)+'">'+
    '<span>'+escHtml(label)+'</span></button>';
}
function fieldFontHTML(L){
  var fe = fontFor(L), missing = isFontMissing(L);
  var own = !!L.font && !missing;
  var axes = own ? L.axes : DEFAULT_AXES;
  var style = (!missing && fe) ? styleSelectHTML(fe.id, axes, 'data-f="fontStyle"') : '';
  var chips = (!missing && fe) ? axisChipsHTML(fe, axes, 'data-f="axis"') : '';
  return '<div class="lfont'+(missing ? ' missing' : '')+'">'+
    familyButtonHTML(missing ? 'Missing: '+(L.fontName || 'font') : (own && fe ? fe.family : 'Default font'),
                     'data-f="fontFamily"')+
    '<button type="button" class="lload" data-act="loadfont" title="Add font files for this field">Load</button>'+
    '</div>'+
    (style ? '<div class="lstyle">'+style+'</div>' : '')+chips;
}
/* высота прописных в px при смене шрифта сохраняется */
function putLineFont(L, id, axes){
  var px = lineCapExact(L);
  L.font = id || null;
  L.axes = (id && axes) ? axes : null;
  L.fontName = (id && FONTS[id]) ? fontLabel(FONTS[id]) : '';
  L.scale = capPxToScale(px, L);
}
function setLineFont(i, id, axes){
  var L = S.lines[i]; if(!L) return;
  putLineFont(L, id, axes);
  kernSel = null;
  buildLineRows(); settle();
}
/* то же поле после ожидания: его могли переставить или удалить, а выбрать — уже другой слой */
function setFieldFont(L, id, axes){
  var uid = fieldLayer(L); if(uid === null) return;
  if(uid === S.layer){ setLineFont(S.lines.indexOf(L), id, axes); return; }
  withLayer(uid, function(){ putLineFont(L, id, axes); });
  render();
}
/* значение пункта списка начертаний -> разобранный шрифт и координаты; установленный
   на компьютере при этом читается и попадает в библиотеку */
function resolveStyle(value){
  if(value.indexOf('local:') === 0) return useLocalFace(value.slice(6));
  var v = parseStyleValue(value);
  return ensureFont(v.id).then(function(e){ return e ? {id:e.id, axes:v.axes} : null; });
}
/* значение из списка начертаний -> шрифт поля */
function applyFieldStyle(L, value){
  if(value === '__custom') return;
  return resolveStyle(value).then(function(r){
    if(!r){ buildLineRows(); return; }
    /* без общего шрифта холст пуст: первый выбранный становится и им */
    var first = !DEFAULT_FONT_ID;
    if(first) useAsDefault(FONTS[r.id], r.axes);
    setFieldFont(L, r.id, r.axes);
    if(first) renderFontsPanel();
  });
}
/* список установленных пришёл, пока в поле могли набирать: меняются только списки начертаний */
function refreshStyleRows(){
  [].forEach.call(lineHost.children, function(row){
    var L = S.lines[+row.dataset.i]; if(!L) return;
    var fresh = document.createElement('div');
    fresh.innerHTML = fieldFontHTML(L);
    var next = fresh.querySelector('.lstyle'), old = row.querySelector('.lstyle');
    if(old && next) old.replaceWith(next);
    else if(next) row.querySelector('.lfont').after(next);
    else if(old) old.remove();
  });
}
function showFieldFontError(L, failed){
  var row = lineHost.children[S.lines.indexOf(L)];
  if(!row || !failed.length) return;
  row.querySelector('.lfont').insertAdjacentHTML('afterend',
    '<div class="hint lfont-err">Can’t read '+escHtml(failed.join(', '))+'. If it’s woff2, re-save it as ttf or otf.</div>');
}
/* смена семейства: тот же вес и наклон, а если такого нет — ближайшие */
function chooseFieldFamily(L, key){
  if(key === ''){ setFieldFont(L, null); return; }
  var fam = allFamilies().filter(function(f){ return f.key === key; })[0];
  if(!fam) return;
  var cur = fontFor(L);
  return applyFieldStyle(L, pickStyle(fam.styles, cur ? {weight:cur.weight, italic:cur.italic} : {weight:400, italic:false}));
}
lineHost.addEventListener('change', function(ev){
  var sel = ev.target;
  if(sel.tagName !== 'SELECT') return;
  var i = rowIndex(sel); if(i<0) return;
  var L = S.lines[i];
  if(sel.dataset.f === 'fontStyle') applyFieldStyle(L, sel.value);
});
/* окно выбора файла браузер открывает только прямо из щелчка —
   из смены значения в списке оно молча не появлялось */
lineHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b) return;
  var i = rowIndex(b); if(i<0) return;
  if(b.dataset.act === 'fontmenu'){ openFieldFontMenu(b, S.lines[i]); return; }
  if(b.dataset.act !== 'loadfont') return;
  fieldFileTarget = S.lines[i];
  fieldFileInput.value = '';
  fieldFileInput.click();
});
function openFieldFontMenu(button, L){
  var fe = fontFor(L);
  openFontMenu(button, {current:!L.font ? '' : (isFontMissing(L) || !fe ? null : familyKey(fe.family)),
    extra:[{value:'', label:'Default font'}], onPick:function(key){ chooseFieldFamily(L, key); }});
}
function addFieldFonts(L, files){
  return addFontFiles(files, {field:L}).then(function(r){ showFieldFontError(L, r.failed); });
}
fieldFileInput.addEventListener('change', function(){
  addFieldFonts(fieldFileTarget, this.files);
});
/* файлы, брошенные на блок поля, достаются этому полю и не доходят до общего обработчика */
lineHost.addEventListener('drop', function(ev){
  if(!ev.dataTransfer.files.length) return;
  var block = ev.target.closest('.lblock'); if(!block) return;
  ev.preventDefault(); ev.stopPropagation();
  addFieldFonts(S.lines[+block.dataset.i], ev.dataTransfer.files);
});
lineHost.addEventListener('dragover', function(ev){ ev.preventDefault(); });
