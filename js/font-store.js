/* Font file storage: IndexedDB (old storage as fallback), legacy migration, cleanup, startup. */
"use strict";

/* ---------- хранилище файлов шрифтов ---------- */
var K_DEFAULT_FONT = 'typewarp:defaultFont', FONT_PREFIX = 'typewarp:font:';
var K_KEEP_FONTS = 'typewarp:keepFonts';
var FONT_BYTES = {};          /* id -> {id,name,size,buf} — чтобы дописать при включении Remember */

var idbPromise = null;
function openFontDB(){
  if(idbPromise) return idbPromise;
  idbPromise = new Promise(function(resolve){
    try{
      /* в артефакте надёжность IndexedDB не проверена, а window.storage уже хранил шрифт */
      if(STORE_KIND === 'artifact' || !window.indexedDB) return resolve(null);
      var rq = window.indexedDB.open('typewarp', 1);
      rq.onupgradeneeded = function(){ rq.result.createObjectStore('fonts', {keyPath:'id'}); };
      rq.onsuccess = function(){ resolve(rq.result); };
      rq.onerror = rq.onblocked = function(){ resolve(null); };
    }catch(e){ resolve(null); }
  });
  return idbPromise;
}
/* одна операция в своей транзакции; результат — после её завершения, а не запроса */
function idbRun(db, mode, op){
  return new Promise(function(resolve, reject){
    var tx = db.transaction('fonts', mode), rq = op(tx.objectStore('fonts'));
    tx.oncomplete = function(){ resolve(rq.result); };
    tx.onerror = tx.onabort = function(){ reject(tx.error); };
  });
}
/* чтение из прежнего хранилища (localStorage или хранилище артефакта) */
function oldGet(id){
  if(!STORE) return Promise.resolve(null);
  return STORE.get(FONT_PREFIX+id, false).then(function(r){
    if(!r || !r.value) return null;
    var f = JSON.parse(r.value);
    return {id:id, name:f.name, size:f.size, buf:bufFromB64(f.b64)};
  });
}
function oldIds(){
  if(!STORE) return Promise.resolve([]);
  return STORE.list(FONT_PREFIX, false).then(function(r){
    return ((r && r.keys) || []).map(function(k){ return k.slice(FONT_PREFIX.length); });
  }).catch(function(){ return []; });
}
var fontStore = {
  /* true — файл переживёт перезагрузку */
  put: function(rec){
    return openFontDB().then(function(db){
      if(db) return idbRun(db, 'readwrite', function(s){ return s.put(rec); }).then(function(){ return true; });
      if(!STORE) return false;
      var b64 = b64FromBuf(rec.buf);
      if(b64.length > MAX_B64) return false;
      return STORE.set(FONT_PREFIX+rec.id, JSON.stringify({name:rec.name, size:rec.size, b64:b64}), false)
        .then(function(){ return true; });
    }).catch(function(){ return false; });
  },
  get: function(id){
    return openFontDB().then(function(db){
      if(!db) return oldGet(id);
      return idbRun(db, 'readonly', function(s){ return s.get(id); }).then(function(r){ return r || oldGet(id); });
    });
  },
  /* смотрим в оба места: файл мог остаться в старом хранилище с того раза, когда IndexedDB не открылась */
  ids: function(){
    return openFontDB().then(function(db){
      var main = db ? idbRun(db, 'readonly', function(s){ return s.getAllKeys(); }) : Promise.resolve([]);
      return Promise.all([main, oldIds()]).then(function(both){
        return both[0].concat(both[1].filter(function(id){ return both[0].indexOf(id) < 0; }));
      });
    });
  },
  remove: function(id){
    return openFontDB().then(function(db){
      var main = db ? idbRun(db, 'readwrite', function(s){ return s['delete'](id); }) : Promise.resolve();
      var old = STORE ? STORE['delete'](FONT_PREFIX+id, false) : Promise.resolve();
      return Promise.all([main, old.catch(function(){})]);
    }).catch(function(){});
  },
  clear: function(){
    var self = this;
    if(STORE){
      STORE['delete'](K_DEFAULT_FONT, false).catch(function(){});
      STORE['delete'](K_FONT, false).catch(function(){});
      STORE['delete'](K_KEEP_FONTS, false).catch(function(){});
    }
    return self.ids().then(function(ids){
      return Promise.all(ids.map(function(id){ return self.remove(id); }));
    }).catch(function(){});
  },
  setDefault: function(id){
    if(!STORE) return Promise.resolve(false);
    return STORE.set(K_DEFAULT_FONT, id, false).then(function(){ return true; }, function(){ return false; });
  },
  /* null — указателя нет; отклонение — прочитать не удалось, и это не одно и то же */
  getDefault: function(){
    if(!STORE) return Promise.resolve(null);
    return STORE.get(K_DEFAULT_FONT, false).then(function(r){ return (r && r.value) || null; });
  }
};

/* прежний единственный шрифт переезжает в новое хранилище. Старая запись
   удаляется только когда новая и указатель на неё точно записаны */
function migrateLegacyFont(){
  if(!STORE) return Promise.resolve(null);
  return STORE.get(K_FONT, false).then(function(r){
    if(!r || !r.value) return null;
    var f = JSON.parse(r.value), buf = bufFromB64(f.b64);
    var rec = {id:fontId(buf), name:f.name, size:buf.byteLength, buf:buf};
    return fontStore.put(rec)
      .then(function(ok){ return ok ? fontStore.setDefault(rec.id) : false; })
      .then(function(ok){ if(ok) return STORE['delete'](K_FONT, false); })
      .catch(function(){})
      .then(function(){ return rec; });
  }).catch(function(){ return null; });
}

function referencedFontIds(lines, presets){
  var used = {};
  function add(list){ (list||[]).forEach(function(L){ if(L && L.font) used[L.font] = 1; }); }
  add(lines);
  (presets||[]).forEach(function(pr){
    (pr.items || [pr]).forEach(function(it){ if(it && it.state) add(it.state.lines); });
  });
  return Object.keys(used);
}
function unusedFontIds(storedIds, lines, presets, defaultId){
  var used = referencedFontIds(lines, presets);
  return storedIds.filter(function(id){ return id !== defaultId && used.indexOf(id) < 0; });
}

/* ---------- запись выбранного пользователем ---------- */
function storeFont(entry, buf, asDefault){
  var rec = {id:entry.id, name:entry.name, size:buf.byteLength, buf:buf};
  FONT_BYTES[rec.id] = rec;
  if(!STORE || !S.remember) return Promise.resolve(false);
  return fontStore.put(rec).then(function(ok){
    if(!ok){
      memSay('The font could not be stored ('+kb(rec.size)+') — load it again after a refresh. '+
             'Your states are still saved.');
      return false;
    }
    memSay('Font stored — '+kb(rec.size)+'. Refreshing the page will not clear it.');
    if(!asDefault) return true;
    return fontStore.setDefault(rec.id).then(function(set){
      if(set) STORE['delete'](K_FONT, false).catch(function(){});
      return set;
    });
  });
}
/* Remember снова включён — дописываем всё, что сейчас нужно */
function persistAllFonts(){
  var ids = referencedFontIds(S.lines, PRESETS);
  if(DEFAULT_FONT_ID) ids.push(DEFAULT_FONT_ID);
  ids.forEach(function(id){
    if(FONT_BYTES[id]) storeFont(FONTS[id], FONT_BYTES[id].buf, id===DEFAULT_FONT_ID);
  });
}

/* ---------- запуск ---------- */
function useStoredFont(rec){
  if(!rec) return null;
  try{
    var entry = registerFont(rec.buf, rec.name);
    FONT_BYTES[entry.id] = rec;
    return entry;
  }catch(e){ return null; }
}
/* Если настройки или States хоть раз не прочитались, их место займут пустые, и на
   следующем запуске нужные файлы будут выглядеть лишними. Поэтому запрет на очистку
   запоминается и снимается только кнопкой Clear.
   Возвращает true, если удалять можно */
function cleanupAllowed(readOk){
  if(!STORE) return Promise.resolve(false);
  if(!readOk){
    return STORE.set(K_KEEP_FONTS, '1', false).catch(function(){}).then(function(){ return false; });
  }
  return STORE.get(K_KEEP_FONTS, false).then(
    function(r){ return !(r && r.value); },
    function(){ return false; });
}
/* настройки и States → перенос старого шрифта → загрузка нужных → очистка */
function bootFonts(stateRead, statesRead){
  return Promise.all([stateRead, statesRead]).then(function(ok){
    var allowed = cleanupAllowed(ok[0] && ok[1]);
    if(!S.remember){ memSay('Not storing anything.'); return; }
    return migrateLegacyFont().then(function(legacy){
      return fontStore.getDefault().then(
        function(id){ return {id:id, known:true}; },
        function(){ return {id:null, known:false}; }
      ).then(function(def){
        var want = referencedFontIds(S.lines, PRESETS);
        if(def.id && want.indexOf(def.id) < 0) want.push(def.id);
        return Promise.all(want.map(function(id){
          return fontStore.get(id).catch(function(){ return null; }).then(useStoredFont);
        })).then(function(){
          var old = useStoredFont(legacy);
          /* пока читали, пользователь мог уже загрузить свой файл — он главнее */
          if(!DEFAULT_FONT_ID){
            var pick = (def.id && FONTS[def.id]) ? FONTS[def.id] : old;
            if(pick){
              setDefaultFont(pick.id);
              showFontCard(pick.name);
              memSay('Font restored from storage — '+kb(pick.size)+'.');
            }
          }
          refreshCapChips(); buildLineRows(); refit();
          /* удалять можно, только когда точно известно всё, что на что-то ссылается */
          return allowed.then(function(may){
            if(!(may && def.known)) return;
            return fontStore.ids().then(function(ids){
              var keep = DEFAULT_FONT_ID || def.id;
              return Promise.all(unusedFontIds(ids, S.lines, PRESETS, keep)
                .filter(function(id){ return id !== def.id; })
                .map(function(id){ return fontStore.remove(id); }));
            });
          });
        });
      });
    });
  }).catch(function(){});
}
