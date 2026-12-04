/* Saves of the published version: its Plane and its single block become block records. Pure. */
"use strict";

/* ---------- перенос прежних сохранений ---------- */
/* раньше изгиб на всех был один — плоскость. Включённая становится изгибом блока из всех слоёв;
   раскладка в нём включена, только если в прежнем блоке стояли все. Точки снятой плоскости не
   переносятся. Идём до carryBlock: смотрим на прежние флажки. Идемпотентна */
function carryPlane(st){
  if(!st || !st.plane) return st;
  var p = st.plane;
  delete st.plane;
  if(!st.editor) st.editor = {split:p.split === undefined ? 0.5 : p.split, guides:p.guides || []};
  if(!p.on || !st.layers || !st.layers.length) return st;
  var was = st.block || {};
  var b = {id:'b1', auto:st.layers.every(function(r){ return r.stack; }),
           gap:was.gap === undefined ? 20 : was.gap, align:was.align || 'center', x:was.x || 0, top:was.top || 0,
           h:p.h, skew:p.skew, mode:p.mode, frame:p.frame || null};
  if(p.curved) b.curved = p.curved;
  st.blocks = (st.blocks || []).concat(b);
  st.layers.forEach(function(r){ r.blk = b.id; delete r.stack; });
  delete st.block;
  return st;
}
/* раньше блок был один: участие — флажок stack слоя, настройки — block. Идемпотентна:
   смотрит на наличие этих полей */
function carryBlock(st){
  if(!st || !st.layers) return st;
  st.blocks = st.blocks || [];
  var members = st.layers.filter(function(r){ return r.stack; });
  if(members.length){
    var was = st.block || {};
    st.blocks.push({id:'b1', auto:true, gap:was.gap === undefined ? 20 : was.gap,
                    align:was.align || 'center', x:was.x || 0, top:was.top || 0});
  }
  st.layers.forEach(function(r){
    r.blk = r.stack ? 'b1' : (r.blk || '');
    delete r.stack;
  });
  delete st.block;
  if(members.length){
    var by = {};
    st.layers.forEach(function(r){ by[r.uid] = r; });
    st.layers = gathered(st.layers.map(function(r){ return {uid:r.uid, blk:r.blk}; }), 'b1')
                  .map(function(it){ return by[it.uid]; });
  }
  return st;
}
