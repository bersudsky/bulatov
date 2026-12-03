const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const {setup, two} = require('./layers-setup');

/* список из трёх строк по 40px с зазором 8; события окна собираются сюда */
function list(){
  const win = {}, c = load(['js/reorder.js'], {
    addEventListener(t, f){ (win[t] = win[t] || []).push(f); },
    removeEventListener(t, f){ win[t] = (win[t] || []).filter(g => g !== f); }
  });
  const marks = new Set();
  const rows = [0,1,2].map(i => ({id:i,
    classList:{add:n => marks.add(i+n), remove:n => marks.delete(i+n)},
    getBoundingClientRect:() => ({top:i*48, bottom:i*48+40})}));
  let down; const moves = [];
  const host = {children:rows, addEventListener(t, f){ if(t === 'pointerdown') down = f; }};
  c.reorderable(host, {row:'.row', skip:'.ctl', move:(a, b) => moves.push([a.id, b.id])});
  const press = (i, over) => down(Object.assign({button:0, pointerType:'mouse', clientY:i*48+20,
    target:{closest:s => s === '.row' ? rows[i] : null}}, over));
  const fire = (t, e) => (win[t] || []).slice().forEach(f => f(Object.assign({preventDefault(){}, stopPropagation(){}, buttons:1}, e)));
  return {win, marks, moves, press, fire};
}

test('dragging a row over another moves it there on release', () => {
  const l = list(); l.press(0);
  l.fire('pointermove', {clientY:116});
  assert.deepEqual([...l.marks].sort(), ['0drag','2over']);
  l.fire('pointerup', {});
  assert.deepEqual([l.moves, l.marks.size], [[[0,2]], 0]);
});
test('a press on a control never starts a drag, nor does a touch', () => {
  const l = list();
  l.press(0, {target:{closest:s => ({})}});
  l.press(0, {pointerType:'touch'});
  l.fire('pointermove', {clientY:116}); l.fire('pointerup', {});
  assert.deepEqual([l.moves, l.marks.size], [[], 0]);
});
test('a small movement stays a click', () => {
  const l = list(); l.press(0);
  l.fire('pointermove', {clientY:22}); l.fire('pointerup', {});
  assert.deepEqual([l.moves, (l.win.click || []).length], [[], 0]);
});
test('the click that ends a drag is swallowed', () => {
  const l = list(); l.press(0);
  l.fire('pointermove', {clientY:68}); l.fire('pointerup', {});
  let stopped = false; l.fire('click', {stopPropagation(){ stopped = true; }});
  assert.equal(stopped, true);
});
test('Escape, a lost button and release away from the list leave the order alone', () => {
  const l = list();
  l.press(0); l.fire('pointermove', {clientY:68}); l.fire('keydown', {key:'Escape'}); l.fire('pointerup', {});
  l.press(0); l.fire('pointermove', {clientY:68}); l.fire('pointermove', {clientY:68, buttons:0});
  l.press(0); l.fire('pointermove', {clientY:900}); l.fire('pointerup', {});
  assert.deepEqual([l.moves, l.marks.size], [[], 0]);
});
/* родной перетаскиваемый блок перехватывал протяжку чисел */
test('neither list uses native drag and drop', () => {
  const c = two(setup(['js/layers-view.js','js/field-fonts.js','js/layers-panel.js']));
  assert.equal(c.layerRowsHTML().includes('draggable'), false);
  const made = [], fs = require('node:fs'), vm = require('node:vm');
  vm.runInContext(fs.readFileSync(__dirname+'/../js/lines-panel.js','utf8'), c);
  const make = c.document.createElement;
  c.document.createElement = tag => { const el = make(tag); el.insertAdjacentHTML = () => {}; made.push(el); return el; };
  c.buildLineRows();
  assert.ok(made.length && made.every(el => !el.draggable));
});

/* строки списков и карточка шрифта помечаются классом over; тот же класс у слоя над холстом
   растягивал помеченный блок на всю панель */
test('no stylesheet styles a bare .over, the class that marks drop targets', () => {
  const fs = require('node:fs'), dir = __dirname+'/../css/';
  const bare = [];
  fs.readdirSync(dir).forEach(f => {
    const css = fs.readFileSync(dir+f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    (css.match(/[^{}]+(?=\{)/g) || []).forEach(list => list.split(',').forEach(sel => {
      if(/(^|[\s>+~])\.over(?![\w-])/.test(sel.trim())) bare.push(f+': '+sel.trim());
    }));
  });
  assert.deepEqual(bare, []);
});
