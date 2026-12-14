/* Colour arithmetic of the picker: conversions, fields, opacity, contrast and its boundary. */
const test = require('node:test'), assert = require('node:assert/strict');
const {load, plain} = require('./load');
const c = load(['js/color-math.js']);

test('hex and RGB go both ways; short hex and a missing # are accepted', () => {
  assert.deepEqual(plain(c.hexToRgb('#f4f3ef')), {r:244, g:243, b:239});
  assert.deepEqual(plain(c.hexToRgb('ABC')), {r:170, g:187, b:204});
  assert.equal(c.hexToRgb('#12345'), null);
  assert.equal(c.hexToRgb(null), null);
  assert.equal(c.rgbToHex({r:255, g:0, b:16.4}), '#ff0010');
  assert.equal(c.rgbToHex({r:300, g:-5, b:0}), '#ff0000');
});
test('HSV and HSL round-trip every sampled colour', () => {
  for(let n = 0; n < 4096; n += 37){
    const hex = c.rgbToHex({r:(n*7) % 256, g:(n*13) % 256, b:(n*29) % 256});
    assert.equal(c.rgbToHex(c.hsvToRgb(c.rgbToHsv(c.hexToRgb(hex)))), hex);
    assert.equal(c.rgbToHex(c.hslToRgb(c.rgbToHsl(c.hexToRgb(hex)))), hex);
  }
  assert.deepEqual(plain(c.rgbToHsv({r:255, g:0, b:0})), {h:0, s:1, v:1});
  assert.equal(Math.round(c.rgbToHsv({r:0, g:0, b:255}).h), 240);
  const hsl = c.rgbToHsl({r:0, g:128, b:0});
  assert.deepEqual([Math.round(hsl.h), Math.round(hsl.s), Math.round(hsl.l)], [120, 100, 25]);
});
test('grey and black keep the hue (and black the saturation) the picker had', () => {
  const keep = {h:200, s:0.7, v:0.5};
  assert.equal(c.hsvFromHex('#808080', keep).h, 200);
  assert.equal(c.hsvFromHex('#808080', keep).s, 0);
  assert.deepEqual(plain(c.hsvFromHex('#000000', keep)), {h:200, s:0.7, v:0});
  assert.equal(Math.round(c.hsvFromHex('#00ff00', keep).h), 120);
  assert.equal(c.hsvFromHex('nope', keep), null);
});
test('opacity is a fraction in whole percent; anything else is fully opaque', () => {
  assert.equal(c.opacityOf(undefined), 1);
  assert.equal(c.opacityOf('0.5'), 1);
  assert.equal(c.opacityOf(NaN), 1);
  assert.equal(c.opacityOf(0.456), 0.46);
  assert.equal(c.opacityOf(-1), 0);
  assert.equal(c.opacityOf(3), 1);
  assert.equal(c.parsePercent(' 50% '), 50);
  assert.equal(c.parsePercent('12,6'), 13);
  assert.equal(c.parsePercent('150'), 100);
  assert.equal(c.parsePercent('x'), null);
  assert.equal(c.cssRgba('#ff8000', 0.25), 'rgba(255,128,0,0.25)');
});
test('fields of each format show the colour and read back to it', () => {
  assert.deepEqual(plain(c.colorFields('#f4f3ef', 'hex')), ['F4F3EF']);
  assert.deepEqual(plain(c.colorFields('#f4f3ef', 'rgb')), [244, 243, 239]);
  assert.deepEqual(plain(c.colorFields('#ff0000', 'hsl')), [0, 100, 50]);
  assert.equal(c.parseColorFields(['#ABC'], 'hex'), '#aabbcc');
  assert.equal(c.parseColorFields(['GGGGGG'], 'hex'), null);
  assert.equal(c.parseColorFields(['244', '243', '239'], 'rgb'), '#f4f3ef');
  assert.equal(c.parseColorFields(['300', '-4', '0'], 'rgb'), '#ff0000');
  assert.equal(c.parseColorFields(['120', '100', '25'], 'hsl'), '#008000');
  assert.equal(c.parseColorFields(['480', '100', '50'], 'hsl'), '#00ff00');
  assert.equal(c.parseColorFields(['1', '', '3'], 'rgb'), null);
  /* whole-number HSL fields may move a channel by a step or two */
  c.COLOR_FORMATS.forEach(f => {
    const hex = '#3a7bd5', back = c.hexToRgb(c.parseColorFields(c.colorFields(hex, f).map(String), f)), was = c.hexToRgb(hex);
    ['r', 'g', 'b'].forEach(k => assert.ok(Math.abs(back[k] - was[k]) <= (f === 'hsl' ? 3 : 0), f + ' ' + k));
  });
});
test('WCAG contrast: black on white is 21, a colour on itself 1, opacity blends over the background', () => {
  assert.equal(c.contrastRatio({r:0, g:0, b:0}, {r:255, g:255, b:255}).toFixed(2), '21.00');
  assert.equal(c.contrastRatio({r:90, g:20, b:200}, {r:90, g:20, b:200}), 1);
  assert.deepEqual(plain(c.blendOver({r:255, g:255, b:255}, 0.5, {r:0, g:0, b:0})), {r:127.5, g:127.5, b:127.5});
  assert.deepEqual(plain(c.blendOver({r:10, g:20, b:30}, undefined, {r:0, g:0, b:0})), {r:10, g:20, b:30});
});

/* the colour of the square at (s, v) for a hue, as the picker makes it */
const at = (h, s, v) => c.hsvToRgb({h, s, v});
const ratioAt = (h, s, v, bg, a) => c.contrastRatio(c.blendOver(at(h, s, v), a, c.hexToRgb(bg)), c.hexToRgb(bg));
test('on a dark background the failing band starts at the bottom and its top edge is 4.5:1', () => {
  const bg = '#16161a', r = c.contrastRegion(0, bg, 1, 4.5, 21);
  assert.equal(r.n, 21);
  r.bottom.forEach(v => assert.equal(v, 0));
  r.top.forEach((v, i) => {
    const s = i/20;
    if(v < 1){
      assert.ok(Math.abs(ratioAt(0, s, v, bg, 1) - 4.5) < 0.15, 'edge at s='+s);
      assert.ok(ratioAt(0, s, Math.min(1, v + 0.05), bg, 1) >= 4.5, 'passes above');
    }
    assert.ok(ratioAt(0, s, Math.max(0, v - 0.05), bg, 1) < 4.5, 'fails below');
  });
});
test('pure blue on a dark background fails at full brightness: the band reaches the top', () => {
  const r = c.contrastRegion(240, '#16161a', 1, 4.5, 11);
  assert.equal(r.top[10], 1);
  assert.ok(r.top[0] < 1);
});
test('on a light background the band is the light corner; on a mid grey there are two edges', () => {
  const light = c.contrastRegion(0, '#ffffff', 1, 4.5, 11);
  light.top.forEach(v => assert.equal(v, 1));
  assert.ok(light.bottom[0] > 0.4 && light.bottom[0] < 0.6);
  const mid = c.contrastRegion(0, '#777777', 1, 4.5, 11);
  assert.ok(mid.bottom[0] > 0 && mid.top[0] >= 1);   /* grey 77: even white misses 4.5, black passes */
});
test('lower opacity widens the failing band', () => {
  const full = c.contrastRegion(30, '#16161a', 1, 4.5, 11), half = c.contrastRegion(30, '#16161a', 0.5, 4.5, 11);
  full.top.forEach((v, i) => assert.ok(half.top[i] >= v - 1e-6));
});
test('the band and its edge become SVG paths in the box', () => {
  const p = c.contrastPaths(c.contrastRegion(0, '#16161a', 1, 4.5, 9), 200, 200);
  assert.ok(/^M0\.00 /.test(p.band) && p.band.endsWith('Z'));
  assert.ok(/^M/.test(p.edge));
  /* nothing fails: no band, no edge */
  const none = c.contrastPaths({n:3, top:[0, 0, 0], bottom:[0, 0, 0]}, 200, 200);
  assert.deepEqual(plain(none), {band:'', edge:''});
});
test('words on the canvas are black or white, whichever reads, and keep 4.5:1', () => {
  assert.equal(c.stageInk('#16161a').ink, '#ffffff');
  assert.equal(c.stageInk('#dadada').ink, '#000000');
  assert.equal(c.stageInk('#e53b83').ink, '#000000');
  ['#000000','#ffffff','#16161a','#dadada','#e53b83','#777777','#808080','#2f7cf6','#ff0000'].forEach(bgHex => {
    const s = c.stageInk(bgHex), bg = c.hexToRgb(bgHex), ink = c.hexToRgb(s.ink);
    assert.ok(c.contrastRatio(c.blendOver(ink, s.soft, bg), bg) >= 4.5, bgHex + ' quiet text');
    assert.ok(c.contrastRatio(ink, c.blendOver(ink, s.fill, bg)) >= 4.5, bgHex + ' button text');
  });
});
