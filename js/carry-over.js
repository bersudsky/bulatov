/* Saves of the published version: its single block becomes block records. Pure. */
"use strict";

/* ---------- перенос прежних сохранений ---------- */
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
