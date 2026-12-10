const test = require('node:test'), assert = require('node:assert/strict');
const {load} = require('./load');
const {setup, two, plain} = require('./layers-setup');

const pure = () => load(['js/escape.js']);
const ALL = {menu:true, typing:true, kern:true, tool:true, split:true, guide:true, entered:true, selected:true};
const RUNGS = [['menu','menu'], ['typing','typing'], ['kern','kern'], ['tool','tool'], ['split','split'],
               ['guide','guide'], ['entered','stepout'], ['selected','deselect']];

RUNGS.forEach(([flag, action], i) => test('Escape rung ' + (i+1) + ': ' + flag + ' gives ' + action, () => {
  const c = pure(), state = {};
  RUNGS.slice(i).forEach(([f]) => { state[f] = true; });
  assert.equal(c.escapeAction(state), action);
}));
test('nothing open: Escape does nothing', () => {
  assert.equal(pure().escapeAction({}), null);
});
test('all open: presses peel the rungs one by one, in order', () => {
  const c = pure(), state = Object.assign({}, ALL), seen = [];
  for(let i = 0; i < 10; i++){
    const a = c.escapeAction(state); if(!a) break;
    seen.push(a);
    state[RUNGS.find(r => r[1] === a)[0]] = false;
  }
  assert.deepEqual(seen, RUNGS.map(r => r[1]));
});

test('in the app: Kern, Scale, split view, the entered block and the selection go one per press', () => {
  const c = two(setup());
  const id = c.groupItems(['l1','b']); c.recompute();
  c.selectLayer('b');
  c.openEditor();
  c.setTool('scale');
  c.S.kernMode = true;
  const seen = [];
  for(let i = 0; i < 8 && c.pressEscape(); i++)
    seen.push([c.S.kernMode, c.TOOL, c.editorOpen(), c.entered(), plain(c.selected())]);
  assert.deepEqual(seen, [
    [false, 'scale', true, id, ['b']],
    [false, 'select', true, id, ['b']],
    [false, 'select', false, id, ['b']],
    [false, 'select', false, '', [id]],
    [false, 'select', false, '', []]
  ]);
});
test('Kern turns off when the selection changes, not when it is set again', () => {
  const c = two(setup());
  c.setSelection(['l1']); c.S.kernMode = true;
  c.setSelection(['l1']);
  assert.equal(c.S.kernMode, true);
  c.setSelection(['b']);
  assert.equal(c.S.kernMode, false);
});
test('Kern is off after loading a save that had it on', () => {
  const c = two(setup());
  const saved = plain(c.packState()); saved.kernMode = true;
  c.applySaved(saved);
  assert.equal(c.S.kernMode, false);
});
