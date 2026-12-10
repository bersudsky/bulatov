const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {setup, two} = require('./layers-setup');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const key = (code, extra) => Object.assign({code, key:code.slice(3).toLowerCase(), target:{tagName:'BODY', closest(){ return null; }},
  preventDefault(){ this.prevented = true; }}, extra);

test('the View menu holds the five view settings, and the inspector none of them', () => {
  const menu = html.slice(html.indexOf('id="viewMenu"'), html.indexOf('</div>', html.indexOf('id="viewMenu"')));
  ['vMesh','vGuides','rulers','snap','vlock'].forEach(id => assert.ok(menu.includes('id="'+id+'"'), id));
  ['Points','Boxes','Rulers','Snapping','Move points vertically only'].forEach(w => assert.ok(menu.includes('>'+w+'<'), w));
  const insp = html.slice(html.indexOf('id="inspector"'));
  ['id="snap"','id="vlock"','id="rulers"'].forEach(id => assert.equal(insp.includes(id), false, id));
});
test('View menu rows reflect S and toggle it', () => {
  const c = setup(); const el = id => c.document.getElementById(id);
  c.S.mesh = false; c.S.guides = true; c.S.rulers = false; c.S.snap = true; c.S.vlock = true;
  c.syncViewMenu();
  assert.deepEqual(['vMesh','vGuides','rulers','snap','vlock'].map(id => el(id).checked), [false, true, false, true, true]);
  c.toggleLayer('mesh');
  assert.equal(c.S.mesh, true); assert.equal(el('vMesh').checked, true);
});
test('the View button opens the menu and Escape closes it first', () => {
  const c = setup();
  c.openPopover(c.viewMenu, c.viewBtn, c.syncViewMenu);
  assert.equal(c.viewMenu.hidden, false);
  assert.equal(c.escapeAction(c.escapeState()), 'menu');
  c.pressEscape();
  assert.equal(c.viewMenu.hidden, true);
  assert.equal(c.popoverOpen(), false);
});
test('P toggles split view; V T K H choose tools through the key handler', () => {
  const c = two(setup()); c.setSelection(['b']);
  c.onKey(key('KeyP'));
  assert.equal(c.editorOpen(), true);
  c.onKey(key('KeyP'));
  assert.equal(c.editorOpen(), false);
  c.onKey(key('KeyH')); assert.equal(c.TOOL, 'hand');
  c.onKey(key('KeyV')); assert.equal(c.TOOL, 'select');
});
test('zoom leaves the island for a corner of each pane, and the counters are gone', () => {
  ['hudPts','hudSub','hudDrag','zoomIn','zoomOut','fit','zoomGrp'].forEach(id => assert.equal(html.includes('id="'+id+'"'), false, id));
  assert.ok(html.indexOf('id="zoomVal"') > html.indexOf('id="paneMain"') && html.indexOf('id="zoomVal"') < html.indexOf('id="paneBent"'));
  assert.ok(html.indexOf('id="zoomValBent"') > html.indexOf('id="paneBent"'));
  const nav = html.slice(html.indexOf('id="nav"'), html.indexOf('id="viewMenu"'));
  ['btnSelect','btnText','btnScale','btnHand','btnConverge','btnView','btnCanvas','btnPlane'].forEach(id => assert.ok(nav.includes('id="'+id+'"'), id));
});
test('a clicked checkbox keeps the focus but not the keys: Cmd+Z, Escape and tool letters still work', () => {
  const c = two(setup()); c.setSelection(['l1']);
  const box = {tagName:'INPUT', type:'checkbox', closest(){ return null; }};
  const text = {tagName:'INPUT', type:'text', closest(){ return null; }};
  c.setTrim('box', 'ink');
  assert.equal(c.S.box, 'ink');
  c.onKey(key('KeyZ', {key:'z', metaKey:true, target:box}));
  assert.equal(c.S.box, 'metrics', 'Cmd+Z on a focused checkbox undoes');
  c.onKey(key('KeyH', {key:'h', target:box})); assert.equal(c.TOOL, 'hand');
  c.onKey(key('KeyH', {key:'h', target:text})); c.setTool('select');
  c.onKey(key('KeyT', {key:'t', target:text})); assert.equal(c.TOOL, 'select', 'a text field keeps its letters');
  c.openPopover(c.viewMenu, c.viewBtn, c.syncViewMenu);
  c.onKey(key('Escape', {key:'Escape', target:box}));
  assert.equal(c.popoverOpen(), false, 'Escape closes the View menu after a row was clicked');
});
