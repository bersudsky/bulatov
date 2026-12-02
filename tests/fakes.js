/* Подставной шрифт: достаточно для расчётов раскладки и метрик. */
/* names: {family, style, weight, italic} — как их видит таблица имён и OS/2 */
function fakeFont(upm, cap, names){
  const box = {x1:0, y1:0, x2:500, y2:cap};
  return {
    unitsPerEm:upm, ascender:cap*1.2, descender:-cap*0.3,
    tables: names ? {os2:{usWeightClass:names.weight||400, fsSelection:names.italic ? 1 : 0}} : {},
    names: !names ? {} : (() => {
      const flat = {fontFamily:{en:names.family}, fontSubfamily:{en:names.style}, fullName:{en:names.family+' '+names.style}};
      /* opentype.js 2.x раскладывает имена по платформам */
      return names.byPlatform ? {macintosh:{fontFamily:{en:'Mac '+names.family}}, windows:flat} : flat;
    })(),
    charToGlyphIndex(c){ return c.trim() ? 1 : 3; },
    charToGlyph(){ return {advanceWidth:upm*0.5}; },
    glyphs:{ get(){ return {getBoundingBox(){ return box; }}; } },
    getKerningValue(){ return 0; },
    getPath(){ return {commands:[]}; }
  };
}
/* Подставной вариативный шрифт: ширина буквы зависит от оси wght, как у настоящего.
   Как и настоящий, getTransform меняет advanceWidth общей буквы — на это нельзя полагаться. */
function variableFont(names, spec){
  const f = fakeFont(1000, 700, names);
  const shared = {advanceWidth:500};
  f.charToGlyph = () => shared;
  const widthFor = c => 400 + (c.wght - 100) / 2;
  f.tables.fvar = {
    axes: spec.axes.map(a => ({tag:a.tag, name:{en:a.name}, minValue:a.min, defaultValue:a.def, maxValue:a.max})),
    instances: (spec.instances || []).map(i => ({name:{en:i.name}, coordinates:i.coords}))};
  f.variation = {
    getDefaultCoordinates: () => Object.fromEntries(spec.axes.map(a => [a.tag, a.def])),
    getTransform: (g, c) => { shared.advanceWidth = widthFor(c); return shared; }};
  f.getPath = (ch, x, y, size, opts) => {
    const w = widthFor(opts.variation) * size / 1000;
    return {commands:[{type:'M',x:x,y:y},{type:'L',x:x+w,y:y},{type:'L',x:x+w,y:y-size*0.7},{type:'L',x:x,y:y-size*0.7},{type:'Z'}]};
  };
  return f;
}
module.exports = {fakeFont, variableFont};
