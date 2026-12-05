/* Fonts installed on the computer (Local Font Access API): permission, the list, reading a picked face. */
"use strict";

/* ---------- установленные шрифты ---------- */
/* Список не сохраняется и файлы не читаются, пока начертание не выбрали. Выбранное копируется
   в библиотеку: сохранённая работа переживает удаление шрифта из системы */
var LOCAL_FACES = {};            /* postscriptName -> FontData браузера */
var LOCAL_STATUS = 'prompt';     /* unsupported | prompt | loading | ready | denied | error */
var LOCAL_MAX = 100e6;           /* цветные эмодзи весят под 200 МБ и контуров не несут */
var localPending = null;

/* вес, наклон и ширина — по названию начертания: файлы ради этого не читаются */
function localTraits(style){
  var s = styleKey(style), w = /\bw([1-9])\b/i.exec(style);
  var weight = w ? +w[1]*100 :
    /(extra|ultra)light/.test(s) ? 200 : /(extra|ultra)bold/.test(s) ? 800 : /(semi|demi)bold|demi$/.test(s) ? 600 :
    /thin|hairline/.test(s) ? 100 : /light/.test(s) ? 300 : /medium/.test(s) ? 500 :
    /black|heavy/.test(s) ? 900 : /bold/.test(s) ? 700 : 400;
  return {weight:weight, italic:/italic|oblique|slanted|inclined/.test(s), wide:/condensed|compress|narrow|extend|expand|wide/.test(s)};
}
function localFamilies(faces){
  var by = {}, order = [];
  faces.forEach(function(f){
    var k = familyKey(f.family);
    if(!by[k]){ by[k] = {key:k, family:f.family, styles:[]}; order.push(k); }
    var t = localTraits(f.style);
    by[k].styles.push({local:f.postscriptName, label:f.style || 'Regular', weight:t.weight, italic:t.italic, wide:t.wide});
  });
  return sortFamilies(order.map(function(k){ return by[k]; }));
}
/* начертание вариативного шрифта называется так же, как его именованный экземпляр */
function matchInstance(entry, style){
  var found = (entry.instances || []).filter(function(i){ return styleKey(i.name) === styleKey(style); })[0];
  return found ? found.coords : null;
}
/* у растрового цветного шрифта буквы пустые — гнуть нечего. Смотрим первые знаки: у символьных
   шрифтов латиницы может не быть вовсе */
function hasOutlines(f){
  var n = Math.min((f.glyphs && f.glyphs.length) || 0, 400);
  for(var i=1;i<n;i++){
    var g = f.glyphs.get(i);
    if(g && g.path && g.path.commands.length) return true;
  }
  return false;
}

function localState(status){
  LOCAL_STATUS = status;
  showLocalNote();
  refreshStyleRows();
  renderFontsPanel();
  refreshFontMenu();
}
function dropInstalled(){ INSTALLED = []; LOCAL_FACES = {}; }
function permissionState(){
  if(!window.navigator || !navigator.permissions) return Promise.resolve('prompt');
  return navigator.permissions.query({name:'local-fonts'}).then(function(p){ return p.state; },
                                                                 function(){ return 'prompt'; });
}
/* пока разрешения нет, браузер принимает этот вызов только прямо из щелчка — до него ничего не ждать */
function loadLocalFonts(){
  if(localPending) return localPending;
  if(!window.queryLocalFonts){ localState('unsupported'); return Promise.resolve(); }
  var asked;
  try{ asked = window.queryLocalFonts(); }catch(e){ asked = Promise.reject(e); }
  localState('loading');
  localPending = asked.then(function(list){
    /* отказ и закрытый вопрос — не ошибка, а пустой список */
    if(!list.length) return permissionState().then(function(s){
      dropInstalled();
      localState(s === 'denied' ? 'denied' : (s === 'granted' ? 'ready' : 'prompt'));
    });
    dropInstalled();
    list.forEach(function(f){ LOCAL_FACES[f.postscriptName] = f; });
    INSTALLED = localFamilies(list);
    localState('ready');
  }).catch(function(e){
    localState(e && (e.name === 'SecurityError' || e.name === 'NotAllowedError') ? 'prompt' : 'error');
  }).then(function(){ localPending = null; });
  return localPending;
}
/* запуск: с выданным разрешением список грузится сам; перемена разрешения подхватывается */
function initLocalFonts(){
  if(!window.queryLocalFonts){ localState('unsupported'); return Promise.resolve(); }
  function follow(state){
    if(state === 'granted') return loadLocalFonts();
    dropInstalled();
    localState(state === 'denied' ? 'denied' : 'prompt');
    return Promise.resolve();
  }
  if(!window.navigator || !navigator.permissions){ localState('prompt'); return Promise.resolve(); }
  return navigator.permissions.query({name:'local-fonts'}).then(function(p){
    p.onchange = function(){ follow(p.state); };
    return follow(p.state);
  }, function(){ localState('prompt'); });
}
/* что сказать под кнопкой и нужна ли она */
function localNote(){
  if(LOCAL_STATUS === 'unsupported') return {button:false,
    text:'Installed fonts need Chrome or Edge on a computer. Here, add font files, several at once.'};
  if(LOCAL_STATUS === 'denied') return {button:false,
    text:'Access to installed fonts is blocked. Allow Fonts in the browser’s settings for this site, or add font files.'};
  if(LOCAL_STATUS === 'loading') return {button:false, text:'Reading installed fonts…'};
  if(LOCAL_STATUS === 'ready') return {button:false,
    text:INSTALLED.length ? 'Installed fonts are in the font lists.' : 'No installed fonts were found.'};
  if(LOCAL_STATUS === 'error') return {button:true, text:'Can’t read the installed fonts.'};
  return {button:true, text:''};
}
function showLocalNote(){
  var note = localNote();
  document.getElementById('localOpen').hidden = !note.button;
  var info = document.getElementById('localInfo');
  info.textContent = note.text;
  info.hidden = !note.text;
}
document.getElementById('localOpen').addEventListener('click', function(){ loadLocalFonts(); });
/* выбранное начертание: прочитать, разобрать, положить в библиотеку; null — не вышло, и сказано почему */
function useLocalFace(ps){
  var face = LOCAL_FACES[ps];
  function refuse(text){ memSay(escHtml(text), true); return null; }
  if(!face) return Promise.resolve(refuse('That font is no longer in the list of installed fonts.'));
  var name = face.fullName || face.family;
  return face.blob().then(function(blob){
    if(blob.size > LOCAL_MAX) return refuse(name+' is too large to use.');
    return blob.arrayBuffer().then(function(buf){
      var id = fontId(buf), fresh = !LIB.some(function(m){ return m.id === id; }), blank = false, entry;
      try{
        entry = registerFont(buf, name, function(f){ blank = !hasOutlines(f); return !blank; });
      }catch(e){
        return refuse(blank ? name+' has no letter outlines to warp.' : 'Can’t read '+name+'.');
      }
      if(fresh) libraryPut(entry);       /* после Clear разобранный шрифт есть, а записи о нём нет */
      libraryAdopt(entry, fresh ? face.family : null, ps);
      storeFont(entry, buf, false, true).then(function(stored){
        saveLibrary();
        if(stored === false && STORE && S.remember)
          memSay(escHtml(name+' could not be stored — it lasts until you reload.'), true);
      });
      return {id:entry.id, axes:matchInstance(entry, face.style)};
    });
  }).catch(function(){ return refuse('Can’t read '+name+'.'); });
}
