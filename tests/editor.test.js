const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two, plain} = require('./layers-setup');
const line = (id, pos) => ({id, axis:'y', pos});

/* l1 «A» и b «BBBBBB» свободные, l1 выделен */
const free = () => { const c = two(setup()); c.SEL = []; c.setSelection(['l1']); return c; };
/* они же в блоке и третий свободный слой c в стороне */
function grouped(){
  const c = two(setup()); c.SEL = [];
  c.S.layers.push(Object.assign(JSON.parse(JSON.stringify(c.S.layers[1])), {uid:'c', x:-600, y:-400}));
  c.recompute();
  c.id = c.groupItems(['l1','b']); c.blockById(c.id).mode = 'mesh';
  c.setSelection([c.id]);
  return c;
}
const open = c => { c.openEditor(); return c; };
const roles = c => plain([c.withPane('main', c.paneRole), c.withPane('bent', c.paneRole)]);
const drawn = (c, pane) => c.withPane(pane, () => plain(c.paneShapes(c.visibleShapes(), false).map(s => s.uid).sort()));

test('the editor needs one item: not none, not several', () => {
  const c = free(); c.setSelection([]); assert.equal(c.canOpenEditor(), null);
  c.setSelection(['l1','b']); assert.equal(c.canOpenEditor(), null);
  c.openEditor(); assert.equal(c.editorOpen(), false);
});
test('for a member it opens the block', () => {
  const c = grouped(); c.selectLayer('b'); open(c);
  assert.equal(c.editorTarget(), c.id);
});
test('closed there is one normal canvas, open a flat and a bent one', () => {
  const c = free(); assert.equal(c.paneRole(), 'normal');
  open(c);
  assert.deepEqual([roles(c), plain(c.paneIds())], [['flat','bent'], ['main','bent']]);
  assert.equal(c.withPane('bent', c.textHere), false);
  assert.equal(c.withPane('main', c.textHere), true);
});
test('the left pane draws only the target, flat; the right one everything, with its points', () => {
  const c = open(grouped());
  assert.deepEqual([drawn(c, 'main'), drawn(c, 'bent')], [['b','l1'], ['b','c','l1']]);
  assert.equal(c.withPane('main', c.pointsHere), false);
  assert.equal(c.withPane('bent', c.pointsHere), true);
  assert.deepEqual(plain(c.withPane('bent', () => c.envelope().box)), plain(c.bendBox(c.id)));
});
test('a free layer lies flat on the left and keeps its own bend on the right', () => {
  const c = free(); c.S.h.c10 = [1,-0.5]; c.recompute(); open(c);
  const flat = c.withPane('main', () => c.paneShape('l1')), bent = c.withPane('bent', () => c.paneShape('l1'));
  assert.deepEqual(plain(flat.frame), plain(flat.bb));
  assert.notEqual(flat.d, bent.d);
  assert.deepEqual(plain(c.S.h.c10), [1,-0.5]);
});
test('taking another item moves the editor to it, none or several close it', () => {
  const c = open(grouped());
  c.setSelection(['c']); assert.equal(c.editorTarget(), 'c');
  c.setSelection([]); assert.equal(c.editorOpen(), false);
  c.setSelection(['c']); open(c); c.setSelection([c.id, 'c']);
  assert.equal(c.editorOpen(), false);
});
test('taking a member keeps the block in the editor', () => {
  const c = open(grouped()); c.selectLayer('b');
  assert.equal(c.editorTarget(), c.id);
  assert.equal(c.withPane('bent', c.pointsHere), true);
});
test('an empty rectangle on the left keeps the item', () => {
  const c = open(grouped()); c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.selectLayer('b');
  c.marqueeSession({clientX:5000, clientY:5000}).end({clientX:5000, clientY:5000});
  assert.deepEqual([c.editorTarget(), plain(c.selected())], [c.id, [c.id]]);
});
test('a rectangle on the left picks members of the block only', () => {
  const c = open(grouped());
  const found = c.itemsInRect({x0:-1e5, y0:-1e5, x1:1e5, y1:1e5});
  assert.deepEqual([plain(found.ids.sort()), found.inside], [['b','l1'], c.id]);
});
test('a target with no letters opens and closes without error', () => {
  const c = free(); c.S.lines[0].text = ''; c.recompute(); open(c);
  assert.deepEqual(drawn(c, 'main'), []);
  c.closeEditor(); assert.equal(c.editorOpen(), false);
});
test('closing keeps the bend', () => {
  const c = grouped(); c.blockById(c.id).h.c10 = [1,-0.5];
  const svg = c.svgString(); open(c); c.closeEditor();
  assert.equal(c.svgString(), svg);
  assert.deepEqual(plain(c.envelope().h.c10), [1,-0.5]);
});
test('what is saved does not depend on the pane, and not on whether the editor is open', () => {
  const c = grouped(); c.blockById(c.id).h.c10 = [1,-0.5]; c.recompute();
  const shut = JSON.stringify(c.packState()); open(c);
  assert.equal(JSON.stringify(c.packState()), shut);
  assert.equal(c.withPane('bent', () => JSON.stringify(c.packState())), shut);
});
test('a state does not hold the editor, and applying one leaves its guides', () => {
  const c = grouped(); c.S.editor.guides = [line(1,1)];
  const st = c.presetSnapshot(); assert.equal('editor' in st, false);
  c.PRESETS = [{name:'s', state:st}]; c.S.editor.split = 0.3; c.applyPreset(0);
  assert.deepEqual(plain([c.S.editor.split, c.S.editor.guides.length]), [0.3, 1]);
});
test('Reset all keeps the guides and divider of the editor', () => {
  const c = grouped(); c.S.editor = {split:0.3, guides:[line(1,1)]}; c.resetAllSettings();
  assert.deepEqual(plain([c.S.editor.split, c.S.editor.guides.length]), [0.3, 1]);
});

/* ---------- половины ---------- */
test('each pane has its own view and guides', () => {
  const c = open(free()); const main = JSON.stringify(c.view);
  c.withPane('bent', () => { c.view = {x:1,y:2,w:3,h:4}; });
  assert.equal(JSON.stringify(c.view), main);
  c.S.rulerGuides = [line(1,10)]; c.S.editor.guides = [line(1,20)];
  assert.equal(c.withPane('main', () => c.paneGuides()[0].pos), 20);
  assert.equal(c.withPane('bent', () => c.paneGuides()[0].pos), 10);
});
test('undoing a guide step restores the pane it was made in', () => {
  const c = open(free()); c.withPane('main', () => { c.pushUndo(c.guideSnapshot()); c.setPaneGuides([line(1,5)]); });
  c.usePane('bent'); c.S.rulerGuides = [line(7,7)]; c.undo();
  assert.deepEqual(plain([c.S.editor.guides, c.S.rulerGuides.length]), [[],1]);
});
test('drawing the other pane keeps the guide selection, Delete removes in the selected one', () => {
  const c = open(free()); c.S.rulers = true; c.S.editor.guides = [line(1,20)]; c.S.rulerGuides = [];
  c.withPane('main', () => c.selectGuide(1, null));
  c.withPane('bent', () => c.drawOverlay()); c.usePane('bent');
  assert.equal(c.deleteSelectedGuide(), true);
  assert.equal(c.S.editor.guides.length, 0);
});
test('cancelling a guide drag after the other pane became current keeps each list', () => {
  const c = open(free()); c.S.rulerGuides = [line(7,7)]; c.S.editor.guides = [line(1,20)];
  const session = c.withPane('bent', () => c.guideGesture(c.guideSnapshot(), {x:0,y:0}, 0, () => {}));
  c.usePane('main'); session.cancel();
  assert.deepEqual(plain([c.S.editor.guides, c.S.rulerGuides]), [[line(1,20)], [line(7,7)]]);
});
test('a block point sticks to a guide of the bent pane', () => {
  const c = open(grouped()); c.S.rulers = true; c.S.rulerGuides = [line(1,-100)];
  const out = c.withPane('bent', () => c.guidedPoint({x:375,y:-100.5}, [1,0], [1,0], ''));
  assert.ok(Math.abs(out[1] - (-30/270)) < 1e-9);
});
test('a layer on the flat pane snaps by its straight corners', () => {
  const c = free(); c.S.h.c10 = [1,-0.5]; c.recompute(); open(c);
  const pts = c.withPane('main', () => c.layerSnapPoints());
  assert.deepEqual(plain(pts.slice(0,4)), [{x:-25,y:-70},{x:25,y:-70},{x:25,y:0},{x:-25,y:0}]);
});
test('guides on the bent pane see the letters of every layer, bent', () => {
  const c = open(grouped()); c.blockById(c.id).h.c00 = [0,-0.5]; c.blockById(c.id).h.c10 = [1,-0.5];
  const o = c.withPane('bent', c.stickOutlines);
  assert.equal(o.subs.length, 13);
  assert.ok(Math.min(...o.warped.flat().map(p => p[1])) < -100);
});
test('typing stays on the flat pane after the bent pane was used', () => {
  const c = open(free());
  /* у заглушки поля нет выделения текста */
  c.typeProxy.setSelectionRange = function(a, b){ this.selectionStart = a; this.selectionEnd = b; };
  c.startTyping(c.S.lines[0]);
  const bent = c.withPane('bent', () => JSON.stringify(c.view));
  c.usePane('bent'); c.typeProxy.value = 'AAAAAA'; c.typingInput();
  assert.equal(c.S.lines[0].text, 'AAAAAA');
  assert.equal(c.withPane('bent', () => JSON.stringify(c.view)), bent);
});
test('the divider stays within limits and a narrow stage stacks', () => {
  const c = free();
  assert.deepEqual(plain([c.dividerSplit(10,1000), c.dividerSplit(900,1000), c.dividerSplit(400,1000)]), [0.25,0.75,0.4]);
  assert.deepEqual(plain([c.panesStacked(699), c.panesStacked(700)]), [true,false]);
});
test('Select all on the left takes only what is in the editor', () => {
  const c = open(grouped()); c.selectAll();
  assert.deepEqual([plain(c.selected().sort()), c.entered(), c.editorTarget()], [['b','l1'], c.id, c.id]);
  const f = open(free()); f.selectAll();
  assert.deepEqual([plain(f.selected()), f.editorTarget()], [['l1'], 'l1']);
});
test('with manual kerning on, a press on the right pane still takes the selected layer', () => {
  const c = open(free()); c.S.kernMode = true; c.svg.getBoundingClientRect = () => ({left:0, top:0});
  c.withPane('bent', () => { const hit = c.overlayHit(c.canvasToScreen(0, -35)); assert.equal(hit && hit.key, 'move-l1'); });
});

const page = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
const paneHtml = id => { const a = page.indexOf('id="'+id+'"'); return page.slice(a, page.indexOf('\n    </div>', a)); };
test('pane headers name Flat and Result, the close button is on the right one', () => {
  assert.match(paneHtml('paneMain'), /class="panehead"[^>]*>\s*<span>Flat<\/span>/);
  assert.match(paneHtml('paneBent'), /class="panehead"[^>]*>\s*<span>Result<\/span>/);
  assert.ok(paneHtml('paneBent').includes('id="splitClose"'));
  assert.equal(paneHtml('paneMain').includes('splitClose'), false);
});
test('the close button and Escape close the split view', () => {
  const c = open(free());
  assert.equal(c.editorOpen(), true);
  c.closeSplit();
  assert.equal(c.editorOpen(), false);
  open(c);
  c.pressEscape();
  assert.equal(c.editorOpen(), false);
  assert.deepEqual(plain(c.selected()), ['l1']);
});
test("each pane's zoom corner reads its own zoom", () => {
  const c = open(free());
  c.withPane('main', () => { c.view.w = 1000; c.view.h = 600; });
  c.withPane('bent', () => { c.view.w = 2000; c.view.h = 1200; });
  c.eachPane(c.updateZoomLabel);
  assert.equal(c.document.getElementById('zoomVal').textContent, '100%');
  assert.equal(c.document.getElementById('zoomValBent').textContent, '50%');
});
