const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const css = f => fs.readFileSync(path.join(root, 'css', f), 'utf8');
const tokens = {};
(css('tokens.css').match(/--[a-z0-9-]+\s*:\s*[^;]+;/g) || []).forEach(d => {
  const m = d.match(/^(--[a-z0-9-]+)\s*:\s*([^;]+);/); tokens[m[1]] = m[2].trim();
});

const EXPECTED = {
  '--text':'#ECECEE', '--text-2':'#B4B4BA', '--text-3':'#8B8B92', '--on-accent':'#FFFFFF',
  '--accent':'#2F7CF6', '--accent-text':'#6EA8FF', '--danger':'#F2555A',
  '--icon-strong':'#ECECEE', '--icon-accent':'#6EA8FF',
  '--bg-panel':'#1B1B1D', '--bg-field':'rgba(255,255,255,.06)', '--bg-hover':'rgba(255,255,255,.09)',
  '--bg-selected':'rgba(255,255,255,.12)', '--bg-raised':'#1B1B1D',
  '--border':'rgba(255,255,255,.08)', '--border-strong':'rgba(255,255,255,.16)',
  '--handle-fill':'#FFFFFF', '--handle':'#0A66FF', '--box':'#5B9BFF', '--guide':'#E0218A', '--label-bg':'#0A66FF',
  '--icon-size':'16px', '--icon-nav':'18px', '--control':'24px', '--row':'28px', '--pitch':'32px', '--bar':'40px', '--panel-w':'280px',
  '--r1':'4px', '--r2':'6px', '--r3':'8px', '--r4':'12px',
  '--s1':'4px', '--s2':'8px', '--s3':'12px', '--s4':'16px', '--s5':'24px'
};
test('tokens.css defines every token with the spec value', () => {
  Object.keys(EXPECTED).forEach(k => assert.equal(tokens[k] && tokens[k].toUpperCase(), EXPECTED[k].toUpperCase(), k));
});
test('no raw colour outside tokens.css', () => {
  fs.readdirSync(path.join(root, 'css')).filter(f => f !== 'tokens.css').forEach(f => {
    assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css(f)), false, f);
  });
});
test('no stylesheet uses a legacy variable name', () => {
  fs.readdirSync(path.join(root, 'css')).forEach(f => {
    assert.equal(/var\(--(panel|chip|chip-hover|line|ink|ink-soft|mono|r|fsz)[,)]/.test(css(f)), false, f);
  });
  assert.equal(/--(panel|chip|chip-hover|line|ink|ink-soft|mono|r|fsz)\s*:/.test(css('base.css')), false, 'aliases in base.css');
});

/* WCAG relative luminance of #rrggbb */
function lum(hex){
  const c = [1,3,5].map(i => parseInt(hex.slice(i, i+2), 16)/255)
    .map(v => v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4));
  return 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2];
}
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y)+0.05)/(Math.min(x, y)+0.05); };
test('text tokens reach 4.5:1 on the panel', () => {
  ['--text','--text-2','--text-3','--accent-text','--danger','--icon'].forEach(k =>
    assert.ok(ratio(tokens[k], tokens['--bg-panel']) >= 4.5, k+' '+ratio(tokens[k], tokens['--bg-panel']).toFixed(2)));
});
test('the elevation ring is half a pixel', () => {
  assert.ok(/^0 0 0 \.5px /.test(tokens['--ring']), tokens['--ring']);
});
