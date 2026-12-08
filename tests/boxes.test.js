const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const FILES = ['js/state.js','js/colors.js','js/geometry.js','js/layers.js','js/selection.js','js/block.js','js/bend.js','js/editor.js','js/render.js','js/overlay.js','js/panes.js',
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
test('with both layers on, the canvas itself holds the letters, the area outline and the 4 points, each a ring with a hit circle', () => {
  const c = load(FILES);
  const made = [];
  c.document.createElementNS = (ns, tag) => {
    made.push(tag);
    return {style:{}, setAttribute(){}, appendChild(){}};
  };
  c.updateZoomLabel = () => {}; c.scheduleSave = () => {}; c.drawOverlay = () => {};
  c.lineLayout = () => []; c.LAYOUT_X = []; c.kernSel = null; c.drag = {key:null};
  c.visibleShapes = () => [{uid:'l1', ink:'#ffffff', d:'M0 0Z'}];
  c.font = {}; c.ensureLayers(); c.SEL = [c.S.layer]; c.S.mesh = true; c.S.guides = true; c.S.kernMode = false;
  c.geo = {bb:{x:0,y:0,w:100,h:50}, d:'M0 0Z', warped:[]};
  c.render(false);
  assert.deepEqual(made.sort(), ['g','g','path','path'].concat(Array(8).fill('circle')).sort());
});
test('the area outline follows the warp all the way round and closes', () => {
  const c = load(FILES);
  c.updateMatrix = () => {}; c.ensureLayers(); c.SEL = [c.S.layer];
  c.geo = {bb:{x:10, y:20, w:100, h:50}};
  c.ownWarpUV = (u, v) => [u, v + u*(1-u)];
  const d = c.framePath({x:10, y:20, w:100, h:50});
  assert.ok(d.startsWith('M10.00 20.00'));
  assert.ok(d.endsWith('Z'));
  ['110.00 20.00', '110.00 70.00', '10.00 70.00', '60.00 32.50', '60.00 82.50'].forEach(p => assert.ok(d.includes(p), p));
});
