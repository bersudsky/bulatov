/* SVG and PNG export. */
"use strict";

/* ---------- экспорт ---------- */
/* что уходит в файл: выделенные видимые слои, а без выделения все видимые. От заднего к переднему */
function exportUids(){
  var picked = selectedUids();
  return visibleLayers().map(function(r){ return r.uid; }).filter(function(uid){
    return !picked.length || picked.indexOf(uid) >= 0;
  });
}
/* каждый слой своим контуром и цветом, участник изогнутого блока — уже изогнутым */
function svgString(scale, uids){
  scale = scale||1;
  uids = uids || exportUids();
  var all = visibleShapes();
  settleBends(all);                          /* рамки блоков — по всем участникам, не только взятым */
  var shapes = all.filter(function(s){ return uids.indexOf(s.uid) >= 0; }); if(!shapes.length) return '';
  /* контуры для файла плотнее холстовых */
  shapes = shapes.map(function(s){
    return withLayer(s.uid, function(){
      /* внутри withLayer выбран уже этот слой, а geo ещё от прежнего: считать всегда */
      recompute();
      var o = layerOutline(40);
      var fine = {uid:s.uid, ink:s.ink, frame:s.frame, subs:o.subs, warped:o.warped};
      var over = bendOver(s.uid);
      if(over) return bendShape(fine, over.block, over.box);
      fine.d = curveFrom(o.subs, o.warped, Math.max(geo.bb.h*0.0012, 0.005));
      return fine;
    });
  });
  /* рамка изогнутого блока, взятого целиком, — его огибающая, а не одни буквы */
  function whole(id){
    return all.every(function(s){ return blockOf(s.uid) !== id || uids.indexOf(s.uid) >= 0; });
  }
  var b = !S.expFrame ? null : unionRect(shapes.map(function(s){
    var over = bendOver(s.uid);
    return over && whole(over.block.id) ? bendBounds(over.block, over.box) : s.frame;
  }));
  if(!b){
    var minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
    shapes.forEach(function(s){ s.warped.forEach(function(sp){ sp.forEach(function(p){
      if(p[0]<minX)minX=p[0]; if(p[0]>maxX)maxX=p[0];
      if(p[1]<minY)minY=p[1]; if(p[1]>maxY)maxY=p[1];
    });});});
    var pad = 2;
    b = {x:minX-pad, y:minY-pad, w:(maxX-minX)+pad*2, h:(maxY-minY)+pad*2};
  }
  var paths = shapes.map(function(s){
    var op = layerOpacity(s.uid);
    return '  <path d="'+s.d+'" fill="'+s.ink+'"'+(op < 1 ? ' fill-opacity="'+op+'"' : '')+' fill-rule="nonzero"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" overflow="visible" width="'+(b.w*scale).toFixed(0)+'" height="'+(b.h*scale).toFixed(0)+
         '" viewBox="'+b.x.toFixed(2)+' '+b.y.toFixed(2)+' '+b.w.toFixed(2)+' '+b.h.toFixed(2)+'">\n'+paths.join('\n')+'\n</svg>';
}
function download(blob, name){
  var url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; document.body.appendChild(a); a.click();
  setTimeout(function(){URL.revokeObjectURL(url); a.remove();},400);
}
function baseName(){
  var uid = exportUids()[0] || S.layer;
  var lines = uid === S.layer ? S.lines : layerRecord(uid).lines;
  return ((lines&&lines[0]&&lines[0].text)||'text').slice(0,24).replace(/[^\wА-Яа-яЁё-]+/g,'_') || 'warp';
}

/* what an export takes, in words: the selection (a block by its name) or every visible layer */
function exportScopeLabel(){
  var ids = selected();
  if(!ids.length) return 'All visible layers';
  if(ids.length === 1 && blockById(ids[0])) return 'Selection: ' + blockLabel(ids[0]);
  var n = exportUids().length;
  return 'Selection: ' + n + (n === 1 ? ' layer' : ' layers');
}
function syncExportButtons(){
  document.getElementById('expScope').textContent = exportScopeLabel();
  var none = !exportUids().length;
  ['exSvg', 'exPng', 'exCopy'].forEach(function(id){ document.getElementById(id).disabled = none; });
}
function exportSvg(){
  var s = exportUids().length ? svgString() : '';
  if(s) download(new Blob([s],{type:'image/svg+xml'}), baseName()+'.svg');
}
document.getElementById('exSvg').addEventListener('click', exportSvg);
function showCode(s){
  document.getElementById('dlgTxt').value=s;
  document.getElementById('dlg').showModal();
}
document.getElementById('dlgClose').addEventListener('click',function(){document.getElementById('dlg').close();});

document.getElementById('exPng').addEventListener('click',function(){
  var s = exportUids().length ? svgString(2) : '';
  if(!s) return;
  var img=new Image();
  img.onload=function(){
    var c=document.createElement('canvas');
    c.width=img.width||1000; c.height=img.height||600;
    var ctx=c.getContext('2d');
    ctx.drawImage(img,0,0,c.width,c.height);
    c.toBlob(function(b){ download(b, baseName()+'@2x.png'); });
  };
  img.onerror=function(){ showCode(svgString()); };
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
});

/* ---------- copy as vector ---------- */
/* the SVG text goes to the clipboard: Figma, Illustrator and Affinity paste it as vector shapes */
function copyText(s){
  function fallback(){
    var t = document.createElement('textarea');
    t.value = s; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    var ok = false;
    try{ ok = document.execCommand('copy'); } catch(e){}
    t.remove();
    return ok;
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(s).then(function(){ return true; }, function(){ return fallback(); });
  }
  return Promise.resolve(fallback());
}
function copySvg(){
  var s = exportUids().length ? svgString() : '';
  if(!s) return;
  copyText(s).then(function(ok){
    showMessage(ok ? 'SVG copied' : 'Copy failed', ok ? 'info' : 'error', 1600);
  });
}
document.addEventListener('keydown', function(ev){
  if((ev.metaKey || ev.ctrlKey) && ev.shiftKey && ev.code === 'KeyC' && !(ev.target.closest && ev.target.closest('input,textarea,dialog'))){
    ev.preventDefault(); copySvg();
  }
});
