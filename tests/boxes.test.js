const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/colors.js','js/geometry.js','js/render.js','js/overlay.js',
  'js/leading.js','js/resize.js','js/boxes.js'];

test('every field with text gets one box, cap height to last baseline, blank fields none', () => {
  const c = load(FILES);
  const rows = [{li:0, text:'AB', y:0, capK:0.7, size:100, vs:1},
                {li:1, text:' ', y:100, capK:0.7, size:100, vs:1},
                {li:2, text:'C', y:200, capK:0.7, size:100, vs:1},
                {li:2, text:'D', y:300, capK:0.7, size:100, vs:1}];
  const xs = [{x0:0,x1:80}, {x0:30,x1:30}, {x0:5,x1:40}, {x0:0,x1:60}];
  assert.deepEqual(plain(c.textBoxes(rows, xs, 3)),
    [{x0:0, x1:80, top:-70, bottom:0}, {x0:0, x1:60, top:130, bottom:300}]);
});
test('with both layers on, the canvas itself holds only the letters and the 12 points', () => {
  const c = load(FILES);
  const made = [];
  c.document.createElementNS = (ns, tag) => {
    made.push(tag);
    return {style:{}, setAttribute(){}, appendChild(){}};
  };
  c.updateZoomLabel = () => {}; c.scheduleSave = () => {}; c.drawOverlay = () => {};
  c.lineLayout = () => []; c.LAYOUT_X = []; c.kernSel = null; c.drag = {key:null};
  c.font = {}; c.S.mesh = true; c.S.guides = true; c.S.kernMode = false;
  c.geo = {bb:{x:0,y:0,w:100,h:50}, d:'M0 0Z', warped:[]};
  c.render(false);
  assert.deepEqual(made.sort(), ['circle','circle','circle','circle','circle','circle','circle','circle',
    'g','g','path','rect','rect','rect','rect'].sort());
});
