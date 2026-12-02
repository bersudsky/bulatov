/* Подставной шрифт: достаточно для расчётов раскладки и метрик. */
/* names: {family, style, weight, italic} — как их видит таблица имён и OS/2 */
function fakeFont(upm, cap, names){
  const box = {x1:0, y1:0, x2:500, y2:cap};
  return {
    unitsPerEm:upm, ascender:cap*1.2, descender:-cap*0.3,
    tables: names ? {os2:{usWeightClass:names.weight||400, fsSelection:names.italic ? 1 : 0}} : {},
    names: names ? {fontFamily:{en:names.family}, fontSubfamily:{en:names.style},
                    fullName:{en:names.family+' '+names.style}} : {},
    charToGlyphIndex(c){ return c.trim() ? 1 : 3; },
    charToGlyph(){ return {advanceWidth:upm*0.5}; },
    glyphs:{ get(){ return {getBoundingBox(){ return box; }}; } },
    getKerningValue(){ return 0; },
    getPath(){ return {commands:[]}; }
  };
}
module.exports = {fakeFont};
