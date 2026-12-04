/* Открывает сохранение так, как это делает приложение, и отдаёт точки SVG по слоям. */
const {setup, plain} = require('./layers-setup');
const EXTRA = ['js/layers-view.js','js/field-fonts.js','js/layers-panel.js','js/export.js','js/presets.js'];

async function open(payload){
  const store = {'typewarp:state': JSON.stringify(payload)};
  const c = setup(EXTRA, {storage:{
    get: k => Promise.resolve(k in store ? {key:k, value:store[k]} : null),
    set: (k, v) => { store[k] = v; return Promise.resolve(); },
    'delete': k => { delete store[k]; return Promise.resolve(); }}});
  await c.restore();
  c.recompute();
  c.store = store;
  return c;
}
/* цвет и числа каждого контура в порядке отрисовки */
function paths(c){
  c.S.expFrame = false;
  return (c.svgString().match(/<path [^>]*>/g) || []).map(p => ({
    fill: /fill="([^"]+)"/.exec(p)[1],
    n: (/d="([^"]*)"/.exec(p)[1].match(/-?\d+(\.\d+)?/g) || []).map(Number)}));
}
module.exports = {open, paths, plain, EXTRA};
