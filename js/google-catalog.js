/* Google Fonts: the bundled catalog, filtering, file URLs, downloading a family into the library. */
"use strict";

/* ---------- каталог Google Fonts ---------- */
/* Каталог собирает tools/build-google-catalog.py: семейства с папкой, файлами, размером и
   закреплённым коммитом репозитория google/fonts. Файлы берутся с jsDelivr по этому коммиту */
var GF = null;
var GF_BIG = 8e6;                 /* больше — сначала переспросить */
var GF_STATE = {};                /* имя -> {status:'adding'|'error', text} */
var GF_ARMED = null, gfArmTimer = null;

function gfLoad(){
  if(GF) return Promise.resolve(GF);
  return fetch('data/google-fonts.json').then(function(r){
    if(!r.ok) throw new Error('status '+r.status);
    return r.json();
  }).then(function(d){ GF = d; return d; });
}
/* список сохраняет порядок каталога — по популярности */
function gfFilter(fonts, f){
  var q = String(f.query||'').trim().toLowerCase();
  return fonts.filter(function(x){
    return (!q || x.n.toLowerCase().indexOf(q) >= 0) &&
           (f.cat === undefined || f.cat < 0 || x.c === f.cat) &&
           (!f.cyrillic || x.s.indexOf('cyrillic') >= 0);
  });
}
function gfUrl(sha, dir, file){
  return 'https://cdn.jsdelivr.net/gh/google/fonts@'+sha+'/'+dir+'/'+encodeURIComponent(file);
}
/* все файлы семейства: вместе или никак — полсемейства в библиотеке только путает */
function gfDownload(font){
  var files = [];
  return font.f.reduce(function(chain, name){
    return chain.then(function(){
      return fetch(gfUrl(GF.sha, font.d, name)).then(function(r){
        if(!r.ok) throw new Error('Can’t download '+name+' (status '+r.status+').');
        return r.arrayBuffer();
      }, function(){
        throw new Error('Can’t reach the font server. Check your connection.');
      }).then(function(buf){ files.push(new File([buf], name)); });
    });
  }, Promise.resolve()).then(function(){ return files; });
}
function gfAdd(font){
  return gfDownload(font).then(function(files){
    return addFontFiles(files, {});
  }).then(function(r){
    if(r.failed.length) throw new Error('Can’t read '+r.failed.join(', ')+'.');
    return r;
  });
}
function gfRender(){ gfRenderList(); }
/* большое семейство просит второго нажатия; результат — что произошло */
function gfPress(font){
  clearTimeout(gfArmTimer);
  if(font.z > GF_BIG && GF_ARMED !== font.n){
    GF_ARMED = font.n;
    gfArmTimer = setTimeout(function(){ GF_ARMED = null; gfRender(); }, 3000);
    gfRender();
    return 'armed';
  }
  GF_ARMED = null;
  GF_STATE[font.n] = {status:'adding'};
  gfRender();
  gfAdd(font).then(function(){ delete GF_STATE[font.n]; }, function(e){
    GF_STATE[font.n] = {status:'error', text:e.message};
  }).then(gfRender);
  return 'adding';
}

/* ---------- превью ---------- */
/* Строка показывает набранный пользователем текст, а пока поле пустое, имя семейства — тем самым
   шрифтом. Семейство просим целиком: Google режет его на файлы по unicode-range, и браузер сам берёт
   только те, чьи буквы на экране. Набранный текст никуда не уходит. Берётся лишь для строк на экране */
var GF_PREVIEWED = {};
function gfSample(f, text){ return String(text||'').trim() ? String(text) : f.n; }
/* кириллица у семейства без неё рисуется запасным шрифтом: такой образец приглушаем */
function gfMissing(f, text){ return /[\u0400-\u04FF]/.test(String(text||'')) && f.s.indexOf('cyrillic') < 0; }
function gfPreviewUrl(f){
  return 'https://fonts.googleapis.com/css2?family='+encodeURIComponent(f.n).replace(/%20/g, '+')+'&display=swap';
}
function gfPreview(f){
  if(GF_PREVIEWED[f.n]) return false;
  GF_PREVIEWED[f.n] = 1;
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = gfPreviewUrl(f);
  document.head.appendChild(link);
  return true;
}

/* ---------- строки списка ---------- */
function gfRowsHTML(list, ctx){
  var have = {};
  LIB.forEach(function(m){ have[familyKey(m.family)] = 1; });
  return list.map(function(f){
    var st = ctx.state[f.n], armed = ctx.armed === f.n;
    var meta = [ctx.cats[f.c], f.v ? 'variable' : plural(f.f.length, 'style', 'styles'),
                f.s.indexOf('cyrillic') >= 0 ? 'Cyrillic' : null, kb(f.z)].filter(Boolean).join(', ');
    var action;
    if(have[familyKey(f.n)]) action = '<span class="gfdone">In library</span>';
    else if(st && st.status === 'adding')
      action = '<button type="button" class="lrm gfadd" data-name="'+escHtml(f.n)+'" disabled>Adding</button>';
    else action = '<button type="button" class="lrm gfadd'+(armed ? ' armed' : '')+'" data-name="'+escHtml(f.n)+'">'+
      (armed ? 'Add '+kb(f.z)+'?' : (st ? 'Retry' : 'Add'))+'</button>';
    var face = 'style="font-family:&quot;'+escHtml(f.n)+'&quot;,var(--ui)"';
    var miss = gfMissing(f, ctx.sample) ? ' nocyr' : '';
    return '<div class="lrow gfrow" data-fname="'+escHtml(f.n)+'"><span class="lname"><span class="gfn'+miss+'" '+face+'>'+escHtml(gfSample(f, ctx.sample))+'</span></span><span class="lnote hint">'+meta+'</span>'+action+
      (st && st.status === 'error' ? '<div class="hint lfont-err gferr">'+escHtml(st.text)+'</div>' : '')+'</div>';
  }).join('');
}
