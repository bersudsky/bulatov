/* Colour arithmetic of the colour picker: hex, RGB, HSV, HSL, opacity, WCAG contrast and the contrast
   boundary drawn in the saturation and brightness square. Pure. */
"use strict";

function clampNum(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
/* '#rrggbb' or '#rgb', with or without #; null when it is not a colour */
function hexToRgb(hex){
  var s = String(hex === undefined || hex === null ? '' : hex).trim().replace(/^#/, '').toLowerCase();
  if(/^[0-9a-f]{3}$/.test(s)) s = s.replace(/./g, '$&$&');
  if(!/^[0-9a-f]{6}$/.test(s)) return null;
  var n = parseInt(s, 16);
  return {r:n >> 16, g:(n >> 8) & 255, b:n & 255};
}
function rgbToHex(c){
  function two(v){ var x = Math.round(clampNum(v, 0, 255)).toString(16); return x.length < 2 ? '0' + x : x; }
  return '#' + two(c.r) + two(c.g) + two(c.b);
}
/* h in degrees 0..360, s and v 0..1 */
function rgbToHsv(c){
  var r = c.r/255, g = c.g/255, b = c.b/255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
  if(d){
    if(mx === r) h = ((g - b)/d) % 6;
    else if(mx === g) h = (b - r)/d + 2;
    else h = (r - g)/d + 4;
    h *= 60; if(h < 0) h += 360;
  }
  return {h:h, s:mx ? d/mx : 0, v:mx};
}
function hsvToRgb(hsv){
  var h = ((hsv.h % 360) + 360) % 360 / 60, s = clampNum(hsv.s, 0, 1), v = clampNum(hsv.v, 0, 1);
  var c = v*s, x = c*(1 - Math.abs(h % 2 - 1)), m = v - c, p;
  if(h < 1) p = [c, x, 0]; else if(h < 2) p = [x, c, 0]; else if(h < 3) p = [0, c, x];
  else if(h < 4) p = [0, x, c]; else if(h < 5) p = [x, 0, c]; else p = [c, 0, x];
  return {r:Math.round((p[0]+m)*255), g:Math.round((p[1]+m)*255), b:Math.round((p[2]+m)*255)};
}
/* h in degrees, s and l in percent */
function rgbToHsl(c){
  var r = c.r/255, g = c.g/255, b = c.b/255;
  var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn)/2, d = mx - mn;
  var s = d ? d/(1 - Math.abs(2*l - 1)) : 0;
  return {h:rgbToHsv(c).h, s:s*100, l:l*100};
}
function hslToRgb(hsl){
  var s = clampNum(hsl.s, 0, 100)/100, l = clampNum(hsl.l, 0, 100)/100;
  var v = l + s*Math.min(l, 1 - l);
  return hsvToRgb({h:hsl.h, s:v ? 2*(1 - l/v) : 0, v:v});
}
/* the picker keeps its hue (and saturation) where a colour does not carry them: grey and black */
function hsvFromHex(hex, keep){
  var c = hexToRgb(hex); if(!c) return null;
  var o = rgbToHsv(c);
  if(keep && (o.s === 0 || o.v === 0)) o.h = keep.h;
  if(keep && o.v === 0) o.s = keep.s;
  return o;
}

/* ---------- opacity ---------- */
/* stored as a fraction 0..1 with two decimals: whole percent */
function opacityOf(x){ return typeof x === 'number' && isFinite(x) ? clampNum(Math.round(x*100)/100, 0, 1) : 1; }
/* typed percent: '50', '50%', ' 50.4 '; null when it is not a number */
function parsePercent(str){
  var v = parseFloat(String(str).replace(',', '.'));
  return isNaN(v) ? null : clampNum(Math.round(v), 0, 100);
}
function cssRgba(hex, alpha){
  var c = hexToRgb(hex) || {r:0, g:0, b:0};
  return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + opacityOf(alpha) + ')';
}

/* ---------- fields of the picker ---------- */
var COLOR_FORMATS = ['hex', 'rgb', 'hsl'];
/* what the format's inputs show: one hex string without #, or three whole numbers */
function colorFields(hex, format){
  var c = hexToRgb(hex); if(!c) return null;
  if(format === 'rgb') return [c.r, c.g, c.b];
  if(format === 'hsl'){ var o = rgbToHsl(c); return [Math.round(o.h) % 360, Math.round(o.s), Math.round(o.l)]; }
  return [rgbToHex(c).slice(1).toUpperCase()];
}
/* what was typed back to '#rrggbb'; numbers are clamped to their range, null when one is not a number */
function parseColorFields(values, format){
  if(format === 'hex') return hexToRgb(values[0]) ? rgbToHex(hexToRgb(values[0])) : null;
  var n = values.map(function(v){ return parseFloat(String(v).replace(',', '.')); });
  if(n.length !== 3 || n.some(isNaN)) return null;
  if(format === 'rgb') return rgbToHex({r:n[0], g:n[1], b:n[2]});
  if(format === 'hsl') return rgbToHex(hslToRgb({h:((n[0] % 360) + 360) % 360, s:n[1], l:n[2]}));
  return null;
}

/* ---------- contrast ---------- */
function channelLin(v){ v /= 255; return v <= 0.03928 ? v/12.92 : Math.pow((v + 0.055)/1.055, 2.4); }
/* WCAG relative luminance of {r,g,b} */
function luminance(c){ return 0.2126*channelLin(c.r) + 0.7152*channelLin(c.g) + 0.0722*channelLin(c.b); }
function contrastRatio(a, b){
  var x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05)/(Math.min(x, y) + 0.05);
}
/* a colour at an opacity as it is seen over the background */
function blendOver(c, alpha, bg){
  var a = opacityOf(alpha);
  return {r:c.r*a + bg.r*(1 - a), g:c.g*a + bg.g*(1 - a), b:c.b*a + bg.b*(1 - a)};
}
/* words lying straight on a colour: black or white, whichever reads better there; soft, the least
   opacity (from 0.6) at which quiet text still has 4.5:1; fill, the strongest tint of the ink (up to
   0.1) under which the ink itself still has it */
function stageInk(bgHex){
  var bg = hexToRgb(bgHex) || {r:0, g:0, b:0};
  var black = {r:0, g:0, b:0}, white = {r:255, g:255, b:255};
  var ink = contrastRatio(black, bg) >= contrastRatio(white, bg) ? black : white;
  var soft = 0.6, fill = 0.1;
  while(soft < 1 && contrastRatio(blendOver(ink, soft, bg), bg) < 4.5) soft = opacityOf(soft + 0.01);
  while(fill > 0 && contrastRatio(ink, blendOver(ink, fill, bg)) < 4.5) fill = opacityOf(fill - 0.01);
  return {ink:rgbToHex(ink), soft:soft, fill:fill};
}
/* Colours of one hue that miss the ratio against the background form a band in the square: for each
   saturation s (n samples, 0..1) the brightness v between bottom[i] and top[i] fails. Luminance grows
   with v, so each edge is found by halving. An empty column has bottom >= top */
function contrastRegion(hue, bgHex, alpha, ratio, n){
  var bg = hexToRgb(bgHex) || {r:0, g:0, b:0}, Lb = luminance(bg);
  var dark = (Lb + 0.05)/ratio - 0.05, light = ratio*(Lb + 0.05) - 0.05;
  n = n || 33;
  var top = [], bottom = [];
  function lum(s, v){
    var c = hsvExact(hue, s, v);
    return luminance(blendOver(c, alpha, bg));
  }
  /* smallest v whose luminance is at least L (1 when none) */
  function rise(s, L){
    if(lum(s, 0) >= L) return 0;
    if(lum(s, 1) < L) return 1;
    var lo = 0, hi = 1;
    for(var k = 0; k < 24; k++){ var m = (lo + hi)/2; if(lum(s, m) >= L) hi = m; else lo = m; }
    return hi;
  }
  for(var i = 0; i < n; i++){
    var s = n > 1 ? i/(n - 1) : 0;
    bottom.push(dark <= 0 ? 0 : rise(s, dark));
    /* the largest v with luminance at most light */
    top.push(light >= 1 ? 1 : (lum(s, 0) > light ? 0 : rise(s, light)));
  }
  return {top:top, bottom:bottom, n:n};
}
/* hsvToRgb without rounding, for the boundary */
function hsvExact(h, s, v){
  h = ((h % 360) + 360) % 360 / 60;
  var c = v*s, x = c*(1 - Math.abs(h % 2 - 1)), m = v - c, p;
  if(h < 1) p = [c, x, 0]; else if(h < 2) p = [x, c, 0]; else if(h < 3) p = [0, c, x];
  else if(h < 4) p = [0, x, c]; else if(h < 5) p = [x, 0, c]; else p = [c, 0, x];
  return {r:(p[0]+m)*255, g:(p[1]+m)*255, b:(p[2]+m)*255};
}
/* the region as SVG in a w by h box (s to the right, v up): the band to dot, and the edges that lie
   inside the square (an edge pressed against the top or bottom is the square's own edge) */
function contrastPaths(region, w, h){
  var n = region.n, i, band = [], edges = [];
  function X(k){ return (n > 1 ? k/(n - 1) : 0)*w; }
  function Y(v){ return (1 - v)*h; }
  function f(x){ return x.toFixed(2); }
  var open = false;
  for(i = 0; i < n; i++) if(region.top[i] > region.bottom[i]) open = true;
  if(open){
    for(i = 0; i < n; i++) band.push((i ? 'L' : 'M') + f(X(i)) + ' ' + f(Y(Math.max(region.top[i], region.bottom[i]))));
    for(i = n - 1; i >= 0; i--) band.push('L' + f(X(i)) + ' ' + f(Y(region.bottom[i])));
    band.push('Z');
  }
  [region.top, region.bottom].forEach(function(vs){
    function inside(k){ return k >= 0 && k < n && vs[k] > 0.0005 && vs[k] < 0.9995 && region.top[k] > region.bottom[k]; }
    var run = '';
    for(var k = 0; k < n; k++){
      /* a point next to one inside is kept too, so the edge reaches the side of the square */
      if(inside(k) || inside(k - 1) || inside(k + 1)){ run += (run ? 'L' : 'M') + f(X(k)) + ' ' + f(Y(vs[k])); }
      else if(run){ edges.push(run); run = ''; }
    }
    if(run) edges.push(run);
  });
  return {band:band.join(''), edge:edges.join('')};
}
