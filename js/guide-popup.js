/* The small window of a guide: its angle, adding and deleting lines. */
"use strict";

/* ---------- окно направляющей ---------- */
/* guidePop: {gid, ray, pivot, text} — к чему открыто и что было в поле до правки */
var guidePop = null;
var guideBox = document.getElementById('guidePop');
var guideInput = document.getElementById('guideAngle');

function guidePopTarget(){
  var g = guidePop && guideById(guidePop.gid);
  if(!g || !S.rulers) return null;
  if(g.rays && guidePop.ray !== null && !rayById(g, guidePop.ray)) return null;
  return g;
}
function fillGuidePopup(){
  var g = guidePopTarget(); if(!g) return;
  var atPoint = !!g.rays && guidePop.ray === null;
  document.getElementById('guideAngleRow').hidden = atPoint;
  document.getElementById('guideAddLine').hidden = !g.rays;
  document.getElementById('guideDelLine').hidden = !g.rays || atPoint;
  document.getElementById('guideDel').textContent = g.rays ? 'Delete set' : 'Delete';
  guidePop.text = atPoint ? '' : String(guideAngle(g, guidePop.ray));
  guideInput.value = guidePop.text;
}
/* target = {gid, ray, pivot}; at — экранная точка щелчка. Поле само не берёт фокус:
   пока в нём не печатают, Delete и отмена относятся к направляющей */
function openGuidePopup(target, at){
  closeGuidePopup(true);
  guidePop = {gid:target.gid, ray:target.ray, pivot:target.pivot, text:''};
  if(!guidePopTarget()){ guidePop = null; return; }
  guideBox.hidden = false;
  fillGuidePopup();
  var stage = document.querySelector('.stage');
  var w = guideBox.offsetWidth || 176, h = guideBox.offsetHeight || 160;
  guideBox.style.left = Math.max(8, Math.min(at.x+12, stage.clientWidth-w-8)) + 'px';
  guideBox.style.top = Math.max(8, Math.min(at.y+12, stage.clientHeight-h-8)) + 'px';
}
function applyGuidePopup(repeat){
  var g = guidePopTarget(); if(!g) return;
  if(guideInput.value !== guidePop.text) commitGuideAngle(g, guidePop.ray, guideInput.value, guidePop.pivot, repeat);
  fillGuidePopup();                     /* непонятное значение уступает прежнему */
}
function closeGuidePopup(commit){
  if(!guidePop) return;
  if(commit) applyGuidePopup();
  guidePop = null;
  guideBox.hidden = true;
  if(document.activeElement && document.activeElement === guideInput) guideInput.blur();
}
/* перерисовка слоя: цель пропала — окно закрывается, поле без фокуса показывает текущее */
function syncGuidePopup(){
  if(!guidePop) return;
  if(!guidePopTarget()){ closeGuidePopup(false); return; }
  if(document.activeElement !== guideInput) fillGuidePopup();
}
overlayLayer(55, function(){ syncGuidePopup(); });

guideInput.addEventListener('change', function(){ applyGuidePopup(); });
guideInput.addEventListener('keydown', function(ev){
  if(!guidePop) return;
  if(ev.key === 'Enter'){ ev.preventDefault(); applyGuidePopup(); guideInput.blur(); return; }
  if(ev.key === 'Escape'){ ev.preventDefault(); ev.stopPropagation(); closeGuidePopup(false); deselectGuide(); return; }
  if(ev.key === 'ArrowUp' || ev.key === 'ArrowDown'){
    ev.preventDefault();
    var g = guidePopTarget(); if(!g) return;
    var now = Number(guideInput.value.replace(',', '.'));
    if(!isFinite(now)) now = guideAngle(g, guidePop.ray);
    guideInput.value = String(normAngle(now + (ev.key === 'ArrowUp' ? 1 : -1)*(ev.shiftKey ? 10 : 1)));
    applyGuidePopup(ev.repeat);
  }
});
document.getElementById('guideAddLine').addEventListener('click', function(){
  applyGuidePopup();
  var g = guidePopTarget(); if(!g) return;
  pushUndo(guideSnapshot());
  var ray = addRay(g, guidePop.ray);
  guidePop.ray = guideRay = ray.id; guideSel = g.id;
  fillGuidePopup();
  render(false);
});
document.getElementById('guideDelLine').addEventListener('click', function(){
  applyGuidePopup();
  if(!guidePop) return;
  guideSel = guidePop.gid; guideRay = guidePop.ray;
  deleteSelectedGuide();
});
document.getElementById('guideDel').addEventListener('click', function(){
  if(!guidePop) return;
  guideSel = guidePop.gid; guideRay = null;
  deleteSelectedGuide();
});
/* холст уезжает из-под окна */
svg.addEventListener('wheel', function(){ closeGuidePopup(true); }, {passive:true});
/* нажатия на холст закрывают окно сами (deselectGuide), здесь — всё остальное */
document.addEventListener('pointerdown', function(ev){
  if(guidePop && !guideBox.contains(ev.target) && !svg.contains(ev.target)) closeGuidePopup(true);
}, true);
