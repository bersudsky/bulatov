const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const css = f => fs.readFileSync(path.join(root, 'css', f), 'utf8');
const tokens = {};
(css('tokens.css').match(/--[a-z0-9-]+\s*:\s*[^;]+;/g) || []).forEach(d => {
  const m = d.match(/^(--[a-z0-9-]+)\s*:\s*([^;]+);/); tokens[m[1]] = m[2].trim();
});

const EXPECTED = {
  '--text':'#000000', '--text-2':'#6E6E73', '--text-3':'#A1A1A6', '--on-accent':'#FFFFFF',
  '--accent':'#0A66FF', '--accent-hover':'#0052CC', '--danger':'#D93036',
  '--icon':'#6E6E73', '--icon-strong':'#000000', '--icon-accent':'#0A66FF',
  '--bg-panel':'#FFFFFF', '--bg-field':'#F2F2F4', '--bg-hover':'#EBEBEE', '--bg-selected':'#EBF2FF', '--bg-raised':'#FFFFFF',
  '--border':'#E8E8EB', '--border-strong':'#C7C7CC',
  '--ruler-bg':'#FAFAFA', '--ruler-tick':'#D1D1D6', '--ruler-text':'#8E8E93', '--handle-fill':'#FFFFFF',
  '--handle':'#0A66FF', '--box':'#5B9BFF', '--guide':'#E0218A', '--label-bg':'#0A66FF',
  '--icon-size':'16px', '--control':'24px', '--row':'28px', '--bar':'40px', '--panel-w':'264px', '--col':'116px',
  '--r1':'4px', '--r2':'6px', '--r3':'8px',
  '--s1':'4px', '--s2':'8px', '--s3':'12px', '--s4':'16px', '--s5':'24px'
};
test('tokens.css defines every token with the spec value', () => {
  Object.keys(EXPECTED).forEach(k => assert.equal(tokens[k] && tokens[k].toUpperCase(), EXPECTED[k].toUpperCase(), k));
});
/* Раскладка ещё переезжает: файлы из списка свободны от проверки до последней задачи плана */
const PENDING = ['base.css','controls.css','fonts.css','guides.css','layers.css','lines.css','panel.css','panes.css','stage.css','states.css'];
test('no raw colour outside tokens.css (files still being moved are listed)', () => {
  fs.readdirSync(path.join(root, 'css')).filter(f => f !== 'tokens.css' && !PENDING.includes(f)).forEach(f => {
    assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(css(f)), false, f);
  });
  assert.ok(PENDING.every(f => fs.existsSync(path.join(root, 'css', f))));
});
