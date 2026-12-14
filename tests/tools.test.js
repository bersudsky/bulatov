const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');

/* the hidden textarea of typing.js, enough to type into */
function withProxy(c){
  const proxy = {value:'', selectionStart:0, selectionEnd:0, selectionDirection:'forward', style:{},
    addEventListener(){}, setSelectionRange(a, b, d){ this.selectionStart=a; this.selectionEnd=b; this.selectionDirection=d||'forward'; },
    focus(){ c.document.activeElement = proxy; }, blur(){ if(c.document.activeElement === proxy) c.document.activeElement = null; }};
  c.typeProxy = proxy;
  c.drawOverlay = () => {}; c.unitsPerPx = () => 1;
  return proxy;
}
const make = () => { const c = two(setup()); withProxy(c); return c; };
const key = (code, extra) => Object.assign({code, key:code.slice(3).toLowerCase(), target:{tagName:'BODY'}}, extra);
const screenOf = (c, uid) => { const f = c.layerShape(uid).frame; return c.canvasToScreen(f.x + f.w/2, f.y + f.h/2); };

test('V T K H choose tools and ignore modifiers and fields', () => {
  const c = make();
  assert.equal(c.toolKey(key('KeyV')), 'select');
  assert.equal(c.toolKey(key('KeyT')), 'text');
  assert.equal(c.toolKey(key('KeyK')), 'scale');
  assert.equal(c.toolKey(key('KeyH')), 'hand');
  assert.equal(c.toolKey(key('KeyT', {metaKey:true})), null);
  assert.equal(c.toolKey(key('KeyT', {shiftKey:true})), null);
  assert.equal(c.toolKey(key('KeyT', {target:{tagName:'INPUT'}})), null);
  assert.equal(c.toolKey(key('KeyX')), null);
  c.setTool('hand'); assert.equal(c.TOOL, 'hand');
  c.setTool('nonsense'); assert.equal(c.TOOL, 'hand');
});
test('Text on empty canvas makes a layer at the point and types in it; the island is on Select at once', () => {
  const c = make(), n = c.S.layers.length, undo = c.UNDO.length;
  c.setTool('text');
  const p = c.canvasToScreen(-400, 250);
  assert.equal(c.layerAt(p), null);
  c.textToolClick(p);
  assert.equal(c.S.layers.length, n + 1);
  assert.equal(c.typingActive(), true);
  assert.equal(c.S.lines[0].text, '');
  assert.ok(Math.abs(c.S.x - -400) < 1e-6);
  assert.deepEqual(plain(c.selected()), [c.S.layer]);
  assert.equal(c.TOOL, 'select');
  c.typeProxy.value = 'Hi'; c.typingInput();
  c.finishTyping();
  assert.equal(c.S.lines[0].text, 'Hi');
  assert.equal(c.TOOL, 'select');
  assert.equal(c.UNDO.length, undo + 2);          /* the new layer, then its text */
});
test('Text on empty canvas left empty leaves no layer and no step', () => {
  const c = make(), n = c.S.layers.length, undo = c.UNDO.length;
  c.setTool('text');
  c.textToolClick(c.canvasToScreen(-400, 250));
  c.finishTyping();
  assert.equal(c.S.layers.length, n);
  assert.equal(c.UNDO.length, undo);
  assert.equal(c.TOOL, 'select');
});
test('Text on a layer types in it', () => {
  const c = make(), n = c.S.layers.length;
  c.setSelection([]);
  c.setTool('text');
  c.textToolClick(screenOf(c, 'b'));
  assert.equal(c.S.layers.length, n);
  assert.equal(c.S.layer, 'b');
  assert.equal(c.typingActive(), true);
  assert.equal(c.typeProxy.value, 'BBBBBB');
});
test('Text inside an entered block adds a member of that block', () => {
  const c = make();
  const id = c.groupItems(['l1', 'b']); c.recompute();
  c.selectLayer('b');
  assert.equal(c.entered(), id);
  c.setTool('text');
  c.textToolClick(c.canvasToScreen(-450, 280));
  assert.equal(c.typingActive(), true);
  assert.equal(c.S.blk, id);
  assert.equal(c.entered(), id);
  assert.equal(c.blockMembers(id).length, 3);
});
test('Text with an empty canvas reuses the one empty layer', () => {
  const c = setup(); withProxy(c);
  c.S.lines[0].text = ''; c.recompute();
  c.setSelection([]);
  c.setTool('text');
  c.textToolClick(c.canvasToScreen(100, 100));
  assert.equal(c.S.layers.length, 1);
  assert.equal(c.typingActive(), true);
  c.typeProxy.value = 'New'; c.typingInput(); c.finishTyping();
  assert.equal(c.S.lines[0].text, 'New');
  assert.equal(c.S.layers.length, 1);
});
test('after the Text tool placed the caret, a press elsewhere does not make another layer', () => {
  const c = make();
  c.setTool('text');
  c.textToolClick(c.canvasToScreen(-400, 250));
  const n = c.S.layers.length, hit = c.overlayHit(c.canvasToScreen(400, -250));
  assert.ok(!hit || hit.key !== 'text-tool');
  assert.equal(c.S.layers.length, n);
  assert.equal(c.typingActive(), true);
});
test('a clean start has no text of its own', () => {
  const c = setup();
  assert.equal(c.DEF.lines[0].text, '');
});
test('Edit text starts typing in the selected layer, even an empty one', () => {
  const c = make();
  c.selectLayer('b');
  assert.equal(c.editText(), true);
  assert.equal(c.typingActive(), true);
  c.finishTyping();
  c.withLayer('b', () => { c.S.lines[0].text = ''; });
  c.selectLayer('b');
  assert.equal(c.editText(), true);
  assert.equal(c.typingActive(), true);
});
test('Scale stays on after a drag', () => {
  const c = make();
  c.setSelection(['b']);
  c.setTool('scale');
  c.svg.getBoundingClientRect = () => ({left:0, top:0});
  const r = c.scaleScreenRect(['b']), at = {x:r.x1, y:r.y1};
  const s = c.overlayHit(at);
  assert.equal(s && s.key, 'scale-se');
  const session = s.start({clientX:at.x, clientY:at.y});
  session.move({clientX:at.x+30, clientY:at.y+30});
  session.end({});
  assert.equal(c.TOOL, 'scale');
});
test('Hand drag pans and does not move the selection', () => {
  const c = make();
  c.setSelection(['b']);
  c.setTool('hand');
  assert.equal(c.panHeld(), true);
  const at = c.layerRecord('b').x, vx = c.view.x;
  c.svg.setPointerCapture = () => {};
  c.startPan({clientX:100, clientY:100, pointerId:1});
  assert.equal(c.pan.on, true);
  c.view.x = c.pan.vx - (150 - c.pan.x) * c.unitsPerPx();
  assert.notEqual(c.view.x, vx);
  assert.equal(c.layerRecord('b').x, at);
  c.setTool('select');
  assert.equal(c.panHeld(), false);
});
test('choosing Text says what to do; leaving it clears that line', () => {
  const c = setup(); two(c);
  c.setTool('text');
  assert.match(c.messageText(), /Click the canvas to add text/);
  c.setTool('select');
  assert.equal(c.messageText(), '');
});
