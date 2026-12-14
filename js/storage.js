/* Persistence between sessions: artifact storage or localStorage. */
"use strict";

/* ---------- память между сессиями ---------- */
/* Хранилище: в артефакте есть window.storage, на обычном сайте (GitHub Pages)
   его нет — тогда работаем через localStorage с тем же асинхронным интерфейсом.
   Если недоступно и оно (приватный режим), остаёмся без памяти между сессиями. */
var STORE_KIND = 'none';
var STORE = (function(){
  if(typeof window!=='undefined' && window.storage && typeof window.storage.get==='function'){
    STORE_KIND = 'artifact';
    return window.storage;
  }
  try{
    var probe = 'typewarp:probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
  }catch(e){ return null; }
  STORE_KIND = 'local';
  var LS = window.localStorage;
  return {
    get: function(k){
      var v;
      try{ v = LS.getItem(k); }catch(e){ return Promise.reject(e); }
      return Promise.resolve(v===null ? null : {key:k, value:v, shared:false});
    },
    set: function(k, v){
      try{ LS.setItem(k, v); }catch(e){ return Promise.reject(e); }
      return Promise.resolve({key:k, value:v, shared:false});
    },
    'delete': function(k){
      try{ LS.removeItem(k); }catch(e){ return Promise.reject(e); }
      return Promise.resolve({key:k, deleted:true, shared:false});
    },
    list: function(prefix){
      var keys=[];
      try{
        for(var i=0;i<LS.length;i++){
          var k=LS.key(i);
          if(!prefix || k.indexOf(prefix)===0) keys.push(k);
        }
      }catch(e){ return Promise.reject(e); }
      return Promise.resolve({keys:keys, prefix:prefix, shared:false});
    }
  };
})();
var K_FONT='typewarp:font';
/* сохранения версии с метки before-layers только читаются: новая пишет под своими именами,
   и после отката старая находит свою работу такой, какой оставила */
var K_STATE='typewarp:state2', K_OLD_STATE='typewarp:state';
var K_PAUSED='typewarp:paused';     /* стоит, пока Remember выключен */
/* null — ключа нет. Хранилище артефакта на отсутствующий ключ отвечает отказом, как и на неудачу:
   различает их список ключей. В localStorage отказ — всегда настоящая неудача */
function readOptional(key){
  return STORE.get(key,false).catch(function(e){
    if(STORE_KIND !== 'artifact') throw e;
    if(!STORE.list) return null;
    return STORE.list(key,false).then(function(l){
      if(((l && l.keys) || []).indexOf(key) >= 0) throw e;
      return null;
    });
  });
}
/* старое читается, пока нового нет; неудачное чтение нового старым не подменяется */
function readSaved(key, oldKey){
  return readOptional(key).then(function(r){ return (r && r.value) ? r : readOptional(oldKey); });
}
/* нечитаемое сохранение откладывается под свободным именем, прежде чем на его место что-то
   запишут. true — копия точно лежит */
function keepAside(key, raw, n){
  n = n || 1;
  var name = key + '.unreadable' + (n > 1 ? n : '');
  return readOptional(name).then(function(r){
    if(r && r.value) return r.value === raw ? true : (n < 9 ? keepAside(key, raw, n+1) : false);
    return STORE.set(name, raw, false).then(function(){ return true; });
  }).catch(function(){ return false; });
}
/* что сказать после загрузки: сообщения шрифтов иначе затёрли бы это */
var LOAD_TROUBLE = [];
function sayLoadTrouble(){ if(LOAD_TROUBLE.length) memSay(LOAD_TROUBLE.join(' '), true); }
/* браузер может сам стереть данные сайта; просьба сохранить их — один раз, после действия человека */
var askedToKeep = false;
function askToKeep(){
  if(askedToKeep || typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.persist) return;
  askedToKeep = true;
  navigator.storage.persist().catch(function(){});
}
/* у localStorage запас куда меньше, чем у хранилища артефакта */
var MAX_B64 = (STORE_KIND==='local' ? 2.2*1024*1024 : 4.4*1024*1024);
var memInfo = document.getElementById('memInfo');
var forgetBtn = document.getElementById('forget');

var memTimer=null;
function memSay(t, keep){
  memInfo.innerHTML = t;
  echoMessage(t, keep);
  clearTimeout(memTimer);
  if(t && !keep) memTimer = setTimeout(function(){ memInfo.innerHTML=''; }, 5000);
}
function b64FromBuf(buf){
  var bytes=new Uint8Array(buf), chunk=0x8000, parts=[];
  for(var i=0;i<bytes.length;i+=chunk) parts.push(String.fromCharCode.apply(null, bytes.subarray(i,i+chunk)));
  return btoa(parts.join(''));
}
function bufFromB64(s){
  var bin=atob(s), out=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i);
  return out.buffer;
}
function kb(n){ return n>=1048576 ? (n/1048576).toFixed(1)+' MB' : Math.round(n/1024)+' KB'; }

var saveTimer=null, storeReady=false, saveFailed=false;
function saveNow(){
  saveTimer = null;
  if(!STORE || !storeReady || !S.remember) return;
  var payload = packState(); payload.v = 14;
  STORE.set(K_STATE, JSON.stringify(payload), false).then(function(){ saveFailed = false; }, function(){
    if(!saveFailed) memSay('Browser storage is full — changes are not being saved.', true);
    saveFailed = true;
  });
}
function scheduleSave(){
  if(!STORE || !storeReady || !S.remember) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 700);
}
/* отложенная запись выполняется сразу: страницу закрывают или запись сейчас выключат */
function flushSave(){
  if(saveTimer === null) return;
  clearTimeout(saveTimer);
  saveNow();
}
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') flushSave(); });

/* выключенный Remember только перестаёт писать: сохранённое остаётся до Clear */
function setRemember(on){
  if(!on) flushSave();
  S.remember = on;
  document.getElementById('remember').checked = on;
  if(!STORE) return;
  if(!on){
    clearTimeout(saveTimer); saveTimer = null;
    STORE.set(K_PAUSED, '1', false).catch(function(){});
    memSay('Not saving changes. What is stored stays until Clear.');
    return;
  }
  STORE['delete'](K_PAUSED, false).catch(function(){});
  memSay('');
  persistAllFonts();
  scheduleSave();
}
function forgetAll(){
  if(!STORE) return;
  clearTimeout(saveTimer); saveTimer = null;
  fontStore.clear();
  LIB = [];                    /* файлов больше нет — в списке им делать нечего */
  /* не удаление, а отметка: иначе вернулось бы сохранение прежней версии, а оно не трогается */
  STORE.set(K_STATE, JSON.stringify({cleared:true}), false).catch(function(){});
  renderFontsPanel();
  memSay('Storage cleared. Saved states were kept.');
}
var clearArmed = null;
function disarmClear(){
  clearTimeout(clearArmed); clearArmed = null;
  forgetBtn.textContent = 'Clear'; forgetBtn.classList.remove('armed');
}
/* Clear удаляет файлы шрифтов, поэтому просит второго нажатия */
function pressClear(){
  if(!clearArmed){
    clearArmed = setTimeout(function(){ disarmClear(); memSay(''); }, 3000);
    forgetBtn.textContent = 'Tap again'; forgetBtn.classList.add('armed');
    memSay('Clear deletes the stored fonts and canvas.', true);
    return 'armed';
  }
  disarmClear();
  forgetAll();
  return 'cleared';
}
forgetBtn.addEventListener('click', function(){ pressClear(); });
document.getElementById('remember').addEventListener('change', function(){ setRemember(this.checked); });

/* ---------- миграции ---------- */
/* раньше у огибающей было ещё по две точки на ребре. Теперь рёбра прямые: углы остаются,
   а двенадцать точек изогнутой фигуры ложатся рядом (curved) и больше не читаются */
var STRAIGHTENED = 0;
var OLD_EDGES = [['t1','c00','c10',1/3], ['t2','c00','c10',2/3], ['r1','c10','c11',1/3], ['r2','c10','c11',2/3],
                 ['b1','c01','c11',1/3], ['b2','c01','c11',2/3], ['l1','c00','c01',1/3], ['l2','c00','c01',2/3]];
function straightenShape(owner){
  if(!owner) return;
  if(!owner.skew) owner.skew = {x:0, y:0};
  var h = owner.h;
  if(!h || !OLD_EDGES.some(function(e){ return h[e[0]]; })) return;
  var bent = OLD_EDGES.some(function(e){
    var p = h[e[0]], a = h[e[1]], b = h[e[2]], t = e[3];
    return p && Math.hypot(p[0]-a[0]-(b[0]-a[0])*t, p[1]-a[1]-(b[1]-a[1])*t) > 1e-4;
  });
  if(bent){
    if(!owner.curved) owner.curved = JSON.parse(JSON.stringify(h));
    STRAIGHTENED++;
  }
  owner.h = {c00:h.c00, c10:h.c10, c11:h.c11, c01:h.c01};
}
/* зовётся после загрузки шрифтов: их сообщение иначе затёрло бы это */
function sayStraightened(){
  if(STRAIGHTENED) memSay('Curved edges from the old editor were straightened.', true);
}

/* Members of a bent block used to be drawn flat, their own bend hidden. It shows now, so in a save
   made before (a block without keeps) the hidden bend moves to aside: the picture stays as it was saved.
   Under a straight block it simply shows again */
function setHiddenBends(st){
  var by = {};
  (st.blocks || []).forEach(function(b){ by[b.id] = b; });
  (st.layers || []).forEach(function(r){
    var id = r.blk, seen = {};
    while(id && by[id] && !seen[id]){
      var b = by[id];
      if(!b.keeps && b.h && !isUnbent(b) && r.h && !isUnbent({h:r.h, skew:r.skew})){
        r.aside = {h:r.h, skew:r.skew, mode:r.mode};
        r.h = defaultHandles(); r.skew = noSkew(); r.mode = 'persp';
      }
      seen[id] = true; id = b.parent;
    }
  });
  (st.blocks || []).forEach(function(b){ b.keeps = 1; });
}
/* Форма одного снимка настроек (текущего или сохранённого состояния).
   Идемпотентна: смотрит на наличие полей, а не на номер версии */
function migrateStateShape(st){
  if(!st) return st;
  if('inv' in st){                       /* галочка Dark on light стала двумя цветами */
    if(!st.ink) st.ink = st.inv ? '#16161a' : '#f4f3ef';
    if(!st.bg)  st.bg  = st.inv ? '#f2f1ec' : '#16161a';
    delete st.inv;
  }
  function fields(lines, of){
    (lines||[]).forEach(function(L){
      if(L.font===undefined) L.font = null;   /* null — общий шрифт */
      /* раньше трекинг и зазор между полями были одни на всех */
      if(L.track===undefined) L.track = of.track || 0;
      if(L.space===undefined) L.space = (of.softLead===undefined ? 120 : of.softLead);
    });
  }
  fields(st.lines, st);
  (st.layers||[]).forEach(function(r){ fields(r.lines, r); });
  if(st.lines && !st.layers) wrapLayer(st);   /* раньше композиция была одна */
  (st.layers||[]).forEach(straightenShape);
  /* opacity came after v14 as a field of its own: a save without it is fully opaque */
  (st.layers||[]).forEach(function(r){ if(r) r.inkOpacity = opacityOf(r.inkOpacity); });
  straightenShape(st.plane);
  carryPlane(st);
  carryBlock(st);
  /* после carryBlock: только теперь известно, кто стоит в блоке. Новые блоки выпрямляются здесь */
  splitFields(st);
  (st.blocks||[]).forEach(straightenShape);
  /* blocks inside blocks came after v14 as parent: a save without it has every block at the top.
     A parent that names no block, or a loop, goes back to the top */
  (st.blocks||[]).forEach(function(b){ if(b && b.parent === undefined) b.parent = ''; });
  if(st.blocks) fixParents(st.blocks);
  setHiddenBends(st);
  return st;
}
/* сохранённые настройки: цепочка 8 → 9 → … → 14 */
function migrateSettings(saved){
  if(!saved || saved.remember===false) return saved;
  /* в v9 интервалы поменялись ролями: чип строки стал интерлиньяжем внутри поля,
     ползунок — зазором между полями. Переносим прежние значения, а не сбрасываем */
  if(saved.v === 8 && saved.lines && saved.lines.length){
    var oldInside = (saved.softLead===undefined ? 100 : saved.softLead);
    var oldBetween = 120;
    for(var q=1;q<saved.lines.length;q++){
      if(saved.lines[q] && saved.lines[q].gap!==undefined){ oldBetween = saved.lines[q].gap; break; }
    }
    saved.softLead = oldBetween;
    saved.lines.forEach(function(L){ L.gap = oldInside; });
    saved.v = 9;
  }
  /* состояния старых сборок могли зафиксировать режимы, которых тогда ещё не было —
     их не восстанавливаем, иначе новая логика молча не включится */
  if(!(saved.v >= 9)){
    delete saved.box; delete saved.mode; delete saved.guides; delete saved.track;
    /* строки старого формата: текст лежал отдельно, разносим по строкам */
    if(saved.lines && saved.text!==undefined){
      var parts = String(saved.text).split('\n');
      saved.lines = saved.lines.map(function(L,i){
        L.text = parts[i]!==undefined ? parts[i] : '';
        return L;
      });
    } else delete saved.lines;
    if(saved.main===undefined) saved.main = 0;
  }
  migrateStateShape(saved);
  saved.v = 14;
  return saved;
}

/* запись слоя или блока, которую нечем показать, пропускается; число пропущенных */
function soundLayer(r){
  return !!r && typeof r === 'object' && Array.isArray(r.lines) &&
         r.lines.every(function(L){ return !!L && typeof L === 'object'; });
}
function dropBadRecords(st){
  var dropped = 0;
  function sift(key, good){
    if(!st || !Array.isArray(st[key])) return;
    var left = st[key].filter(good);
    dropped += st[key].length - left.length;
    st[key] = left;
  }
  var had = st && Array.isArray(st.layers) && st.layers.length;
  sift('layers', soundLayer);
  sift('blocks', function(b){ return !!b && typeof b === 'object'; });
  if(had && !st.layers.length) throw new Error('no layer can be read');
  return dropped;
}
/* earlier versions started with a layer reading TYPE WARP, and saved it. With no font in the browser
   it was never drawn: it is not the user's work. Called once the library is known to be empty */
function dropPlaceholder(){
  ensureLayers(); stowLayer();
  var r = S.layers[0], L = r && r.lines[0];
  if(S.layers.length !== 1 || r.blk || r.lines.length !== 1 || L.text !== 'TYPE WARP' || L.font) return false;
  L.text = S.lines[0].text = '';
  return true;
}
function applySaved(saved){
  migrateSettings(saved);
  Object.keys(saved).forEach(function(k){ if(k in S) S[k]=saved[k]; });
  S.kernMode = false;                 /* Kern is a mode, not a setting: a reload starts with it off */
  PREV = null;
  if(saved.layers) adoptLayers();
  syncUI(); render();
}
function restore(){
  if(!STORE){
    S.remember = false;
    forgetBtn.disabled = true;
    document.getElementById('remember').checked = false;
    document.getElementById('remember').disabled = true;
    memSay('Persistent storage is unavailable here — the font lasts until you reload.', true);
    return Promise.resolve(false);
  }
  ensureLayers(); stowLayer();
  var home = JSON.stringify(S), homePrev = PREV;
  var bent = false, raw = null, paused = false;
  /* не вышло: на холсте снова то, что было, а прочитанное, если оно есть, откладывается */
  function failed(){
    S = JSON.parse(home); PREV = homePrev;
    try{ resetBends(); syncUI(); render(); }catch(e){}
    if(raw === null){
      LOAD_TROUBLE.push('Saved work could not be read. Changes are not being saved, so it stays as it is.');
      return {ok:false, write:false};
    }
    return keepAside(K_STATE, raw).then(function(kept){
      LOAD_TROUBLE.push(kept ? 'Saved work could not be opened. A copy was set aside in browser storage.'
                             : 'Saved work could not be opened. Changes are not being saved, so it stays as it is.');
      return {ok:false, write:kept};
    });
  }
  /* результат: удалось ли прочитать настройки (их отсутствие — тоже удача) */
  return readOptional(K_PAUSED).then(function(r){ paused = !!(r && r.value); }, function(){})
  .then(function(){ return readSaved(K_STATE, K_OLD_STATE); })
  .then(function(r){
    if(!r || !r.value) return {ok:true, write:true};
    raw = r.value;
    var saved = JSON.parse(raw);
    if(saved.cleared) return {ok:true, write:true};
    var dropped = dropBadRecords(saved);
    var before = STRAIGHTENED;
    applySaved(saved);
    bent = STRAIGHTENED > before;
    if(!dropped) return {ok:true, write:true};
    return keepAside(K_STATE, raw).then(function(kept){
      LOAD_TROUBLE.push(kept ? 'Part of the saved work could not be read. A copy of all of it was set aside in browser storage.'
                             : 'Part of the saved work could not be read. Changes are not being saved, so it stays as it is.');
      return {ok:true, write:kept};
    });
  })
  .catch(failed)
  .then(function(res){
    if(paused){
      S.remember = false;
      document.getElementById('remember').checked = false;
    }
    storeReady = res.write;
    sayLoadTrouble();
    if(bent && res.ok) scheduleSave();   /* записать сразу: сообщение разовое */
    return res.ok;
  });
}
