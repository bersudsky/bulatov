const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/caret.js']);

/* поле 1 набрано в два ряда: "AB" и пустой, потом "C"; поле 0 — один ряд перед ним */
const rows = [{li:0, text:'Z',  off:0, y:0,   capK:0.5, size:100, vs:1},
              {li:1, text:'AB', off:0, y:100, capK:0.5, size:100, vs:1},
              {li:1, text:'',   off:3, y:200, capK:0.5, size:100, vs:1},
              {li:1, text:'C',  off:4, y:300, capK:0.5, size:100, vs:1}];
const hits = [{x0:0}, {x0:10}, {x0:60}, {x0:40}];
const xs = [{x0:0,x1:50}, {x0:10,x1:105}, {x0:55,x1:53}, {x0:40,x1:90}];
const field = () => c.caretRows(rows, hits, xs, 1);

test('each row of the field has a stop before every letter and one after the last', () => {
  assert.deepEqual(plain(field().map(r => [r.start, r.stops])), [[0,[10,60,105]], [3,[55]], [4,[40,90]]]);
});
test('the caret reaches a little above the capitals and below the baseline', () => {
  const r = field()[0];
  assert.deepEqual(plain([r.top, r.bottom].map(Math.round)), [44, 106]);
});
test('a text position maps to its row and x', () => {
  assert.deepEqual(plain([0,2,3,4,5].map(i => c.caretPos(field(), i))),
    [{k:0,x:10}, {k:0,x:105}, {k:1,x:55}, {k:2,x:40}, {k:2,x:90}]);
});
test('up and down go to the closest place in the next row, and to the ends past the edges', () => {
  assert.equal(c.caretVertical(field(), 1, 1, 60), 3);
  assert.equal(c.caretVertical(field(), 3, 1, 80), 5);
  assert.equal(c.caretVertical(field(), 4, -1, 40), 3);
  assert.equal(c.caretVertical(field(), 1, -1, 60), 0);
  assert.equal(c.caretVertical(field(), 4, 1, 40), 5);
});
test('a selection is one span per row it covers, in either direction', () => {
  assert.deepEqual(plain(c.selectionSpans(field(), 5, 1)),
    [{k:0,x0:60,x1:105}, {k:2,x0:40,x1:90}]);
  assert.deepEqual(plain(c.selectionSpans(field(), 2, 2)), []);
});
test('a click picks the caret line closest to the pointer', () => {
  const seg = (index, x) => ({index, a:{x, y:0}, b:{x:x+20, y:100}});
  assert.equal(c.caretHit([seg(0,0), seg(1,100)], {x:75, y:90}), 1);
  assert.equal(c.caretHit([seg(0,0), seg(1,100)], {x:20, y:10}), 0);
});
test('browser offsets and letter positions convert both ways around emoji', () => {
  assert.equal(c.cpIndex('a😀b', 3), 2);
  assert.equal(c.u16Index('a😀b', 2), 3);
});
test('a double click takes the whole word, in Cyrillic too', () => {
  assert.deepEqual(plain(c.wordRange('АЛЬФА-САММИТ 25', 8)), [6,12]);
  assert.deepEqual(plain(c.wordRange('ab  ', 2)), [0,2]);
  assert.deepEqual(plain(c.wordRange('a - b', 2)), [2,3]);
});
