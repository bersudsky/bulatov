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
/* how far to move a layer whose letters went from box was to box now (both relative to its x) so the
   edge its alignment holds stays put. Centred text keeps the middle of its column, which is x itself */
function edgeShift(was, now, align){
  if(align === 'left') return was.x0 - now.x0;
  if(align === 'right') return was.x1 - now.x1;
  return 0;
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

/* ---------- порядок списка ---------- */
/* list — [{uid, blk}] от заднего к переднему */
/* участники блока собираются под самого переднего из них, порядок между собой тот же */
function gathered(list, id){
  var own = list.filter(function(it){ return it.blk === id; });
  if(!own.length) return list;
  var front = list.lastIndexOf(own[own.length-1]);
  var below = list.slice(0, front).filter(function(it){ return it.blk !== id; });
  return below.concat(own, list.slice(front+1));
}
/* перетаскивание строки списка. from и to — {uid} слоя или {blk} заголовка блока. Слой входит
   в блок той строки, на которую брошен, или выходит из своего; блок переезжает целиком */
function dragPlan(list, from, to){
  function matches(ref){
    return list.filter(function(it){ return ref.blk ? it.blk === ref.blk : it.uid === ref.uid; });
  }
  var moving = matches(from), hit = matches(to);
  if(!moving.length || !hit.length || hit.every(function(it){ return moving.indexOf(it) >= 0; })) return list;
  /* вверх по списку (к переднему) — встаёт над целью, вниз — под ней */
  var up = list.indexOf(moving[0]) < list.indexOf(hit[0]);
  var target = hit[0].blk;
  if(from.blk && target) hit = list.filter(function(it){ return it.blk === target; });
  if(!from.blk && to.blk) up = false;
  var rest = list.filter(function(it){ return moving.indexOf(it) < 0; });
  var span = hit.filter(function(it){ return moving.indexOf(it) < 0; });
  var at = up || (!from.blk && to.blk) ? rest.indexOf(span[span.length-1]) + 1 : rest.indexOf(span[0]);
  var put = from.blk ? moving : [{uid:moving[0].uid, blk:target}];
  return rest.slice(0, at).concat(put, rest.slice(at));
}

/* ---------- масштаб блока целиком ---------- */
/* точка v после увеличения в f раз вокруг точки c */
function scaleAbout(c, v, f){ return c + (v - c) * f; }
/* размер поля после увеличения блока в f раз; не меньше 1 процента, как при ручном размере */
function scaledSize(scale, f){ return Math.max(1, scale * f); }
