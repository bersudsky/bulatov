/* The searchable family dropdown shared by the font pickers: library families, then installed ones. */
"use strict";

/* ---------- список семейств с поиском ---------- */
/* o: {families, libKeys, current, query, extra:[{value,label}], defaultKey, usedKeys, armed}; current и value — ключи семейств.
   A library family has a trash button, except the default font; a family that fields or States use asks for a second press. */
function fontMenuHTML(o){
  var q = familyKey(o.query);
  function hit(name){ return !q || familyKey(name).indexOf(q) >= 0; }
  function row(value, label){
    var on = value === o.current;
    return '<button type="button" tabindex="-1" role="option" class="row fm-row'+(on ? ' on' : '')+'" aria-selected="'+on+
      '" data-value="'+escHtml(value)+'">'+escHtml(label)+'</button>';
  }
  function trash(f){
    if(f.key === o.defaultKey) return '';
    var armed = f.key === o.armed;
    return '<button type="button" tabindex="-1" class="fm-rm'+(armed ? ' armed' : '')+'" data-rm="'+escHtml(f.key)+
      '" title="Remove from the library" aria-label="Remove '+escHtml(f.family)+'">'+(armed ? 'Remove?' : icon('trash'))+'</button>';
  }
  function section(title, list, removable){
    return list.length ? '<div class="fm-head">'+title+'</div>'+list.map(function(f){
      return removable ? '<div class="fm-item">'+row(f.key, f.family)+trash(f)+'</div>' : row(f.key, f.family);
    }).join('') : '';
  }
  var found = o.families.filter(function(f){ return hit(f.family); });
  function own(f){ return o.libKeys.indexOf(f.key) >= 0; }
  var out = (o.extra || []).filter(function(e){ return hit(e.label); }).map(function(e){ return row(e.value, e.label); }).join('') +
    section('Library', found.filter(own), true) +
    section('Installed', found.filter(function(f){ return !own(f); }));
  return out || '<div class="hint fm-empty">'+(o.families.length ? 'No fonts found' : 'Add a font')+'</div>';
}

var fontMenuArmed = null, fontMenuTimer = null;
var fontMenu = null;          /* {el, search, list, foot, anchor, opts} — открыт не больше одного */
function closeFontMenu(back){
  if(!fontMenu) return;
  var m = fontMenu; fontMenu = null;
  clearTimeout(fontMenuTimer); fontMenuArmed = null;
  m.el.remove();
  document.removeEventListener('pointerdown', fontMenuOutside, true);
  document.removeEventListener('scroll', fontMenuScrolled, true);
  window.removeEventListener('resize', fontMenuResized);
  if(back && m.anchor.isConnected) m.anchor.focus();
}
function fontMenuOutside(ev){
  if(!fontMenu.el.contains(ev.target) && !fontMenu.anchor.contains(ev.target)) closeFontMenu();
}
function fontMenuScrolled(ev){ if(!fontMenu.el.contains(ev.target)) closeFontMenu(); }
function fontMenuResized(){ closeFontMenu(); }
/* список и подвал заново; запрос и прокрутка остаются */
function refreshFontMenu(){
  if(!fontMenu) return;
  var m = fontMenu, top = m.list.scrollTop, def = FONTS[DEFAULT_FONT_ID];
  m.list.innerHTML = fontMenuHTML({families:allFamilies(), libKeys:LIB.map(function(x){ return familyKey(x.family); }),
    current:m.opts.current, query:m.search.value, extra:m.opts.extra,
    defaultKey:def ? familyKey(def.family) : null, armed:fontMenuArmed});
  m.list.scrollTop = top;
  var note = localNote();
  m.foot.hidden = !note.text && !note.button;
  if(LOCAL_STATUS === 'ready' && INSTALLED.length) m.foot.hidden = true;
  m.foot.innerHTML = (note.text ? '<div class="hint">'+escHtml(note.text)+'</div>' : '')+
    (note.button ? '<button type="button" class="btn ghost accent full fm-local">Use installed fonts</button>' : '');
}
function fontMenuRows(){ return [].slice.call(fontMenu.list.querySelectorAll('.fm-row')); }
function fontMenuActivate(row){
  fontMenuRows().forEach(function(r){ r.classList.toggle('active', r === row); });
  if(row) row.scrollIntoView({block:'nearest'});
}
function fontMenuPick(row){
  var pick = fontMenu.opts.onPick;
  closeFontMenu(true);
  pick(row.dataset.value);
}
function fontMenuKey(ev){
  ev.stopPropagation();        /* холст не должен принимать Escape и стрелки за свои */
  if(ev.key === 'Escape'){ ev.preventDefault(); closeFontMenu(true); return; }
  if(ev.key === 'Tab'){ closeFontMenu(true); return; }
  var rows = fontMenuRows();
  var at = rows.findIndex(function(r){ return r.classList.contains('active'); });
  if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
    ev.preventDefault();
    var next = ev.key === 'ArrowDown' ? Math.min(rows.length-1, at+1) : Math.max(0, at-1);
    fontMenuActivate(rows[next]);
  } else if(ev.key === 'Enter'){
    ev.preventDefault();
    var row = rows[at] || rows[0];
    if(row) fontMenuPick(row);
  }
}
/* под кнопкой, а когда внизу тесно — над ней */
function placeFontMenu(){
  var r = fontMenu.anchor.getBoundingClientRect(), el = fontMenu.el;
  var width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
  var below = window.innerHeight - r.bottom - 12, above = r.top - 12;
  var up = below < 320 && above > below;
  el.style.width = width+'px';
  el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))+'px';
  el.style.top = up ? '' : (r.bottom+4)+'px';
  el.style.bottom = up ? (window.innerHeight - r.top + 4)+'px' : '';
  el.style.maxHeight = Math.min(420, up ? above : below)+'px';
}
/* opts: {current, extra, onPick(value)}; повторное нажатие на ту же кнопку закрывает */
function openFontMenu(anchor, opts){
  var again = fontMenu && fontMenu.anchor === anchor;
  closeFontMenu();
  if(again) return;
  var el = document.createElement('div');
  el.className = 'fmenu-pop';
  el.innerHTML = '<input class="gfsearch fm-search" type="search" placeholder="Search" spellcheck="false" '+
    'autocomplete="off" aria-label="Search fonts"><div class="fm-list" role="listbox"></div><div class="fm-foot"></div>';
  document.body.appendChild(el);
  fontMenu = {el:el, search:el.querySelector('.fm-search'), list:el.querySelector('.fm-list'),
              foot:el.querySelector('.fm-foot'), anchor:anchor, opts:opts};
  fontMenu.search.addEventListener('input', function(){
    refreshFontMenu();
    fontMenu.list.scrollTop = 0;
    if(fontMenu.search.value) fontMenuActivate(fontMenuRows()[0]);
  });
  fontMenu.search.addEventListener('keydown', fontMenuKey);
  fontMenu.list.addEventListener('pointerdown', function(ev){ if(ev.target.closest('.fm-row')) ev.preventDefault(); });
  el.addEventListener('click', function(ev){
    var rm = ev.target.closest('.fm-rm');
    if(rm){ removeFromMenu(rm.dataset.rm); return; }
    var row = ev.target.closest('.fm-row');
    if(row){ fontMenuPick(row); return; }
    /* вызов прямо из щелчка: иначе браузер не спросит разрешение */
    if(ev.target.closest('.fm-local')){ loadLocalFonts(); fontMenu.search.focus(); }
  });
  placeFontMenu();
  refreshFontMenu();
  document.addEventListener('pointerdown', fontMenuOutside, true);
  document.addEventListener('scroll', fontMenuScrolled, true);
  window.addEventListener('resize', fontMenuResized);
  fontMenu.search.focus();
  var on = fontMenu.list.querySelector('.fm-row.on');
  if(on) on.scrollIntoView({block:'center'});
}

/* a font that a field or a State uses is removed only by a second press */
function removeFromMenu(key){
  var used = groupFamilies(LIB).filter(function(f){ return f.key === key; }).some(function(f){
    var ids = referencedFontIds(allLines(), PRESETS);
    return f.styles.some(function(s){ return ids.indexOf(s.id) >= 0; });
  });
  if(used && fontMenuArmed !== key){
    fontMenuArmed = key;
    clearTimeout(fontMenuTimer);
    fontMenuTimer = setTimeout(function(){ fontMenuArmed = null; refreshFontMenu(); }, 3000);
    refreshFontMenu();
    return;
  }
  fontMenuArmed = null;
  removeFamily(key).then(refreshFontMenu);
}

/* ---------- the plus button: two ways to add a font ---------- */
/* target is a field, or null for the default font */
function addFontFrom(how, target){
  if(how === 'google'){ gfOpen(); return; }
  var input = target ? fieldFileInput : document.getElementById('file');
  if(target) fieldFileTarget = target;
  input.value = '';
  input.click();
}
var addMenuEl = null;
function closeAddMenu(){
  if(addMenuEl){ addMenuEl.remove(); addMenuEl = null; }
  document.removeEventListener('pointerdown', addMenuOutside, true);
  document.removeEventListener('keydown', addMenuKey, true);
}
function addMenuOutside(ev){ if(addMenuEl && !addMenuEl.contains(ev.target) && !ev.target.closest('[data-act="fontadd"]')) closeAddMenu(); }
function addMenuKey(ev){ if(ev.key === 'Escape'){ ev.stopPropagation(); closeAddMenu(); } }
function openAddMenu(anchor, target){
  var again = !!addMenuEl;
  closeAddMenu(); closeFontMenu();
  if(again) return;
  var el = addMenuEl = document.createElement('div');
  el.className = 'fmenu-pop small';
  el.innerHTML = '<button type="button" class="row fm-row fm-cmd" data-add="file">'+icon('upload')+'From file</button>'+
    '<button type="button" class="row fm-row fm-cmd" data-add="google">'+icon('globe')+'From Google Fonts</button>';
  el.addEventListener('click', function(ev){
    var row = ev.target.closest('.fm-row'); if(!row) return;
    closeAddMenu(); addFontFrom(row.dataset.add, target);
  });
  document.body.appendChild(el);
  var r = anchor.getBoundingClientRect();
  el.style.width = '160px';
  el.style.left = Math.max(8, Math.min(r.right - 160, window.innerWidth - 168))+'px';
  el.style.top = (r.bottom+4)+'px';
  document.addEventListener('pointerdown', addMenuOutside, true);
  document.addEventListener('keydown', addMenuKey, true);
}
