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
/* the outermost block of a saved state around blk (a block id); '' — none */
function stateTop(blocks, blk){
  var parents = parentMap(blocks);
  var chain = chainUp(blk || '', parents).filter(function(id){ return id in parents; });
  return chain.length ? chain[chain.length-1] : '';
}
function mirrorLayers(layers, rects, flipX, flipY, blocks){
  var all = unionRect(layers.map(function(r){ return rects[r.uid]; }));
  var shift = {}, parents = parentMap(blocks);
  /* a block inside another moves with the outermost one, keeping its place in it */
  (blocks || []).forEach(function(b){
    if(stateTop(blocks, b.id) !== b.id) return;
    var own = unionRect(layers.filter(function(r){ return insideOf(r.blk || '', b.id, parents) && r.visible !== false; })
                              .map(function(r){ return rects[r.uid]; }));
    shift[b.id] = {x: own && flipX ? 2*(all.x+all.w/2 - (own.x+own.w/2)) : 0,
                   y: own && flipY ? 2*(all.y+all.h/2 - (own.y+own.h/2)) : 0};
  });
  (blocks || []).forEach(function(b){
    var d = shift[stateTop(blocks, b.id)] || {x:0, y:0};
    b.x += d.x; b.top += d.y;
    if(b.h){
      if(flipX) b.h = mirrorX(b.h);
      if(flipY) b.h = mirrorY(b.h);
      b.skew = mirrorSkew(b.skew, flipX, flipY);
    }
  });
  return layers.map(function(r){
    var o = JSON.parse(JSON.stringify(r)), b = rects[r.uid];
    if(o.blk){ var d = shift[stateTop(blocks, o.blk)]; if(d){ o.x += d.x; o.y += d.y; } return o; }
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
/* the block of a saved state whose shape a layer in blk shows: the outermost bent one around it,
   else the outermost one; null — a free layer */
function stateOwner(st, blk){
  var blocks = st.blocks || [], parents = parentMap(blocks);
  var chain = chainUp(blk || '', parents).filter(function(id){ return id in parents; }).reverse();
  var recs = chain.map(function(id){ return blocks.filter(function(x){ return x.id === id; })[0]; });
  return recs.filter(function(b){ return b.h && !isUnbent(b); })[0] || recs[0] || null;
}
/* свободный слой — своим силуэтом, блок — одним, по своему изгибу на общей рамке участников */
function stateSilhouettes(st, boxes){
  var shapes = [], seen = {}, parents = parentMap(st.blocks);
  st.layers.forEach(function(r){
    if(r.visible === false || !boxes[r.uid]) return;
    var b = r.blk ? stateOwner(st, r.blk) : null;
    if(!b){ shapes.push(silhouette(r.h, r.skew, boxes[r.uid])); return; }
    if(seen[b.id]) return;
    seen[b.id] = true;
    var rect = unionRect(st.layers.filter(function(m){ return insideOf(m.blk || '', b.id, parents) && m.visible !== false; })
                                  .map(function(m){ return boxes[m.uid]; }));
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
    var b = one.blk && stateOwner(st, one.blk);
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

/* ---------- состояние в стороне от холста ---------- */
/* fn runs with the saved state st checked out as the whole document: its own layers, blocks and
   bends, with caches of its own. Everything of the canvas (S, the working layer, PREV, geo, caches,
   bends) is put back afterwards, whatever happens; selection and undo are never touched */
function withStateAside(st, fn){
  if(!st || !Array.isArray(st.layers) || !st.layers.length) return null;
  ensureLayers(); stowLayer();
  var keep = {S:S, prev:PREV, geo:geo, hit:GLYPH_HIT, xs:LAYOUT_X, away:AWAY,
              layers:LAYER_CACHE, blocks:BLOCK_CACHE, flat:FLAT_CACHE, bend:BEND_CACHE, box:BEND_BOX};
  var T = {}, copy = JSON.parse(JSON.stringify(st));
  Object.keys(S).forEach(function(k){ T[k] = S[k]; });
  Object.keys(copy).forEach(function(k){ if(k !== 'editor' && k !== 'part') T[k] = copy[k]; });
  if(!copy.blocks) T.blocks = [];
  S = T; PREV = null; AWAY = 0;
  LAYER_CACHE = {}; BLOCK_CACHE = {}; FLAT_CACHE = {}; BEND_CACHE = {}; BEND_BOX = {};
  try{
    adoptLayers();
    return fn();
  } finally {
    S = keep.S; PREV = keep.prev; geo = keep.geo; GLYPH_HIT = keep.hit; LAYOUT_X = keep.xs; AWAY = keep.away;
    LAYER_CACHE = keep.layers; BLOCK_CACHE = keep.blocks; FLAT_CACHE = keep.flat; BEND_CACHE = keep.bend; BEND_BOX = keep.box;
    updateMatrix();
  }
}
/* what a saved state looks like: each visible layer's warped outline (members through the bend
   of their block) with its ink, in canvas coordinates. null — nothing to draw */
function stateShapes(st){
  if(!font) return null;
  return withStateAside(st, function(){
    recompute();
    var flat = visibleShapes();
    settleBends(flat);
    var out = flat.map(function(s){
      var over = bendOver(s.uid);
      var w = over ? bendShape(s, over.block, over.box, true) : s;
      return {uid:s.uid, ink:s.ink, warped:w.warped, frame:w.frame};
    }).filter(function(s){ return s.warped.length; });
    return out.length ? out : null;
  });
}
/* fonts a state's fields name that are not parsed yet */
function stateFontsMissing(st){
  var need = [];
  ((st && st.layers) || []).forEach(function(r){
    (r.lines || []).forEach(function(L){
      if(L && L.font && !FONTS[L.font] && need.indexOf(L.font) < 0) need.push(L.font);
    });
  });
  return need;
}

/* ---------- миниатюры ---------- */
/* the outlines fitted into a W x H picture on the state's own background, one path per layer.
   Points are rounded to a tenth of a pixel and repeats dropped: a few hundred bytes a letter */
function thumbSvg(shapes, bg, W, H){
  var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  shapes.forEach(function(s){ s.warped.forEach(function(sp){ sp.forEach(function(p){
    if(!isFinite(p[0]) || !isFinite(p[1])) return;
    if(p[0] < x0) x0 = p[0]; if(p[0] > x1) x1 = p[0];
    if(p[1] < y0) y0 = p[1]; if(p[1] > y1) y1 = p[1];
  }); }); });
  if(!(x1 >= x0 && y1 >= y0)) return '';
  var pad = 3, w = Math.max(x1-x0, 1e-6), h = Math.max(y1-y0, 1e-6);
  var k = Math.min((W-pad*2)/w, (H-pad*2)/h);
  var ox = (W - w*k)/2 - x0*k, oy = (H - h*k)/2 - y0*k;
  var paths = shapes.map(function(s){
    var d = s.warped.map(function(sp){
      var out = [], last = '';
      sp.forEach(function(p){
        if(!isFinite(p[0]) || !isFinite(p[1])) return;
        var q = (Math.round((p[0]*k+ox)*10)/10) + ' ' + (Math.round((p[1]*k+oy)*10)/10);
        if(q !== last) out.push(q);
        last = q;
      });
      return out.length > 2 ? 'M' + out.join('L') + 'Z' : '';
    }).join('');
    return d ? '<path d="'+d+'" fill="'+escHtml(s.ink || '#000')+'"/>' : '';
  }).join('');
  if(!paths) return '';
  return '<svg class="pthumb" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+
         '<rect width="'+W+'" height="'+H+'" fill="'+escHtml(bg || '#fff')+'"/>'+paths+'</svg>';
}
/* built pictures are kept beside each state object, for as long as the fonts stay the same */
var THUMBS = typeof WeakMap === 'function' ? new WeakMap() : null;
var FONT_WAIT = {};
function thumbSig(W, H){
  return JSON.stringify([W, H, Object.keys(FONTS), DEFAULT_FONT_ID, DEFAULT_AXES]);
}
/* a miniature of the real letters; while a font is being read, and when it is gone, the silhouette */
function stateThumb(st, ar, boxes, W, H){
  var fallback = function(){ return presetIcon(st, ar, boxes); };
  if(!st || !font) return fallback();
  var missing = stateFontsMissing(st);
  if(missing.length){
    var known = missing.filter(function(id){ return LIB.some(function(m){ return m.id === id; }); });
    if(known.length === missing.length) waitForFonts(known);
    return fallback();
  }
  var sig = thumbSig(W, H), hit = THUMBS && THUMBS.get(st);
  if(hit && hit.sig === sig) return hit.html;
  var html = '';
  try{
    var shapes = stateShapes(st);
    html = shapes ? thumbSvg(shapes, st.bg || S.bg, W, H) : '';
  }catch(e){ html = ''; }
  if(THUMBS) THUMBS.set(st, {sig:sig, html:html});
  return html || fallback();
}
/* fonts of saved states are read from the library on demand; the list is drawn again once they are in */
function waitForFonts(ids){
  var fresh = ids.filter(function(id){ return !FONT_WAIT[id]; });
  if(!fresh.length || typeof ensureFont !== 'function') return;
  fresh.forEach(function(id){ FONT_WAIT[id] = true; });
  Promise.all(fresh.map(function(id){ return ensureFont(id).catch(function(){ return null; }); })).then(function(){
    renderPresets();
  });
}
/* miniatures are drawn only while the States tab is open: it is built again when the tab opens */
function presetThumb(st, ar, boxes, W, H){
  if(typeof currentTab === 'function' && currentTab() !== 'states') return presetIcon(st, ar, boxes);
  return stateThumb(st, ar, boxes, W, H);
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
  r.innerHTML='<button class="papply" title="Apply state">'+presetThumb(pr.state, pr.ar, pr.boxes, 48, 28)+'</button>'+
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
    '<button class="linkbtn pplace" title="Put all four variations on the canvas as new objects">Place all</button>'+
    '<button class="pdel" title="Delete set" aria-label="Delete set">'+icon('trash')+'</button>';
  wireRename(head.querySelector('.psetname'), pr);
  head.querySelector('.pplace').addEventListener('click',function(){ placeSet(i); });
  head.querySelector('.pdel').addEventListener('click',function(){ removePreset(i); });
  box.appendChild(head);
  var grid=document.createElement('div');
  grid.className='psetgrid';
  pr.items.forEach(function(it,j){
    var b=document.createElement('button');
    b.className='pvar';
    b.title=it.label || pr.name;
    b.innerHTML=presetThumb(it.state, it.ar, it.boxes, 56, 32);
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

/* ---------- набор на холст ---------- */
/* where the four variations go: 2x2 (Original, Mirrored / Flipped, Flipped mirrored) in equal
   cells with a gap, to the right of what is already there, tops level with it. rects — bounds of
   each variation where it was saved; around — bounds of the canvas content, null when empty.
   Gives a shift {dx, dy} per variation. Pure */
function setGrid(rects, around){
  var W = 0, H = 0;
  rects.forEach(function(r){ if(r){ W = Math.max(W, r.w); H = Math.max(H, r.h); } });
  var gap = Math.round(Math.max(20, 0.1*Math.max(W, H)));
  var first = rects.filter(Boolean)[0] || {x:0, y:0, w:0, h:0};
  var x0 = around ? around.x + around.w + gap : first.x, y0 = around ? around.y : first.y;
  return rects.map(function(r, i){
    if(!r) return {dx:0, dy:0};
    var col = i % 2, row = Math.floor(i / 2);
    return {dx:x0 + col*(W+gap) + (W-r.w)/2 - r.x, dy:y0 + row*(H+gap) + (H-r.h)/2 - r.y};
  });
}
/* the state's layers and blocks added on top as new objects, shifted by d: new uids and block ids.
   A block moves as one (its line and top as well as its members), so auto layout keeps it in
   place. Gives the new layer uids and the items to select */
function addStateCopy(st, d){
  ensureLayers(); stowLayer();
  var copy = JSON.parse(JSON.stringify(st)), ids = {}, uids = [], items = [];
  S.blocks = S.blocks || [];
  var tops = {};
  copy.layers.forEach(function(r){ tops[r.uid] = stateTop(copy.blocks, r.blk); });
  (copy.blocks || []).forEach(function(b){ ids[b.id] = newBlock().id; });
  (copy.blocks || []).forEach(function(b){
    b.id = ids[b.id]; b.parent = ids[b.parent] || '';
    b.x = (b.x || 0) + d.dx; b.top = (b.top || 0) + d.dy;
    S.blocks.push(blockFields(b));
  });
  copy.layers.forEach(function(r){
    var top = ids[tops[r.uid]] || '';
    r.uid = newUid(); r.blk = ids[r.blk] || '';
    r.x += d.dx; r.y += d.dy;
    r.visible = r.visible !== false;
    r.frame = null;
    (r.lines || []).forEach(function(L){ delete L.uid; });   /* метка поля должна оставаться одной на всех */
    S.layers.push(r);
    uids.push(r.uid);
    var item = top || r.uid;
    if(r.visible && items.indexOf(item) < 0) items.push(item);
  });
  return {uids:uids, items:items};
}
/* bounds of what the canvas shows now, bends included; null — nothing */
function contentBounds(){
  var flat = visibleShapes();
  settleBends(flat);
  return unionRect(flat.map(function(s){
    var over = bendOver(s.uid);
    return over ? bendShape(s, over.block, over.box, true).frame : s.frame;
  }));
}
/* a variation's bounds where it was saved: its outlines, or the saved layer boxes without a font */
function stateBounds(it){
  var shapes = null;
  try{ shapes = stateShapes(it.state); }catch(e){ shapes = null; }
  if(shapes) return unionRect(shapes.map(function(s){ return s.frame; }));
  var boxes = it.boxes || {};
  return unionRect((it.state.layers || []).filter(function(r){ return r.visible !== false; })
                                          .map(function(r){ return boxes[r.uid]; }));
}
/* all four variations of set i on the canvas at once, beside what is there: one undo step,
   the new objects selected and in view. Nothing that is there is replaced */
function placeSet(i){
  var pr = PRESETS[i]; if(!pr || !pr.items || !pr.items.length) return null;
  finishTyping();
  ensureLayers(); settleLayers(); stowLayer();
  var rects = pr.items.map(stateBounds);
  var plan = setGrid(rects, contentBounds());
  var step = selectionStep({op:'added'}), made = [], items = [];
  pr.items.forEach(function(it, v){
    var add = addStateCopy(it.state, plan[v]);
    made = made.concat(add.uids); items = items.concat(add.items);
  });
  if(!made.length) return null;
  step.uids = made;
  pushUndo(JSON.stringify(step));
  setSelection(items, '');
  var placed = unionRect(rects.map(function(r, v){
    return r && {x:r.x + plan[v].dx, y:r.y + plan[v].dy, w:r.w, h:r.h};
  }));
  if(placed) showRect(placed);
  render();
  return made;
}
/* the main canvas shows rect: if it is not wholly in view, the view is fitted to it */
function showRect(r){
  withPane('main', function(){
    var inside = r.x >= view.x && r.y >= view.y && r.x + r.w <= view.x + view.w && r.y + r.h <= view.y + view.h;
    if(inside) return;
    view = fitViewBox({minX:r.x, minY:r.y, maxX:r.x+r.w, maxY:r.y+r.h},
                      svg.clientWidth || 1000, svg.clientHeight || 600, rulerInset());
    FITTED = true;
  });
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
