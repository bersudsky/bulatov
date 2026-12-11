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

/* ---------- nesting ---------- */
/* A block names the block it stands in by parent ('' at the top); a layer names its own block in blk.
   parents: {block id: parent id}. Every walk up stops at a loop, so a broken save cannot hang it */
function parentMap(blocks){
  var m = {};
  (blocks || []).forEach(function(b){ m[b.id] = (b && b.parent) || ''; });
  return m;
}
/* the block id and every block around it, from the inside out */
function chainUp(id, parents){
  var out = [];
  while(id && out.indexOf(id) < 0){ out.push(id); id = parents[id] || ''; }
  return out;
}
/* is something whose own block is blk inside block id (at any depth)? */
function insideOf(blk, id, parents){ return !!id && chainUp(blk, parents).indexOf(id) >= 0; }
/* chain: an item followed by the blocks around it, inside out. The item that stands right in block
   level and holds the first of the chain; when level is not around it, the outermost one */
function levelItem(chain, level){
  var k = level ? chain.indexOf(level) : -1;
  return k > 0 ? chain[k-1] : chain[chain.length-1];
}
/* parents that name no block, the block itself, or close a loop become ''. Changes blocks in place;
   running it twice changes nothing more */
function fixParents(blocks){
  var ids = {};
  (blocks || []).forEach(function(b){ ids[b.id] = true; });
  (blocks || []).forEach(function(b){ if(!b.parent || !ids[b.parent] || b.parent === b.id) b.parent = ''; });
  var parents = parentMap(blocks);
  (blocks || []).forEach(function(b){
    var seen = {}, id = b.parent;
    while(id && !seen[id]){
      if(id === b.id){ b.parent = ''; parents[b.id] = ''; break; }
      seen[id] = true; id = parents[id];
    }
  });
  return blocks;
}
/* deepest blocks first, otherwise in their own order: inner layouts are settled before outer ones */
function deepestFirst(blocks){
  var parents = parentMap(blocks);
  return (blocks || []).map(function(b, i){ return {b:b, i:i, d:chainUp(b.id, parents).length}; })
    .sort(function(a, z){ return z.d - a.d || a.i - z.i; }).map(function(w){ return w.b; });
}

/* ---------- порядок списка ---------- */
/* list — [{uid, blk}] от заднего к переднему; parents — вложенность блоков (без неё блоки плоские) */
/* участники блока (на любой глубине) собираются под самого переднего из них, порядок между собой тот же */
function gathered(list, id, parents){
  parents = parents || {};
  var own = list.filter(function(it){ return insideOf(it.blk, id, parents); });
  if(!own.length) return list;
  var front = list.lastIndexOf(own[own.length-1]);
  var below = list.slice(0, front).filter(function(it){ return own.indexOf(it) < 0; });
  return below.concat(own, list.slice(front+1));
}
/* what a dragged row lands next to. A layer joins the block of the row it is dropped on (a block
   row: that block). A block never goes inside by a drop: within the block it stands in it lands beside
   the item that holds the row; elsewhere beside the block of the row (beside a block row: that
   block), and so in the block that one stands in. {hit: the rows it lands beside, level: its block} */
function dragAnchor(list, from, to, parents){
  function rows(ref){
    return list.filter(function(it){ return ref.blk ? insideOf(it.blk, ref.blk, parents) : it.uid === ref.uid; });
  }
  var hit = rows(to); if(!hit.length) return null;
  if(!from.blk) return {hit:hit, level:to.blk || hit[0].blk};
  var home = parents[from.blk] || '';
  var chain = to.blk ? chainUp(to.blk, parents) : [to.uid].concat(chainUp(hit[0].blk, parents));
  var anchor, level;
  if(!home || chain.indexOf(home) > 0){ anchor = levelItem(chain, home); level = home; }
  else { anchor = to.blk || chain[1] || chain[0]; level = parents[anchor] || ''; }
  var layer = !to.blk && anchor === to.uid;
  return {hit:rows(layer ? {uid:anchor} : {blk:anchor}), level:level};
}
/* перетаскивание строки списка. from и to — {uid} слоя или {blk} заголовка блока. Слой входит
   в блок той строки, на которую брошен, или выходит из своего; блок переезжает целиком */
function dragPlan(list, from, to, parents){
  parents = parents || {};
  var moving = list.filter(function(it){ return from.blk ? insideOf(it.blk, from.blk, parents) : it.uid === from.uid; });
  var a = dragAnchor(list, from, to, parents);
  if(!moving.length || !a || a.hit.every(function(it){ return moving.indexOf(it) >= 0; })) return list;
  if(from.blk && insideOf(a.level, from.blk, parents)) return list;      /* a block never goes into itself */
  /* вверх по списку (к переднему) — встаёт над целью, вниз — под ней */
  var up = list.indexOf(moving[0]) < list.indexOf(a.hit[0]);
  if(!from.blk && to.blk) up = true;                  /* onto a block row: at the top of that block */
  var rest = list.filter(function(it){ return moving.indexOf(it) < 0; });
  var span = a.hit.filter(function(it){ return moving.indexOf(it) < 0; });
  var at = up ? rest.indexOf(span[span.length-1]) + 1 : rest.indexOf(span[0]);
  var put = from.blk ? moving : [{uid:moving[0].uid, blk:a.level}];
  return rest.slice(0, at).concat(put, rest.slice(at));
}
/* the block a dragged block row ends up in; null: the drag changes nothing */
function dragLevel(list, from, to, parents){
  parents = parents || {};
  if(!from.blk || dragPlan(list, from, to, parents) === list) return null;
  return dragAnchor(list, from, to, parents).level;
}

/* ---------- масштаб блока целиком ---------- */
/* точка v после увеличения в f раз вокруг точки c */
function scaleAbout(c, v, f){ return c + (v - c) * f; }
/* размер поля после увеличения блока в f раз; не меньше 1 процента, как при ручном размере */
function scaledSize(scale, f){ return Math.max(1, scale * f); }
