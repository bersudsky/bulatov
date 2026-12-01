/* Подставной шрифт: достаточно для расчётов раскладки и метрик. */
function fakeFont(upm, cap){
  const box = {x1:0, y1:0, x2:500, y2:cap};
  return {
    unitsPerEm:upm, ascender:cap*1.2, descender:-cap*0.3, tables:{}, names:{},
    charToGlyphIndex(c){ return c.trim() ? 1 : 3; },
    charToGlyph(){ return {advanceWidth:upm*0.5}; },
    glyphs:{ get(){ return {getBoundingBox(){ return box; }}; } },
    getKerningValue(){ return 0; },
    getPath(){ return {commands:[]}; }
  };
}
module.exports = {fakeFont};
