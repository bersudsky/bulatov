/* Saved states and sets of four mirrored variations. */
"use strict";

/* ---------- сохранённые состояния ---------- */
var K_PRESETS='typewarp:presets2', K_OLD_PRESETS='typewarp:presets', PRESETS=[];
var presetList=document.getElementById('presetList');
var presetName=document.getElementById('presetName');

/* неискажённые рамки всех слоёв: по ним отражаются места и рисуется значок */
function layerBoxes(){
  ensureLayers();
  var out = {};
  S.layers.forEach(function(r){
    var shape = layerShape(r.uid); if(!shape) return;
    out[r.uid] = {x:shape.bb.x, y:shape.bb.y, w:shape.bb.w, h:shape.bb.h};
  });
  return out;
}
/* зеркальные варианты огибающей: углы меняются местами так, чтобы сохранился порядок обхода */
function mirrorX(h){
  function P(k){ return [1-h[k][0], h[k][1]]; }
  return {c00:P('c10'), c10:P('c00'), c11:P('c01'), c01:P('c11')};
}
function mirrorY(h){
  function P(k){ return [h[k][0], 1-h[k][1]]; }
  return {c00:P('c01'), c10:P('c11'), c11:P('c10'), c01:P('c00')};
}
/* одно зеркало меняет знак обоих углов наклона, два возвращают его */
function mirrorSkew(skew, flipX, flipY){
  var k = flipX !== flipY ? -1 : 1, s = skew || noSkew();
  return {x:k*s.x || 0, y:k*s.y || 0};
}
/* вся композиция в зеркале: каждая огибающая и место слоя относительно середины всех рамок.
   Блок переезжает на зеркальное место целиком и зеркалит свой изгиб: порядок, выключка и
   прямые участники те же. blocks меняются на месте */
function mirrorLayers(layers, rects, flipX, flipY, blocks){
  var all = unionRect(layers.map(function(r){ return rects[r.uid]; }));
  var shift = {};
  (blocks || []).forEach(function(b){
    var own = unionRect(layers.filter(function(r){ return r.blk === b.id && r.visible !== false; })
                              .map(function(r){ return rects[r.uid]; }));
    var d = {x: own && flipX ? 2*(all.x+all.w/2 - (own.x+own.w/2)) : 0,
             y: own && flipY ? 2*(all.y+all.h/2 - (own.y+own.h/2)) : 0};
    b.x += d.x; b.top += d.y;
    if(b.h){
      if(flipX) b.h = mirrorX(b.h);
      if(flipY) b.h = mirrorY(b.h);
      b.skew = mirrorSkew(b.skew, flipX, flipY);
    }
    shift[b.id] = d;
  });
  return layers.map(function(r){
    var o = JSON.parse(JSON.stringify(r)), b = rects[r.uid];
    if(o.blk){ var d = shift[o.blk]; if(d){ o.x += d.x; o.y += d.y; } return o; }
    o.skew = mirrorSkew(o.skew, flipX, flipY);
    if(flipX){ o.h = mirrorX(o.h); if(b) o.x += 2*(all.x+all.w/2 - (b.x+b.w/2)); }
    if(flipY){ o.h = mirrorY(o.h); if(b) o.y += 2*(all.y+all.h/2 - (b.y+b.h/2)); }
    return o;
  });
}
function mirrorItems(){
  var boxes = layerBoxes(), ar = (geo.bb ? geo.bb.w/geo.bb.h : 4);
  return [['Original',false,false], ['Mirrored',true,false], ['Flipped',false,true], ['Flipped mirrored',true,true]]
    .map(function(v){
      var st = scopedSnapshot(selected()), moved = {};
      var layers = mirrorLayers(st.layers, boxes, v[1], v[2], st.blocks);
      layers.forEach(function(r, i){
        var b = boxes[r.uid];
        if(b) moved[r.uid] = {x:b.x + r.x - st.layers[i].x, y:b.y + r.y - st.layers[i].y, w:b.w, h:b.h};
      });
      st.layers = layers;
      return {label:v[0], state:st, ar:ar, boxes:moved};
    });
}
/* углы огибающей с наклоном, растянутые на прямоугольник b */
function silhouette(h, skew, b){
  return KEYS.map(function(k){
    var q = skewUV(skew, b, h[k][0], h[k][1]);
    return [b.x+q[0]*b.w, b.y+q[1]*b.h];
  });
}
/* свободный слой — своим силуэтом, блок — одним, по своему изгибу на общей рамке участников */
function stateSilhouettes(st, boxes){
  var shapes = [], seen = {};
  st.layers.forEach(function(r){
    if(r.visible === false || !boxes[r.uid]) return;
    if(!r.blk){ shapes.push(silhouette(r.h, r.skew, boxes[r.uid])); return; }
    if(seen[r.blk]) return;
    seen[r.blk] = true;
    var rect = unionRect(st.layers.filter(function(m){ return m.blk === r.blk && m.visible !== false; })
                                  .map(function(m){ return boxes[m.uid]; }));
    var b = (st.blocks || []).filter(function(x){ return x.id === r.blk; })[0] || {};
    shapes.push(silhouette(b.h || defaultHandles(), b.skew, rect));
  });
  return shapes;
}
/* иконка: силуэты на своих местах (один предмет без рамок — по пропорции ar), вписанные в превью */
function presetIcon(st, ar, boxes){
  var one = stateLayer(st); if(!one || !one.h) return '';
  ar = (isFinite(ar) && ar>0.05) ? ar : 4;
  var shapes = st.layers && st.layers.length>1 && boxes ? stateSilhouettes(st, boxes) : [];
  if(!shapes.length){
    var b = one.blk && (st.blocks || []).filter(function(x){ return x.id === one.blk; })[0];
    var rect = {x:0, y:0, w:ar, h:1};
    shapes = [b ? silhouette(b.h || defaultHandles(), b.skew, rect) : silhouette(one.h, one.skew, rect)];
  }
  var nx=1e9,ny=1e9,xx=-1e9,xy=-1e9;
  shapes.forEach(function(pts){ pts.forEach(function(q){
    if(!isFinite(q[0])||!isFinite(q[1])) return;
    if(q[0]<nx)nx=q[0]; if(q[0]>xx)xx=q[0];
    if(q[1]<ny)ny=q[1]; if(q[1]>xy)xy=q[1];
  });});
  var w=Math.max(xx-nx,1e-6), hh=Math.max(xy-ny,1e-6);
  var W=28, H=19, pad=2.5;
  var k=Math.min((W-pad*2)/w, (H-pad*2)/hh);
  var ox=(W-w*k)/2 - nx*k, oy=(H-hh*k)/2 - ny*k;
  var d = shapes.map(function(pts){
    return pts.map(function(q,i){ return (i?'L':'M') + (q[0]*k+ox).toFixed(1) + ' ' + (q[1]*k+oy).toFixed(1); }).join('')+'Z';
  }).join('');
  return '<svg class="picon" viewBox="0 0 '+W+' '+H+'"><path d="'+d+'" fill="currentColor"/></svg>';
}
function renderPresets(){
  presetList.innerHTML='';
  if(!PRESETS.length){
    presetList.innerHTML='<div class="hint">Everything is saved except the font file itself.</div>';
    return;
  }
  PRESETS.forEach(function(pr,i){
    presetList.appendChild(pr.items ? setRow(pr,i) : singleRow(pr,i));
  });
}
function removePreset(i){ PRESETS.splice(i,1); persistPresets(); renderPresets(); }
/* поле имени: Enter — сохранить, Escape — вернуть, пустое имя не принимается */
function wireRename(el, pr){
  el.value = pr.name;
  function commit(){
    var v = el.value.trim();
    if(!v){ el.value = pr.name; return; }
    if(v === pr.name) return;
    pr.name = v; persistPresets();
  }
  el.addEventListener('change', commit);
  el.addEventListener('blur', commit);
  el.addEventListener('keydown', function(ev){
    if(ev.key==='Enter'){ ev.preventDefault(); el.blur(); }
    if(ev.key==='Escape'){ el.value = pr.name; el.blur(); }
  });
}
function singleRow(pr,i){
  var r=document.createElement('div');
  r.className='row prow';
  r.innerHTML='<button class="papply" title="Apply state">'+presetIcon(pr.state, pr.ar, pr.boxes)+'</button>'+
    '<input class="pname" spellcheck="false" title="Rename state">'+
    '<button class="pdel" title="Delete state" aria-label="Delete state">'+icon('trash')+'</button>';
  wireRename(r.querySelector('.pname'), pr);
  r.querySelector('.papply').addEventListener('click',function(){ applyPreset(i); });
  r.querySelector('.pdel').addEventListener('click',function(){ removePreset(i); });
  return r;
}
/* набор — одна запись со списком вариантов; плитки применяются по клику */
function setRow(pr,i){
  var box=document.createElement('div');
  box.className='pset';
  var head=document.createElement('div');
  head.className='psethead';
  head.innerHTML='<input class="psetname" spellcheck="false" title="Rename set">'+
    '<span class="psetcount">'+pr.items.length+'</span>'+
    '<button class="pdel" title="Delete set" aria-label="Delete set">'+icon('trash')+'</button>';
  wireRename(head.querySelector('.psetname'), pr);
  head.querySelector('.pdel').addEventListener('click',function(){ removePreset(i); });
  box.appendChild(head);
  var grid=document.createElement('div');
  grid.className='psetgrid';
  pr.items.forEach(function(it,j){
    var b=document.createElement('button');
    b.className='pvar';
    b.title=it.label || pr.name;
    b.innerHTML=presetIcon(it.state, it.ar, it.boxes);
    b.addEventListener('click',function(){ applyPreset(i,j); });
    grid.appendChild(b);
  });
  box.appendChild(grid);
  return box;
}
function applyPreset(i, j){
  var pr=PRESETS[i]; if(!pr) return;
  var st=(pr.items && j!==undefined) ? (pr.items[j] && pr.items[j].state) : pr.state;
  if(!st) return;
  CURRENT_PRESET = pr.items ? null : pr;   /* от одиночного состояния наследуется имя набора */
  finishTyping();
  /* состояние заменяет слои целиком — отмена возвращает прежнюю композицию тоже целиком */
  pushUndo(JSON.stringify({op:'state', state:presetSnapshot()}));
  if(st.part){                              /* снимок части: остальное на холсте не трогаем */
    applyPartialState(st);
    PREV = null; pruneSelection(); checkOutSelection(); resetSelection();
    syncUI(); refit();
    return;
  }
  Object.keys(st).forEach(function(k){ if(k in S && k !== 'editor') S[k]=JSON.parse(JSON.stringify(st[k])); });
  if(st.layers) adoptLayers();
  PREV = null; SEL = []; INSIDE = ''; resetSelection();
  syncUI(); refit();
}
var CURRENT_PRESET = null;   /* состояние, с которым сейчас работаем */
/* одноимённые записи не перетирают друг друга: к имени добавляется номер */
function uniqueName(base){
  var used={};
  PRESETS.forEach(function(p){ used[p.name]=1; });
  if(!used[base]) return base;
  var n=2;
  while(used[base+' '+n]) n++;
  return base+' '+n;
}
/* состояния, которые нечем показать, лежат как были и пишутся обратно; locked — список
   прочитать не удалось и копии нет: поверх него не пишут */
var KEPT_PRESETS = [], PRESETS_LOCKED = false;
function persistPresets(){
  if(!STORE) return;
  if(PRESETS_LOCKED){
    memSay('The saved states could not be read, so this change is not stored.', true);
    return;
  }
  STORE.set(K_PRESETS, JSON.stringify(PRESETS.concat(KEPT_PRESETS)), false).then(askToKeep, function(){
    memSay('Browser storage is full — the last state could not be saved.');
  });
}
document.getElementById('presetSave').addEventListener('click',function(){
  var nm=(presetName.value||'').trim() || ('state '+(PRESETS.length+1));
  var ex=-1;
  PRESETS.forEach(function(p,i){ if(p.name===nm && !p.items) ex=i; });
  var rec={name:nm, state:scopedSnapshot(selected()), ar:(geo.bb ? geo.bb.w/geo.bb.h : 4), boxes:layerBoxes()};
  if(ex>=0) PRESETS[ex]=rec; else PRESETS.push(rec);
  CURRENT_PRESET = rec;
  presetName.value='';
  persistPresets(); renderPresets();
});
document.getElementById('presetMirror').addEventListener('click',function(){
  var typed=(presetName.value||'').trim();
  /* поле имени важнее; иначе берём имя состояния, из которого делаем набор */
  var inherited = (CURRENT_PRESET && PRESETS.indexOf(CURRENT_PRESET)>=0)
                    ? CURRENT_PRESET.name+' set' : '';
  var base = typed || inherited || 'variant';
  var items=mirrorItems();
  PRESETS.push({name:uniqueName(base), items:items});
  presetName.value='';
  persistPresets(); renderPresets();
});
presetName.addEventListener('keydown',function(ev){
  if(ev.key==='Enter'){ ev.preventDefault(); document.getElementById('presetSave').click(); }
});
function soundState(st){
  return !!st && typeof st === 'object' &&
         (!st.layers || (Array.isArray(st.layers) && st.layers.length > 0 && st.layers.every(soundLayer)));
}
function migratePreset(pr){
  (pr.items ? pr.items.map(function(it){ return it.state; }) : [pr.state]).forEach(function(st){
    migrateStateShape(st);
    if(!soundState(st)) throw new Error('bad state');
  });
}
/* по одной: нечитаемая запись не уносит с собой остальные */
function migratePresets(list){
  KEPT_PRESETS = [];
  return list.filter(function(pr){
    var asWas = JSON.stringify(pr);
    try{ migratePreset(pr); return true; }
    catch(e){ KEPT_PRESETS.push(JSON.parse(asWas)); return false; }
  });
}
function loadPresets(){
  if(!STORE){ renderPresets(); return Promise.resolve(false); }
  var raw = null;
  PRESETS_LOCKED = false;
  return readSaved(K_PRESETS, K_OLD_PRESETS).then(function(r){
    if(r && r.value){
      raw = r.value;
      var a=JSON.parse(raw), before=STRAIGHTENED;
      if(!Array.isArray(a)) throw new Error('bad states');
      PRESETS=migratePresets(a);
      if(KEPT_PRESETS.length) LOAD_TROUBLE.push('Some saved states could not be opened. They are kept as they were.');
      if(STRAIGHTENED > before) persistPresets();   /* записать сразу: сообщение разовое */
    }
    return true;
  }).catch(function(){
    if(raw === null){
      PRESETS_LOCKED = true;
      LOAD_TROUBLE.push('The saved states could not be read.');
      return false;
    }
    return keepAside(K_PRESETS, raw).then(function(kept){
      PRESETS_LOCKED = !kept;
      LOAD_TROUBLE.push('The saved states could not be opened.' + (kept ? ' A copy was set aside in browser storage.' : ''));
      return false;
    });
  }).then(function(ok){ renderPresets(); sayLoadTrouble(); return ok; });
}
