/* Block arithmetic: where members of a block stand. Pure. */
"use strict";

/* ---------- арифметика блока ---------- */
/* рамка — {x0,x1,top,bottom}; рамки участников записаны относительно их x и y */

/* общая рамка; null — складывать нечего */
function boxesUnion(boxes){
  if(!boxes.length) return null;
  function of(pick, key){ return pick.apply(null, boxes.map(function(b){ return b[key]; })); }
  return {x0:of(Math.min,'x0'), x1:of(Math.max,'x1'), top:of(Math.min,'top'), bottom:of(Math.max,'bottom')};
}
/* край рамки, по которому выравнивают */
function alignEdge(box, align){
  return align==='left' ? box.x0 : (align==='right' ? box.x1 : (box.x0+box.x1)/2);
}
/* items сверху вниз: {uid, box, empty}. Пустой встаёт на своё место, но не занимает его */
function arrangeBlock(items, block){
  var out = {}, bottom = null;
  items.forEach(function(it){
    var top = bottom === null ? block.top : bottom + block.gap;
    out[it.uid] = {x:block.x - alignEdge(it.box, block.align), y:top - it.box.top};
    if(!it.empty) bottom = top + (it.box.bottom - it.box.top);
  });
  return out;
}
/* под сколько участников (верхи сверху вниз) встаёт новый с верхом top */
function joinPlace(memberTops, top){
  var n = 0;
  while(n < memberTops.length && memberTops[n] <= top) n++;
  return n;
}
