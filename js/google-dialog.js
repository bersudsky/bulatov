/* Google Fonts dialog: search, category and Cyrillic filters, the list, and Add. */
"use strict";

/* ---------- окно Google Fonts ---------- */
var gfDlg = document.getElementById('gfDlg');
var gfSearch = document.getElementById('gfSearch'), gfCat = document.getElementById('gfCat');
var gfCyr = document.getElementById('gfCyr'), gfListEl = document.getElementById('gfList');
var gfCount = document.getElementById('gfCount'), gfMsg = document.getElementById('gfMsg');
var gfText = document.getElementById('gfText');
var gfShown = 60;                  /* строк на экране; «Show more» добавляет ещё */

function gfSay(text){ gfMsg.textContent = text; gfMsg.hidden = !text; }
function gfRenderList(){
  if(!GF) return;
  var all = gfFilter(GF.fonts, {query:gfSearch.value, cat:+gfCat.value, cyrillic:gfCyr.checked});
  var part = all.slice(0, gfShown);
  gfListEl.innerHTML = part.length ?
    gfRowsHTML(part, {cats:GF.cats, state:GF_STATE, armed:GF_ARMED, sample:gfText.value}) +
      (all.length > gfShown ? '<button type="button" class="btn ghost full" id="gfMore">Show more ('+(all.length-gfShown)+')</button>' : '') :
    '<div class="hint">No families match.</div>';
  gfCount.textContent = plural(all.length, 'family', 'families');
  gfWatchRows();
}
/* новый текст меняет только образцы: список и прокрутка остаются на месте */
function gfApplySample(){
  if(!GF) return;
  [].forEach.call(gfListEl.querySelectorAll('.gfrow'), function(row){
    var font = GF.fonts.filter(function(f){ return f.n === row.dataset.fname; })[0];
    if(!font) return;
    var el = row.querySelector('.gfn');
    el.textContent = gfSample(font, gfText.value);
    el.classList.toggle('nocyr', gfMissing(font, gfText.value));
  });
}
gfText.addEventListener('input', gfApplySample);
/* кегль образцов: пока число набирают и оно вне границ, строки не трогаем; на change приводим к границам */
var gfSizeEl = document.getElementById('gfSize'), gfSizePx = 20;
gfSizeEl.addEventListener('input', function(){
  var v = parseFloat(gfSizeEl.value);
  if(v >= 12 && v <= 96){ gfSizePx = v; gfListEl.style.setProperty('--gf-size', v+'px'); }
});
gfSizeEl.addEventListener('change', function(){
  var v = parseFloat(gfSizeEl.value);
  gfSizeEl.value = isNaN(v) ? gfSizePx : Math.min(96, Math.max(12, v));
  gfSizeEl.dispatchEvent(new Event('input'));
});
/* образец просим, когда строка попала на экран */
var gfObserver = null;
function gfWatchRows(){
  if(gfObserver) gfObserver.disconnect();
  var rows = [].slice.call(gfListEl.querySelectorAll('.gfrow'));
  function show(row){
    var font = GF.fonts.filter(function(f){ return f.n === row.dataset.fname; })[0];
    if(font) gfPreview(font);
  }
  if(typeof IntersectionObserver === 'undefined'){ rows.slice(0, 20).forEach(show); return; }
  gfObserver = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){ show(e.target); gfObserver.unobserve(e.target); }
    });
  }, {root:gfListEl, rootMargin:'120px'});
  rows.forEach(function(r){ gfObserver.observe(r); });
}
function gfOpen(){
  gfDlg.showModal();
  if(GF){ gfRenderList(); return; }
  gfSay('Loading the list…');
  gfLoad().then(function(d){
    gfCat.innerHTML = '<option value="-1">All categories</option>' +
      d.cats.map(function(c, i){ return '<option value="'+i+'">'+escHtml(c)+'</option>'; }).join('');
    gfSay('');
    gfRenderList();
  }, function(){
    gfSay(location.protocol === 'file:' ?
      'Google Fonts needs the site opened from the web, not from a file.' : 'Can’t load the Google Fonts list. Check your connection and try again.');
  });
}
document.getElementById('gfClose').addEventListener('click', function(){ gfDlg.close(); });
[gfSearch, gfCat, gfCyr].forEach(function(el){
  el.addEventListener(el === gfSearch ? 'input' : 'change', function(){ gfShown = 60; gfRenderList(); });
});
gfListEl.addEventListener('click', function(ev){
  var b = ev.target.closest('button');
  if(!b) return;
  if(b.id === 'gfMore'){ gfShown += 60; gfRenderList(); return; }
  if(!b.dataset.name || b.disabled) return;
  var font = GF.fonts.filter(function(f){ return f.n === b.dataset.name; })[0];
  if(font) gfPress(font);
});
