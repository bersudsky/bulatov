/* Undo: the stack, snapshots of every kind of step, and putting a step back. */
"use strict";

/* ---------- отмена ---------- */
var UNDO=[];
/* в снимке — огибающая вместе с рамкой, в долях которой она записана, и кернинг.
   Направляющие отменяются своими шагами. spaced = {li, prop} добавляет один интервал — только для шага,
   который его менял: слайдер и чипы шагов отмены не пишут, и чужой шаг не должен
   откатывать сделанное ими */
function undoSnapshot(spaced){
  ensureLayers();
  return JSON.stringify({layer:S.layer, h:S.h, prev:PREV,
    kern:S.lines.map(function(L){ return L.kern || {}; }),
    spacing: spaced ? {uid:fieldUid(S.lines[spaced.li]), prop:spaced.prop,
                       value:S.lines[spaced.li][spaced.prop]} : null});
}
/* направляющие принадлежат холсту: их отмена не трогает ни слой, ни выделение */
function guideSnapshot(){ return JSON.stringify({op:'guides', role:paneRole(), guides:paneGuides()}); }
/* список возвращается туда, откуда снят */
function restoreGuides(u){
  setGuideList(u.role, u.guides);
  render();
}
/* метка поля: номер после перестановки указывал бы уже на другое */
function fieldUid(L){
  if(!L.uid) L.uid = Math.random().toString(36).slice(2,10);
  return L.uid;
}
/* Redo: steps undone since the last new step. Any new step clears it: what it would bring back
   was made over a state that no longer exists */
var REDO=[];
function pushUndo(snap){
  UNDO.push(snap || undoSnapshot());
  if(UNDO.length>60) UNDO.shift();
  REDO.length = 0;
}
function restoreSnapshot(snap){
  var u = JSON.parse(snap), respaced = false;
  /* окно угла относится к тому, что сейчас заменят */
  closeGuidePopup(false);
  if(u.op === 'bend'){ restoreBend(u); return; }
  if(u.op === 'guides'){ restoreGuides(u); return; }
  if(u.op === 'skew'){ restoreSkew(u); return; }
  if(u.op === 'deffont'){ restoreDefaultFont(u); return; }
  if(u.op){                                  /* шаг над слоями: состав, место или всё состояние */
    undoLayerStep(u);
    /* после любого такого шага выделение и рабочий слой должны снова сойтись */
    pruneSelection(); checkOutSelection(); resetSelection(); syncUI();
    render();
    return;
  }
  /* точки и кернинг принадлежат слою, в котором сделаны: он снова выбирается */
  if(u.layer && u.layer !== S.layer){
    if(layerRecord(u.layer)) selectLayer(u.layer);
    else { render(); return; }
  }
  S.h = u.h;
  /* без этого recompute() пересчитал бы уже возвращённые точки с рамки «после» на рамку «до» */
  PREV = u.prev;
  if(u.kern.length === S.lines.length) S.lines.forEach(function(L,i){ L.kern = u.kern[i]; });
  var sp = u.spacing;
  var target = sp && S.lines.filter(function(L){ return L.uid === sp.uid; })[0];
  if(target && sp.value !== undefined){
    respaced = target[sp.prop] !== sp.value;
    target[sp.prop] = sp.value;
  }
  render();
}
/* шаг наклона возвращает только наклон: точки, сдвинутые после, остаются */
function skewSnapshot(){
  ensureLayers();
  var o = bendOwner(), b = o && o.block;
  return JSON.stringify(b ? {op:'skew', blk:b.id, skew:b.skew} : {op:'skew', layer:S.layer, skew:S.skew});
}
function restoreSkew(u){
  if(u.blk){
    var b = blockById(u.blk); if(!b) return;
    b.skew = u.skew;
    showBend(u.blk);
  } else {
    if(u.layer !== S.layer){
      if(!layerRecord(u.layer)) return;
      selectLayer(u.layer);
    }
    S.skew = u.skew;
  }
  syncSkewUI(); settle();
}
/* undo and redo move one step between the stacks: before a step is restored, the same kind of
   snapshot is taken of what it is about to change, and that goes to the other stack */
function undo(){
  closeValueStep();
  if(!UNDO.length || isInteracting()) return;
  var snap = UNDO.pop();
  REDO.push(counterSnapshot(snap));
  restoreSnapshot(snap);
}
function redo(){
  closeValueStep();
  if(!REDO.length || isInteracting()) return;
  var snap = REDO.pop();
  UNDO.push(counterSnapshot(snap));
  if(UNDO.length>60) UNDO.shift();
  restoreSnapshot(snap);
}
/* Cmd or Ctrl with Z undoes, with Shift redoes; Cmd or Ctrl with Y redoes. code, not key: any layout */
function undoKey(ev){
  if(!(ev.metaKey || ev.ctrlKey)) return null;
  var k = ev.key || '';
  if(ev.code === 'KeyZ' || /^[zZяЯ]$/.test(k)) return ev.shiftKey ? 'redo' : 'undo';
  if(!ev.shiftKey && (ev.code === 'KeyY' || k === 'y' || k === 'Y')) return 'redo';
  return null;
}
/* ---------- value steps ---------- */
/* a target is one value: of a layer {uid, prop} (read inside it, see fieldRead in multi-edit.js),
   of a block {blk, prop} or of the document {doc:true, prop} */
function targetExists(t){ return !!(t.doc || (t.blk ? blockById(t.blk) : layerRecord(t.uid))); }
function readTarget(t){
  if(t.doc) return stepValue(S[t.prop]);
  if(t.blk){ var b = blockById(t.blk); return b ? stepValue(b[t.prop]) : undefined; }
  if(!layerRecord(t.uid)) return undefined;
  if(t.uid === S.layer) return stepValue(fieldRead(t.prop));
  return withLayer(t.uid, function(){ return stepValue(fieldRead(t.prop)); });
}
function writeTarget(t, v){
  v = stepValue(v);
  if(t.doc){ S[t.prop] = v; return; }
  if(t.blk){ var b = blockById(t.blk); if(b) b[t.prop] = v; return; }
  if(!layerRecord(t.uid)) return;
  if(t.uid === S.layer) fieldWrite(t.prop, v);
  else withLayer(t.uid, function(){ fieldWrite(t.prop, v); });
}
/* One undo step per gesture. The first call of a gesture (key) records what every target was, then
   mutate() changes them; live calls go on, the call without live ends the gesture and pushes one
   fields step with only what really changed. A gesture left open is closed by the next one */
var LIVE_STEP = null;
function valueEdit(key, targets, mutate, live){
  if(LIVE_STEP && LIVE_STEP.key !== key) closeValueStep();
  var entries = LIVE_STEP ? LIVE_STEP.entries : targets.map(function(t){
    var e = stepValue(t); e.was = readTarget(t); return e;
  });
  if(mutate) mutate();
  if(live){ LIVE_STEP = {key:key, entries:entries}; return false; }
  LIVE_STEP = {key:key, entries:entries};
  return closeValueStep();
}
function closeValueStep(){
  var open = LIVE_STEP; LIVE_STEP = null;
  if(!open) return false;
  var changed = open.entries.filter(function(e){
    return targetExists(e) && JSON.stringify(readTarget(e)) !== JSON.stringify(e.was);
  });
  if(!changed.length) return false;
  pushUndo(JSON.stringify({op:'fields', entries:changed}));
  return true;
}
function stepValue(x){ return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
/* the same kind of step over the same things, taken now: restoring it undoes restoring snap */
function counterSnapshot(snap){
  var u = JSON.parse(snap);
  ensureLayers(); stowLayer();
  var made = counterOf(u);
  return made === null ? snap : (typeof made === 'string' ? made : JSON.stringify(made));
}
function counterOf(u){
  if(!u.op){
    var home = u.layer && layerRecord(u.layer) ? u.layer : S.layer;
    var take = function(){
      var sp = u.spacing, li = -1;
      if(sp) S.lines.forEach(function(L, i){ if(L.uid === sp.uid) li = i; });
      return undoSnapshot(li >= 0 ? {li:li, prop:sp.prop} : null);
    };
    var out = home === S.layer ? take() : withLayer(home, take);
    return out === undefined ? null : out;
  }
  if(u.op === 'guides') return {op:'guides', role:u.role, guides:stepValue(guideList(u.role))};
  if(u.op === 'skew'){
    if(u.blk){ var sb = blockById(u.blk); return sb ? {op:'skew', blk:u.blk, skew:stepValue(sb.skew)} : null; }
    if(!layerRecord(u.layer)) return null;
    return {op:'skew', layer:u.layer, skew:stepValue(withLayer(u.layer, function(){ return S.skew; }))};
  }
  if(u.op === 'bend'){
    var bb = blockById(u.blk);
    return bb ? {op:'bend', blk:u.blk, h:stepValue(bb.h), frame:stepValue(bb.frame)} : null;
  }
  if(u.op === 'add'){
    var i = layerIndex(u.uid); if(i < 0) return null;
    return {op:'delete', record:stepValue(S.layers[i]), index:i, prev:u.uid, blocks:stepValue(S.blocks)};
  }
  if(u.op === 'delete') return {op:'add', uid:u.record.uid, prev:S.layer};
  if(u.op === 'added'){
    var entries = [];
    S.layers.forEach(function(r, j){ if(u.uids.indexOf(r.uid) >= 0) entries.push({record:stepValue(r), index:j}); });
    return withSwap(selectionStep({op:'removed', blocks:stepValue(S.blocks), entries:entries}), u.swap);
  }
  if(u.op === 'removed') return withSwap(selectionStep({op:'added', uids:u.entries.map(function(e){ return e.record.uid; })}), u.swap);
  if(u.op === 'name'){
    var nr = u.uid ? layerRecord(u.uid) : blockById(u.blk);
    return {op:'name', uid:u.uid, blk:u.blk, name:(nr && nr.name) || ''};
  }
  if(u.op === 'blocks') return blocksStep(!!u.shapes);
  if(u.op === 'itemscale'){
    var ids = u.state.blocks.map(function(w){ return w.id; })
               .concat(u.state.layers.map(function(w){ return w.uid; }));
    return scaleStep(scaleState(ids));
  }
  if(u.op === 'move'){
    return {op:'move',
      places:(u.places || []).map(function(w){ var p = placeOf(w.uid); return p ? {uid:w.uid, x:p.x, y:p.y} : w; }),
      blocks:(u.blocks || []).filter(function(w){ return blockById(w.id); }).map(function(w){ return blockAt(w.id); })};
  }
  if(u.op === 'fields'){
    return {op:'fields', entries:u.entries.map(function(e){
      var c = stepValue(e); c.was = stepValue(readTarget(e)); return c;
    })};
  }
  if(u.op === 'state') return {op:'state', state:presetSnapshot()};
  if(u.op === 'deffont') return defaultFontStep();
  return null;
}

/* ---------- шаги над слоями ---------- */
/* каждый шаг возвращает только то, что менял: набранное после в других слоях остаётся */
function undoLayerStep(u){
  ensureLayers();
  if(u.op === 'add'){
    if(layerRecord(u.uid)){ deleteLayer(u.uid); pruneBlocks(); }
    if(layerRecord(u.prev)) openLayer(u.prev);
  } else if(u.op === 'delete'){
    stowLayer(); putBlocks(u.blocks);
    if(!layerRecord(u.record.uid)) S.layers.splice(Math.min(u.index, S.layers.length), 0, u.record);
    if(layerRecord(u.prev)) openLayer(u.prev);
  } else if(u.op === 'name'){
    var tr = u.uid ? layerRecord(u.uid) : blockById(u.blk);
    if(tr){ if(u.name) tr.name = u.name; else delete tr.name; }
    layerHTML = null;
  } else if(u.op === 'blocks'){
    restoreBlocks(u);
  } else if(u.op === 'itemscale'){
    restoreItemScale(u);
  } else if(u.op === 'move'){
    (u.places||[]).forEach(function(w){
      var r = w.uid === S.layer ? S : layerRecord(w.uid);
      if(r){ r.x = w.x; r.y = w.y; }
    });
    (u.blocks||[]).forEach(restoreAnchor);
  } else if(u.op === 'added'){
    takeLayers(u.uids); writeSwap(u.swap);
    SEL = u.sel; INSIDE = u.inside;
  } else if(u.op === 'removed'){
    putBlocks(u.blocks); putLayers(u.entries); writeSwap(u.swap);
    SEL = u.sel; INSIDE = u.inside;
  } else if(u.op === 'fields'){
    u.entries.forEach(function(e){ writeTarget(e, e.was); });
  } else if(u.op === 'state'){
    Object.keys(u.state).forEach(function(k){ if(k in S && k !== 'editor') S[k] = u.state[k]; });
    adoptLayers();
    PREV = null;
  }
}
