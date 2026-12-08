/* The font menu: a searchable list of library families under a family button, and the add menu. */
"use strict";

function emptyState(){ return 'Add a font'; }
/* one row per family that matches the query; meta says what the family is right now */
function fontMenuRows(families, usedIds, defaultKey, currentKey, query){
  var q = String(query || '').trim().toLowerCase();
  return families.filter(function(f){ return !q || f.family.toLowerCase().indexOf(q) >= 0; }).map(function(f){
    var current = f.key === currentKey;
    var loaded = f.styles.some(function(s){ return !!FONTS[s.id]; });
    var variable = f.styles.some(function(s){ return !!s.axes; });
    var meta = current ? 'In use' : !loaded ? 'Not loaded' : variable ? 'Variable' : plural(f.styles.length, 'style', 'styles');
    return {key: f.key, family: f.family, meta: meta, current: current, removable: f.key !== defaultKey,
            used: f.styles.some(function(s){ return usedIds.indexOf(s.id) >= 0; }), loaded: loaded};
  });
}
/* a font that a field or a State uses is removed only by a second press */
function removeRequest(row){
  if(!row.removable) return 'blocked';
  return row.used ? 'confirm' : 'remove';
}

/* ---------- the popover ---------- */
var fontMenuEl = null, fontMenuArmed = null, fontMenuTimer = null;
function closeFontMenu(){
  clearTimeout(fontMenuTimer); fontMenuArmed = null;
  if(fontMenuEl){ fontMenuEl.remove(); fontMenuEl = null; }
  document.removeEventListener('pointerdown', fontMenuOutside, true);
  document.removeEventListener('keydown', fontMenuKey, true);
}
function fontMenuOutside(ev){ if(fontMenuEl && !fontMenuEl.contains(ev.target) && !ev.target.closest('[data-act="fontmenu"],[data-act="fontadd"]')) closeFontMenu(); }
function fontMenuKey(ev){ if(ev.key === 'Escape'){ ev.stopPropagation(); closeFontMenu(); } }
function placeMenu(menu, anchor){
  document.body.appendChild(menu);
  var r = anchor.getBoundingClientRect();
  menu.style.top = Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 8) + 'px';
  menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 239 - 8)) + 'px';
}
/* opts: {currentKey, allowDefault}; onPick gets a family key, or '' for Default font */
function openFontMenu(anchorEl, onPick, opts){
  closeFontMenu();
  opts = opts || {};
  var fe = FONTS[DEFAULT_FONT_ID], defKey = fe ? familyKey(fe.family) : null;
  var menu = fontMenuEl = document.createElement('div');
  menu.className = 'fmenu'; menu.setAttribute('role', 'listbox');
  menu.innerHTML = '<input class="fmsearch" type="search" placeholder="Search" spellcheck="false" autocomplete="off" aria-label="Search fonts">'+
    '<div class="fmlist"></div>';
  var list = menu.querySelector('.fmlist'), search = menu.querySelector('.fmsearch');
  function draw(){
    var rows = fontMenuRows(groupFamilies(LIB), referencedFontIds(allLines(), PRESETS), defKey, opts.currentKey, search.value);
    var html = opts.allowDefault ? '<div class="fmrow'+(!opts.currentKey ? ' cur' : '')+'" data-key=""><span class="fmtick">'+(!opts.currentKey ? icon('check') : '')+
      '</span><span class="fmname">Default font</span></div>' : '';
    html += rows.map(function(r){
      var armed = r.key === fontMenuArmed;
      return '<div class="fmrow'+(r.current ? ' cur' : '')+'" data-key="'+escHtml(r.key)+'">'+
        '<span class="fmtick">'+(r.current ? icon('check') : '')+'</span>'+
        '<span class="fmname">'+escHtml(r.family)+'</span><span class="fmmeta">'+escHtml(r.meta)+'</span>'+
        (r.removable ? '<button type="button" class="fmrm'+(armed ? ' armed' : '')+'" data-rm="'+escHtml(r.key)+'" data-req="'+removeRequest(r)+
          '" title="Remove from the library" aria-label="Remove '+escHtml(r.family)+'">'+(armed ? 'Remove?' : icon('trash'))+'</button>' : '')+
        '</div>';
    }).join('');
    if(!LIB.length) html += '<div class="fmempty">'+emptyState()+'</div>'+
      '<div class="fmrow" data-add="file"><span class="fmname">From file</span></div>'+
      '<div class="fmrow" data-add="google"><span class="fmname">From Google Fonts</span></div>';
    list.innerHTML = html;
  }
  list.addEventListener('click', function(ev){
    var rm = ev.target.closest('.fmrm'), row = ev.target.closest('.fmrow');
    if(rm){
      ev.stopPropagation();
      if(rm.dataset.req === 'confirm' && fontMenuArmed !== rm.dataset.rm){
        fontMenuArmed = rm.dataset.rm;
        clearTimeout(fontMenuTimer);
        fontMenuTimer = setTimeout(function(){ fontMenuArmed = null; if(fontMenuEl) draw(); }, 3000);
        draw(); return;
      }
      fontMenuArmed = null;
      removeFamily(rm.dataset.rm).then(function(){ if(fontMenuEl) draw(); });
      return;
    }
    if(!row) return;
    if(row.dataset.add){ closeFontMenu(); addFontFrom(row.dataset.add, opts.field || null); return; }
    closeFontMenu(); onPick(row.dataset.key);
  });
  search.addEventListener('input', draw);
  draw();
  placeMenu(menu, anchorEl);
  document.addEventListener('pointerdown', fontMenuOutside, true);
  document.addEventListener('keydown', fontMenuKey, true);
  search.focus();
}
/* the plus button: two ways to add a font; target is a field, or null for the default font */
function addFontFrom(how, target){
  if(how === 'google'){ gfOpen(); return; }
  var input = target ? fieldFileInput : document.getElementById('file');
  if(target) fieldFileTarget = target;
  input.value = '';
  input.click();
}
function openAddMenu(anchorEl, target){
  closeFontMenu();
  var menu = fontMenuEl = document.createElement('div');
  menu.className = 'fmenu small';
  menu.innerHTML = '<div class="fmrow" data-add="file"><span class="fmname">From file</span></div>'+
    '<div class="fmrow" data-add="google"><span class="fmname">From Google Fonts</span></div>';
  menu.addEventListener('click', function(ev){
    var row = ev.target.closest('.fmrow'); if(!row) return;
    closeFontMenu(); addFontFrom(row.dataset.add, target);
  });
  placeMenu(menu, anchorEl);
  document.addEventListener('pointerdown', fontMenuOutside, true);
  document.addEventListener('keydown', fontMenuKey, true);
}
