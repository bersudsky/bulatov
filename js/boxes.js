/* Boxes layer: one outline around each text field, bent along the envelope. */
"use strict";

/* ---------- рамки полей ---------- */
/* от прописных первого ряда поля до базовой последнего; у пустого поля рамки нет */
function textBoxes(rows, xs, count){
  var out = [];
  for(var li=0; li<count; li++){
    var b = fieldBox(rows, xs, li, 0);
    if(b) out.push(b);
  }
  return out;
}
/* S.guides — прежнее имя слоя линий шрифта, так сохранения остаются как есть */
overlayLayer(10, function(g){
  if(!S.guides || !font || !geo.bb || !layerFocused()) return;
  var stroke = chrome().box;
  textBoxes(lineLayout(), LAYOUT_X, S.lines.length).forEach(function(b){
    svgEl('path', {d:pathOf(boxOutline(b))+'Z', fill:'none', stroke:stroke, 'stroke-width':0.75,
                   'data-box':''}, g);
  });
}, 'text');
