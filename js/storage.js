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
/* старое читается, пока нового нет. Хранилище артефакта на отсутствующий ключ отвечает отказом;
   в localStorage отказ — настоящая неудача, и подменять новое старым нельзя */
function readSaved(key, oldKey){
  function old(){ return STORE.get(oldKey,false); }
  return STORE.get(key,false).then(function(r){ return (r && r.value) ? r : old(); },
    function(e){ if(STORE_KIND === 'artifact') return old(); throw e; });
}
/* у localStorage запас куда меньше, чем у хранилища артефакта */
var MAX_B64 = (STORE_KIND==='local' ? 2.2*1024*1024 : 4.4*1024*1024);
var memInfo = document.getElementById('memInfo');
var forgetBtn = document.getElementById('forget');

var memTimer=null;
function memSay(t, keep){
  memInfo.innerHTML = t;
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

var saveTimer=null, storeReady=false;
function scheduleSave(){
  if(!STORE || !storeReady) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){
    var payload = {remember:false};
    if(S.remember){ payload = packState(); payload.v = 14; }
    STORE.set(K_STATE, JSON.stringify(payload), false).catch(function(){});
  }, 700);
}
function forgetAll(){
  if(!STORE) return;
  fontStore.clear();
  LIB = [];                    /* файлов больше нет — в списке им делать нечего */
  STORE['delete'](K_STATE,false).catch(function(){});
  STORE['delete'](K_OLD_STATE,false).catch(function(){});
  memSay('Storage cleared. Saved states were kept.');
}
forgetBtn.addEventListener('click', function(){ forgetAll(); });
document.getElementById('remember').addEventListener('change', function(){
  S.remember = this.checked;
  if(!S.remember){ forgetAll(); memSay('Not storing anything.'); }
  else {
    memSay('');
    persistAllFonts();
    scheduleSave();
  }
});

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
  straightenShape(st.plane);
  carryPlane(st);
  carryBlock(st);
  /* после carryBlock: только теперь известно, кто стоит в блоке. Новые блоки выпрямляются здесь */
  splitFields(st);
  (st.blocks||[]).forEach(straightenShape);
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

function restore(){
  if(!STORE){
    S.remember = false;
    forgetBtn.disabled = true;
    document.getElementById('remember').checked = false;
    document.getElementById('remember').disabled = true;
    memSay('Persistent storage is unavailable here — the font lasts until you reload.', true);
    return Promise.resolve(false);
  }
  var bent = false;
  /* результат: удалось ли прочитать настройки (их отсутствие — тоже удача) */
  return readSaved(K_STATE, K_OLD_STATE).then(function(r){
    if(!r || !r.value) return;
    var saved = JSON.parse(r.value);
    var before = STRAIGHTENED;
    migrateSettings(saved);
    bent = STRAIGHTENED > before;
    Object.keys(saved).forEach(function(k){ if(k in S) S[k]=saved[k]; });
    PREV = null;
    if(saved.layers) adoptLayers();
    syncUI(); render();
  }).then(function(){ return true; }, function(){ return false; }).then(function(ok){
    storeReady = true;
    if(bent && ok) scheduleSave();   /* записать сразу: сообщение разовое */
    return ok;
  });
}
