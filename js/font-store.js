/* Font file storage: IndexedDB (old storage as fallback), the library index, legacy migration, startup. */
"use strict";

/* ---------- хранилище файлов шрифтов ---------- */
var K_DEFAULT_FONT = 'typewarp:defaultFont', FONT_PREFIX = 'typewarp:font:';
var K_KEEP_FONTS = 'typewarp:keepFonts';   /* ключ прежних версий: очистки больше нет, но Clear его убирает */
var K_LIBRARY = 'typewarp:library';
var K_DEFAULT_AXES = 'typewarp:defaultAxes';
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
  /* файлы, оставшиеся в старом хранилище, переезжают в IndexedDB: там не тесно. Старая запись
     удаляется, только когда новая прочиталась обратно той же */
  adoptOld: function(){
    return openFontDB().then(function(db){
      if(!db) return;
      return oldIds().then(function(ids){
        return ids.reduce(function(chain, id){
          return chain.then(function(){
            return oldGet(id).then(function(rec){
              if(!rec) return;
              return idbRun(db, 'readwrite', function(s){ return s.put(rec); })
                .then(function(){ return idbRun(db, 'readonly', function(s){ return s.get(id); }); })
                .then(function(back){
                  if(back && back.buf && back.buf.byteLength === rec.buf.byteLength)
                    return STORE['delete'](FONT_PREFIX+id, false);
                });
            }).catch(function(){});
          });
        }, Promise.resolve());
      });
    }).catch(function(){});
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
      STORE['delete'](K_LIBRARY, false).catch(function(){});
      STORE['delete'](K_DEFAULT_AXES, false).catch(function(){});
    }
    return self.ids().then(function(ids){
      return Promise.all(ids.map(function(id){ return self.remove(id); }));
    }).catch(function(){});
  },
  setDefault: function(id){
    if(!STORE) return Promise.resolve(false);
    return STORE.set(K_DEFAULT_FONT, id, false).then(function(){ return true; }, function(){ return false; });
  },
  /* оси общего шрифта лежат рядом с указателем на него */
  setDefaultAxes: function(axes){
    if(!STORE) return Promise.resolve(false);
    var op = axes ? STORE.set(K_DEFAULT_AXES, JSON.stringify(axes), false) : STORE['delete'](K_DEFAULT_AXES, false);
    return op.then(function(){ return true; }, function(){ return false; });
  },
  getDefaultAxes: function(){
    if(!STORE) return Promise.resolve(null);
    return STORE.get(K_DEFAULT_AXES, false).then(function(r){
      try{ return (r && r.value) ? JSON.parse(r.value) : null; }catch(e){ return null; }
    }, function(){ return null; });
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
    (pr.items || [pr]).forEach(function(it){
      if(!it || !it.state) return;
      add(it.state.lines);
      (it.state.layers||[]).forEach(function(r){ add(r.lines); });
    });
  });
  return Object.keys(used);
}

/* ---------- индекс библиотеки ---------- */
/* в хранилище лежит только описание шрифтов; сами файлы — рядом и разбираются, когда нужны */
function saveLibrary(){
  if(!STORE || !S.remember) return Promise.resolve(false);
  return STORE.set(K_LIBRARY, JSON.stringify(LIB), false).then(function(){ return true; }, function(){ return false; });
}
/* отклонение — прочитать не удалось; пустая библиотека и нечитаемая — не одно и то же */
function loadLibrary(){
  if(!STORE) return Promise.resolve([]);
  return STORE.get(K_LIBRARY, false).then(function(r){
    var list = (r && r.value) ? JSON.parse(r.value) : [];
    if(!Array.isArray(list)) throw new Error('bad library');
    return list;
  });
}

/* ---------- запись выбранного пользователем ---------- */
function storeFont(entry, buf, asDefault, quiet){
  var rec = {id:entry.id, name:entry.name, size:buf.byteLength, buf:buf};
  FONT_BYTES[rec.id] = rec;
  if(!STORE || !S.remember) return Promise.resolve(false);
  return fontStore.put(rec).then(function(ok){
    if(ok) askToKeep();
    if(!ok){
      if(!quiet) memSay('The font could not be stored ('+kb(rec.size)+') — load it again after a refresh. '+
                        'Your states are still saved.');
      return false;
    }
    if(!quiet) memSay('Font stored — '+kb(rec.size)+'. Refreshing the page will not clear it.');
    if(!asDefault) return true;
    return fontStore.setDefault(rec.id);
  });
}
/* Remember снова включён — дописываем всё, что сейчас в библиотеке и известно */
function persistAllFonts(){
  Object.keys(FONT_BYTES).forEach(function(id){
    if(FONTS[id]) storeFont(FONTS[id], FONT_BYTES[id].buf, id === DEFAULT_FONT_ID, true);
  });
  if(DEFAULT_FONT_ID && STORE && S.remember) fontStore.setDefaultAxes(DEFAULT_AXES);
  saveLibrary();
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
/* шрифт из библиотеки — по требованию: файл читается и разбирается, когда его выбрали.
   Из списка он убирается, только если чтение удалось и файла в хранилище нет */
function ensureFont(id){
  if(FONTS[id]) return Promise.resolve(FONTS[id]);
  return fontStore.get(id).then(function(rec){
    var entry = useStoredFont(rec);
    if(entry) return entry;
    if(rec) memSay('That font file can’t be read.');
    else {
      libraryDrop(id); saveLibrary();
      memSay('That font is no longer stored — add it again.');
      renderFontsPanel();
    }
    return null;
  }, function(){
    memSay('Couldn’t read that font from storage — try again.');
    return null;
  });
}
/* настройки и States → перенос старого шрифта → индекс → шрифты, нужные полям.
   Файлы не удаляются никогда: убирает их только пользователь */
function bootFonts(stateRead, statesRead){
  return Promise.all([stateRead, statesRead]).then(function(){
    /* с выключенным Remember всё читается как обычно, но ничего не переносится и не пишется */
    var moved = !S.remember ? Promise.resolve(null)
              : migrateLegacyFont().then(function(legacy){ return fontStore.adoptOld().then(function(){ return legacy; }); });
    return moved.then(function(legacy){
      var defRead = fontStore.getDefault().then(function(id){ return id; }, function(){ return null; });
      var axesRead = fontStore.getDefaultAxes();
      var libRead = loadLibrary().then(function(list){ return {ok:true, list:list}; },
                                       function(){ return {ok:false, list:[]}; });
      return Promise.all([defRead, libRead, axesRead]).then(function(both){
        var defId = both[0], lib = both[1], defAxes = both[2];
        /* пока читали, пользователь мог уже добавить свои файлы — они остаются */
        lib.list.forEach(function(m){ if(!LIB.some(function(x){ return x.id === m.id; })) LIB.push(m); });
        var want = referencedFontIds(allLines(), PRESETS);
        if(defId && want.indexOf(defId) < 0) want.push(defId);
        return fontStore.ids().catch(function(){ return []; }).then(function(stored){
          /* файлы без записи в индексе — от прежних версий: разбираем один раз, чтобы описать */
          var unindexed = lib.ok ? stored.filter(function(id){
            return !LIB.some(function(m){ return m.id === id; });
          }) : [];
          /* записи прежних версий описывались иначе (без осей, по именам 1.x): читаем один раз заново */
          var rescan = LIB.filter(function(m){ return m.v !== META_V; }).map(function(m){ return m.id; });
          var load = want.concat(unindexed.concat(rescan).filter(function(id, i, all){
            return want.indexOf(id) < 0 && all.indexOf(id) === i;
          }));
          return Promise.all(load.map(function(id){
            return fontStore.get(id).catch(function(){ return null; }).then(useStoredFont);
          })).then(function(){
            var old = useStoredFont(legacy);
            if(!DEFAULT_FONT_ID){
              var pick = (defId && FONTS[defId]) ? FONTS[defId] : old;
              if(pick){
                setDefaultFont(pick.id);
                if(pick.id === defId) setDefaultAxes(defAxes);
                memSay('Font restored from storage — '+kb(pick.size)+'.');
              }
            }
            splitLoaded();                 /* миграция ждала шрифтов: теперь ширины известны */
            if(lib.ok && !LIB.length && !stored.length && !DEFAULT_FONT_ID) dropPlaceholder();
            settle(); renderFontsPanel();
            if(lib.ok) saveLibrary();      /* нечитаемый индекс не затираем: он ещё может пригодиться */
            if(!S.remember) memSay('Not saving changes. What is stored stays until Clear.', true);
          });
        });
      });
    });
  }).catch(function(){});
}
