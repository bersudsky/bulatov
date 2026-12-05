/* The searchable family dropdown shared by the font pickers: library families, then installed ones. */
"use strict";

/* ---------- список семейств с поиском ---------- */
/* o: {families, libKeys, current, query, extra:[{value,label}]}; current и value — ключи семейств */
function fontMenuHTML(o){
  var q = familyKey(o.query);
  function hit(name){ return !q || familyKey(name).indexOf(q) >= 0; }
  function row(value, label){
    var on = value === o.current;
    return '<button type="button" tabindex="-1" role="option" class="fm-row'+(on ? ' on' : '')+'" aria-selected="'+on+
      '" data-value="'+escHtml(value)+'">'+escHtml(label)+'</button>';
  }
  function section(title, list){
    return list.length ? '<div class="fm-head">'+title+'</div>'+list.map(function(f){ return row(f.key, f.family); }).join('') : '';
  }
  var found = o.families.filter(function(f){ return hit(f.family); });
  function own(f){ return o.libKeys.indexOf(f.key) >= 0; }
  var out = (o.extra || []).filter(function(e){ return hit(e.label); }).map(function(e){ return row(e.value, e.label); }).join('') +
    section('Library', found.filter(own)) +
    section('Installed', found.filter(function(f){ return !own(f); }));
  return out || '<div class="hint fm-empty">No fonts found</div>';
}

var fontMenu = null;          /* {el, search, list, foot, anchor, opts} — открыт не больше одного */
function closeFontMenu(back){
  if(!fontMenu) return;
  var m = fontMenu; fontMenu = null;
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
  var m = fontMenu, top = m.list.scrollTop;
  m.list.innerHTML = fontMenuHTML({families:allFamilies(), libKeys:LIB.map(function(x){ return familyKey(x.family); }),
    current:m.opts.current, query:m.search.value, extra:m.opts.extra});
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
