const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {load} = require('./load');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function numberField(icon){
  const f = {dataset:{}, step:'1', value:'5', min:'', max:'', h:{}, events:[],
    addEventListener(t, fn){ (this.h[t] = this.h[t] || []).push(fn); },
    removeEventListener(){}, setPointerCapture(){}, releasePointerCapture(){}, focus(){},
    dispatchEvent(ev){ this.events.push(ev.type); },
    parentNode:{querySelector: sel => sel === '.cico' ? icon : null}};
  return f;
}
const press = {button:0, clientX:0, pointerId:1, preventDefault(){}};
function app(){
  const c = load(['js/state.js','js/controls.js'], {Event: class { constructor(type){ this.type = type; } }});
  c.render = () => {}; c.settle = () => {};
  return c;
}

test('scrubbing from the icon steps the value like scrubbing the number', () => {
  const c = app(), icon = {h:{}, addEventListener(t, fn){ (this.h[t] = this.h[t] || []).push(fn); }};
  const inp = numberField(icon);
  c.scrubbable(inp);
  icon.h.pointerdown[0](press);
  inp.h.pointermove[0]({clientX:6, shiftKey:false});
  assert.equal(inp.value, '8');
  assert.ok(inp.events.includes('input'));
});
test('a number without an icon still scrubs by itself', () => {
  const c = app(), inp = numberField(null);
  inp.parentNode = {querySelector: () => null};
  c.scrubbable(inp);
  inp.h.pointerdown[0](press);
  inp.h.pointermove[0]({clientX:-4, shiftKey:false});
  assert.equal(inp.value, '3');
});
test('pairNum works without a range', () => {
  const c = app(), n = {value:'', h:{}, addEventListener(t, fn){ (this.h[t] = this.h[t] || []).push(fn); }};
  c.document.getElementById = id => id === 'n1' ? n : {addEventListener(){}, style:{}, classList:{add(){}, remove(){}, toggle(){}}};
  c.pairNum(null, 'n1', 'size');
  n.value = '7';
  n.h.input[0]();
  assert.equal(c.S.size, 7);
});
test('the markup has no slider left', () => {
  assert.equal(/type="range"/.test(html), false);
});
test('number fields are text fields: a typed comma becomes a dot', () => {
  const c = app();
  const t = {classList:{contains: k => k === 'num'}, value:'12,5', selectionStart:3, setSelectionRange(a){ this.at = a; }};
  c.dotDecimal({target:t});
  assert.equal(t.value, '12.5');
  assert.equal(t.at, 3);
  assert.equal(/class="num"[^>]*type="number"/.test(html), false);
});
