/* Font pickers of a text field and the shared family and style lists: family, style, file dialog, file drop. */
"use strict";

/* ---------- шрифт поля ---------- */
var fieldFileInput = document.getElementById('fieldFile');
var fieldFileTarget = null;     /* само поле, а не номер: пока читается файл, порядок может измениться */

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
  return '<div class="ctlgrid lax">'+axesInOrder(entry).slice(0, 6).map(function(a){
    var label = a.name || AXIS_NAMES[a.tag] || a.tag;
    return '<label class="ctl" title="'+escHtml(label)+' ('+escHtml(a.tag)+'), '+a.min+' to '+a.max+'"><span class="cico clabel">'+escHtml(label)+'</span>'+
      '<input class="num" '+attrs+' data-tag="'+escHtml(a.tag)+'" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" step="1" min="'+a.min+'" max="'+a.max+
      '" value="'+(Math.round(cur[a.tag]*100)/100)+'"></label>';
  }).join('')+'</div>';
}
/* family button (opens the font menu) with the plus button beside it (opens the add menu) */
function familyRowHTML(label, triggerAttrs, addAttrs){
  return '<div class="frow"><button type="button" class="ftrig" '+triggerAttrs+' title="Choose a font">'+
    '<span class="ftlabel">'+escHtml(label)+'</span>'+icon('chevron')+'</button>'+
    '<button type="button" class="ficon" '+addAttrs+' title="Add a font" aria-label="Add a font">'+icon('plus')+'</button></div>';
}
function fieldFontHTML(L){
  var fe = fontFor(L), missing = isFontMissing(L);
  var own = !!L.font && !missing;
  var axes = own ? L.axes : DEFAULT_AXES;
  var style = (!missing && fe) ? styleSelectHTML(fe.id, axes, 'data-f="fontStyle"') : '';
  var chips = (!missing && fe) ? axisChipsHTML(fe, axes, 'data-f="axis"') : '';
  var label = missing ? 'Missing: '+(L.fontName || 'font') : (own && fe ? fe.family : 'Default font');
  return '<div class="lfont'+(missing ? ' missing' : '')+'">'+familyRowHTML(label, 'data-act="fontmenu"', 'data-act="fontadd"')+'</div>'+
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
  settle();
}
/* то же поле после ожидания: его могли переставить или удалить, а выбрать — уже другой слой */
function setFieldFont(L, id, axes){
  var uid = fieldLayer(L); if(uid === null) return;
  valueEdit('font|' + uid, [{uid:uid, prop:'font'}], function(){
    if(uid === S.layer) setLineFont(S.lines.indexOf(L), id, axes);
    else { withLayer(uid, function(){ putLineFont(L, id, axes); }); render(); }
  });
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
    if(!r){ syncFieldFont(true); return; }
    /* without a default font the canvas is empty: the first one chosen becomes it too */
    var first = !DEFAULT_FONT_ID;
    if(first) useAsDefault(FONTS[r.id], r.axes);
    setFieldFont(L, r.id, r.axes);
    if(first) renderFontsPanel();
  });
}
function showFieldFontError(L, failed){
  var row = fieldFontHost.querySelector('.lfont');
  if(!row || !failed.length || L !== S.lines[0]) return;
  row.insertAdjacentHTML('afterend',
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
/* ---------- the font of several layers (a block or a multiple selection) ---------- */
/* one family key over every selected layer: '' the default font, Mixed when they differ */
function selectionFamily(){
  return sharedValue(selectedUids().map(function(uid){
    var L = layerLines(layerRecord(uid))[0]; if(!L || !L.font) return '';
    var fe = fontFor(L);
    return fe ? familyKey(fe.family) : '?' + L.font;
  }));
}
function selectionFontHTML(){
  var shared = selectionFamily(), label = 'Mixed';
  if(!shared.mixed){
    var fam = allFamilies().filter(function(f){ return f.key === shared.value; })[0];
    label = shared.value === '' ? 'Default font' : (fam ? fam.family : 'Missing font');
  }
  return '<div class="lfont">'+familyRowHTML(label, 'data-act="fontmenu"', 'data-act="fontadd"')+'</div>';
}
/* every selected layer gets the font, its own cap height kept: one undo step */
function setSelectionFont(id, axes){
  var uids = selectedUids(); if(!uids.length) return;
  valueEdit('font|' + uids.join(','), uids.map(function(uid){ return {uid:uid, prop:'font'}; }), function(){
    uids.forEach(function(uid){ withLayer(uid, function(){ putLineFont(S.lines[0], id, axes); }); });
  });
  kernSel = null;
  settle(); syncFieldFont(true);
}
function chooseSelectionFamily(key){
  if(key === ''){ setSelectionFont(null, null); return; }
  var fam = allFamilies().filter(function(f){ return f.key === key; })[0]; if(!fam) return;
  var cur = fontFor(S.lines[0]);
  return resolveStyle(pickStyle(fam.styles, cur ? {weight:cur.weight, italic:cur.italic} : {weight:400, italic:false})).then(function(r){
    if(!r) return;
    var first = !DEFAULT_FONT_ID;
    if(first) useAsDefault(FONTS[r.id], r.axes);
    setSelectionFont(r.id, r.axes);
    if(first) renderFontsPanel();
  });
}
/* the inspector says whether its Text group is for several layers (many, block); one layer otherwise */
var fontRowMany = false;
function selectionFontMode(){ return fontRowMany; }

/* the font row of the selected field lives in the inspector; it is drawn again only when it changed */
var fieldFontHost = document.getElementById('fieldFontHost');
var fieldFontHTMLNow = null;
function syncFieldFont(force){
  if(force) fieldFontHTMLNow = null;
  var L = S.lines[0], html = selectionFontMode() ? selectionFontHTML() : (L ? fieldFontHTML(L) : '');
  if(html === fieldFontHTMLNow || fieldFontHost.contains(document.activeElement)) return;
  fieldFontHTMLNow = html; fieldFontHost.innerHTML = html;
}
fieldFontHost.addEventListener('input', function(ev){
  var inp = ev.target, v = parseFloat(inp.value);
  if(inp.dataset.f !== 'axis' || isNaN(v) || !S.lines[0]) return;
  setFieldAxis(S.lines[0], inp.dataset.tag, v, true);
});
/* значение оси: поле «Default font» при правке получает свой шрифт, равный общему.
   live — идёт протяжка: она вся один шаг отмены, его закрывает change */
function setFieldAxis(L, tag, value, live){
  var fe = fontFor(L); if(!fe) return;
  valueEdit('axis|' + S.layer, [{uid:S.layer, prop:'font'}], function(){
    if(!L.font){ L.font = fe.id; L.fontName = fontLabel(fe); L.axes = DEFAULT_AXES; }
    L.axes = withAxis(fe, L.axes, tag, value);
  }, live);
  settle();
}
fieldFontHost.addEventListener('change', function(ev){
  var el = ev.target, L = S.lines[0];
  if(!L) return;
  if(el.tagName === 'SELECT' && el.dataset.f === 'fontStyle') applyFieldStyle(L, el.value);
  else if(el.tagName === 'INPUT'){
    if(el.dataset.f === 'axis' && !isNaN(parseFloat(el.value))) setFieldAxis(L, el.dataset.tag, parseFloat(el.value), false);
    else settle();
    if(el.dataset.f === 'axis') syncFieldFont(true);
  }
});
/* the menus open from a click; the file dialog opens from a menu click, which the browser also allows */
fieldFontHost.addEventListener('click', function(ev){
  var b = ev.target.closest('button'), L = S.lines[0];
  if(!b || !L || (b.dataset.act !== 'fontmenu' && b.dataset.act !== 'fontadd')) return;
  var many = selectionFontMode();
  if(b.dataset.act === 'fontadd'){ openAddMenu(b, fontAddTarget()); return; }
  if(many){
    var shared = selectionFamily();
    openFontMenu(b, {current:shared.mixed ? null : shared.value, extra:[{value:'', label:'Default font'}],
                     onPick:function(key){ chooseSelectionFamily(key); }});
    return;
  }
  openFieldFontMenu(b, L);
});
function openFieldFontMenu(button, L){
  var fe = fontFor(L);
  openFontMenu(button, {current:!L.font ? '' : (isFontMissing(L) || !fe ? null : familyKey(fe.family)),
    extra:[{value:'', label:'Default font'}], onPick:function(key){ chooseFieldFamily(L, key); }});
}
/* where files added from the Text group go: the field of one layer, or every selected layer
   ('selection') when the group is for several layers or a block. Never the default font */
function fontAddTarget(){ return selectionFontMode() ? 'selection' : S.lines[0]; }
function addFieldFonts(L, files){
  if(L === 'selection') return addFontFiles(files, {selection:true});
  return addFontFiles(files, {field:L}).then(function(r){ showFieldFontError(L, r.failed); });
}
fieldFileInput.addEventListener('change', function(){
  addFieldFonts(fieldFileTarget, this.files);
});
/* files dropped on the font row go to this field and do not reach the window handler */
fieldFontHost.addEventListener('drop', function(ev){
  if(!ev.dataTransfer.files.length || !S.lines[0]) return;
  ev.preventDefault(); ev.stopPropagation();
  addFieldFonts(fontAddTarget(), ev.dataTransfer.files);
});
fieldFontHost.addEventListener('dragover', function(ev){ ev.preventDefault(); });
