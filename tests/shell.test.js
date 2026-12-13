const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const {load} = require('./load');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = f => fs.readFileSync(path.join(root, 'css', f), 'utf8');

test('index.html has a left panel with two tabs and an inspector with an Export button', () => {
  assert.equal(html.includes('id="inspExport"'), false);
  ['leftPanel','tabs','tabLayers','tabStates','inspector','inspBar','inspBody','inspFoot','btnExport','exportPop'].forEach(id =>
    assert.ok(html.includes('id="'+id+'"'), id));
  assert.equal(/data-tab="fonts"|>Fonts</.test(html.split('<main')[0]), false);
  assert.ok(html.indexOf('id="leftPanel"') < html.indexOf('<main class="stage"'));
  assert.ok(html.indexOf('<main class="stage"') < html.indexOf('id="inspector"'));
});
test('Export sits full width in a footer below the scrolling inspector body; the header keeps only the title', () => {
  const at = html.indexOf('id="inspector"'), aside = html.slice(at, html.indexOf('</aside>', at));
  const head = aside.slice(aside.indexOf('class="bar insphead"'), aside.indexOf('id="inspBody"'));
  assert.ok(head.includes('id="inspBar"'));
  assert.equal(head.includes('btnExport'), false, 'no Export in the header');
  const foot = aside.slice(aside.indexOf('id="inspFoot"'));
  assert.ok(aside.indexOf('id="inspBody"') < aside.indexOf('id="inspFoot"'), 'footer comes after the body');
  assert.ok(/<button[^>]*class="btn full"[^>]*id="btnExport"/.test(foot), 'full-width Export button in the footer');
  assert.ok(foot.includes('id="exportPop"'), 'popover lives in the footer');
  const p = css('panel.css');
  assert.ok(/\.inspfoot\s*\{[^}]*flex:\s*0 0/.test(p), 'footer does not shrink or scroll with the body');
  const pop = p.match(/\.exportpop\s*\{([^}]*)\}/)[1];
  assert.ok(/bottom:/.test(pop) && !/top:/.test(pop), 'popover opens upward');
  assert.ok(/max-height:/.test(pop) && /overflow-y:\s*auto/.test(pop), 'popover stays inside a short panel');
  assert.ok(/max-width:/.test(pop), 'popover stays inside a narrow panel');
  assert.ok(/\.panel\.inspector\s*\{[^}]*position:\s*relative/.test(p), 'popover is placed against the panel');
});
test('both panels take their width from --panel-w', () => {
  assert.ok(/\.panel\s*\{[^}]*width:\s*var\(--panel-w\)/.test(css('panel.css')));
  assert.equal(/344px/.test(css('panel.css')), false);
});
test('setTab shows one tab body and hides the other', () => {
  const c = load(['js/tabs.js']);
  const el = id => c.document.getElementById(id);
  c.setTab('states');
  assert.equal(c.currentTab(), 'states');
  assert.equal(el('tabStates').hidden, false);
  assert.equal(el('tabLayers').hidden, true);
  c.setTab('layers');
  assert.equal(el('tabStates').hidden, true);
});
test('setTab ignores a tab that does not exist', () => {
  const c = load(['js/tabs.js']);
  c.setTab('fonts');
  assert.equal(c.currentTab(), 'layers');
});

const allCss = () => fs.readdirSync(path.join(root, 'css')).map(f => [f, css(f)]);
test('Inter comes from jsDelivr and leads the interface font stack', () => {
  assert.ok(/<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net\/npm\/@fontsource-variable\/inter@[0-9.]+\/index\.css">/.test(html));
  assert.ok(/--ui:\s*"Inter Variable"/.test(css('base.css')));
});
test('no stylesheet sets font-weight other than 400 or 500', () => {
  allCss().forEach(([f, s]) => [...s.matchAll(/font-weight:\s*([^;}\s]+)/g)].forEach(m =>
    assert.ok(m[1] === '400' || m[1] === '500', f+': '+m[0])));
});
test('no text-transform:uppercase and no tracked caps in the stylesheets', () => {
  allCss().forEach(([f, s]) => {
    assert.equal(/text-transform:\s*uppercase/.test(s), false, f);
    assert.equal(/letter-spacing:\s*\.[0-9]+em/.test(s), false, f);
  });
});
test('number inputs use tabular figures', () => {
  assert.ok(/\.num[^{]*\{[^}]*font-variant-numeric:\s*tabular-nums/.test(allCss().map(x => x[1]).join('\n')));
});
test('section titles are sentence case in index.html', () => {
  const titles = [...html.matchAll(/<h2[^>]*>([^<]+)</g)].map(m => m[1].trim());
  assert.ok(titles.length > 5);
  titles.forEach(t => assert.ok(/^[A-Z][a-z ]+$/.test(t), t));
});
test('no all-caps words in the interface text of index.html', () => {
  const body = html.split('<!-- icons:end -->')[1].replace(/<[^>]+>/g, ' ');
  const caps = (body.match(/\b[A-Z]{3,}\b/g) || []).filter(w => !['SVG','PNG','OFL','UFL','RGB','HSL'].includes(w));
  assert.deepEqual(caps, []);
});

const allJs = () => fs.readdirSync(path.join(root, 'js')).map(f => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
test('no .lchip, .adv, .seg.mini or 40px rows in markup, scripts or stylesheets', () => {
  const src = html + allJs() + allCss().map(x => x[1]).join('\n');
  ['lchip', 'class="adv"', '<details', 'seg mini', '.seg.mini', '.adv{', '.adv >', 'gprow', 'height:40px'].forEach(w =>
    assert.equal(src.includes(w), false, w));
});
test('every .num input has a title or its label has one', () => {
  const nums = [...html.matchAll(/<input[^>]*class="num"[^>]*>/g)];
  assert.ok(nums.length >= 7);
  nums.forEach(m => {
    if(/title="/.test(m[0])) return;
    const label = html.lastIndexOf('<label', m.index), close = html.lastIndexOf('</label>', m.index);
    assert.ok(label > close && /title="[^"]+"/.test(html.slice(label, html.indexOf('>', label))), m[0]);
  });
  const axis = fs.readFileSync(path.join(root, 'js/field-fonts.js'), 'utf8');
  assert.ok(/<label class="ctl[^"]*" title=/.test(axis));
});
test('the text alignment uses the Lucide align icons, the block alignment its own block icons', () => {
  [['fAlign', 'align'], ['blockAlign', 'block']].forEach(([id, set]) => {
    const at = html.indexOf('id="'+id+'"'), seg = html.slice(at, html.indexOf('</span>', at));
    ['left', 'center', 'right'].forEach(a => assert.ok(seg.includes('#i-'+set+'-'+a), id+' '+a));
    assert.equal(/<i class/.test(seg), false, id);
  });
});
test('sections are .sect with a .sect-h title row', () => {
  const sects = (html.match(/<div class="sect"/g) || []).length;
  assert.ok(sects >= 8);
  assert.equal(html.includes('class="group"'), false);
  assert.equal((html.match(/<h2 class="sect-h">/g) || []).length, (html.match(/<h2/g) || []).length);
});
test('one row class for list rows: layers, states and the font menu', () => {
  const js = allJs();
  assert.ok(/class="row lyr/.test(js) || /'row lyr/.test(js), 'layers');
  assert.ok(/className\s*=\s*'row prow/.test(js), 'states');
  assert.ok(/class="row fm-row/.test(js), 'font menu');
  assert.ok(/\.row\s*\{[^}]*height:\s*var\(--row\)/.test(css('controls.css')));
});
test('every element a script asks for by a fixed id is in index.html', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const missing = [];
  fs.readdirSync(path.join(root, 'js')).forEach(f => {
    const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
    [...src.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)].forEach(m => { if(!ids.has(m[1])) missing.push(f + ': ' + m[1]); });
  });
  assert.deepEqual(missing, []);
});
