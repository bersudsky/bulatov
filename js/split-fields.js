/* One layer, one field: layers saved with several fields become one layer per field in a block. */
"use strict";

/* ---------- перенос: одно поле — один слой ---------- */
function copyOf(x){ return JSON.parse(JSON.stringify(x)); }
function freeId(taken, base){
  var id = base, n = 1;
  while(taken[id]){ n++; id = base + '-' + n; }
  taken[id] = true;
  return id;
}
/* Where each field of a saved layer stands: baseline of its first row, and how far its column
   centre must move so the field keeps its place when the field becomes a column of its own. */
function fieldPlaces(st, r){
  var ctx = {size:st.size === undefined ? 100 : st.size, y:r.y, softLead:r.softLead, track:r.track, align:st.align || 'center'};
  var rows = layoutRows(r.lines, r.main || 0, ctx);
  var measured = rows.every(function(ln){ return !!ln.fe; });
  var kern = r.kern === undefined ? true : r.kern;
  var data = measured ? rows.map(function(ln){ return rowAdvances(ln, r.lines[ln.li].kern || {}, kern); }) : null;
  var maxW = data ? columnWidth(data) : 0;
  return r.lines.map(function(L, li){
    var mine = rows.filter(function(ln){ return ln.li === li; });
    var place = {y:mine[0].y, dx:0};
    if(data){
      var fw = columnWidth(data.filter(function(d){ return d.ln.li === li; }));
      var al = mine[0].align;
      place.dx = al === 'left' ? -(maxW-fw)/2 : (al === 'right' ? (maxW-fw)/2 : 0);
    }
    return place;
  });
}
/* Pure and idempotent: a layer with one field is left alone. The new layers stand in the list so
   that the fields read top to bottom like the old text; the first keeps the old uid. */
function splitFields(st){
  if(!st || !st.layers) return st;
  var taken = {}, blocks = st.blocks = st.blocks || [], out = [];
  st.layers.forEach(function(r){ taken[r.uid] = true; });
  blocks.forEach(function(b){ taken[b.id] = true; });
  st.layers.forEach(function(r){
    if(!r.lines || r.lines.length < 2){ out.push(r); return; }
    var places = fieldPlaces(st, r), blk = r.blk;
    if(!blk){
      var b = newBlock();
      b.id = freeId(taken, 's' + r.uid);
      var main = r.lines[r.main || 0] || r.lines[0];
      b.align = main.align || 'center';
      b.h = copyOf(r.h || b.h); b.skew = copyOf(r.skew || b.skew); b.mode = r.mode || b.mode;
      b.frame = r.frame ? copyOf(r.frame) : null;
      blocks.push(b); blk = b.id;
    }
    var made = r.lines.map(function(L, li){
      var n = copyOf(r);
      n.uid = li === 0 ? r.uid : freeId(taken, r.uid + '-' + (li + 1));
      n.lines = [copyOf(L)]; n.main = 0;
      n.x = r.x + places[li].dx; n.y = places[li].y;
      n.blk = blk;
      if(!r.blk){ n.h = defaultHandles(); n.skew = noSkew(); n.mode = 'persp'; n.frame = null; }
      return n;
    });
    made.reverse().forEach(function(n){ out.push(n); });
  });
  st.layers = out;
  return st;
}
