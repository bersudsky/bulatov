/* Field size helpers: cap height in px of a field, and back to its scale. */
"use strict";

/* высота прописных в px — с учётом вертикального растяжения, как и замер на холсте */
function lineVs(L){ return Math.max(80, Math.min(120, L.vscale===undefined?100:L.vscale))/100; }
function lineCapExact(L){ return S.size*(L.scale/100)*capKOf(fontFor(L))*lineVs(L); }
function lineCapPx(L){ return Math.round(lineCapExact(L)*100)/100; }
function capPxToScale(px, L){
  return Math.max(1, px/(S.size*capKOf(fontFor(L))*lineVs(L))*100);
}
