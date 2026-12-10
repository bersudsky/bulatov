/* One open menu or popover at a time (View, zoom, Export): open, close, a press outside closes it. */
"use strict";

var POPOVER = null;          /* {el, button} */

function popoverOpen(){ return POPOVER !== null; }
function closePopover(){
  if(!POPOVER) return false;
  var p = POPOVER; POPOVER = null;
  p.el.hidden = true;
  if(p.button){ p.button.classList.remove('open'); p.button.setAttribute('aria-expanded', 'false'); }
  return true;
}
function openPopover(el, button, fill){
  closePopover();
  if(fill) fill();
  POPOVER = {el:el, button:button || null};
  el.hidden = false;
  if(button){ button.classList.add('open'); button.setAttribute('aria-expanded', 'true'); }
}
function togglePopover(el, button, fill){
  if(POPOVER && POPOVER.el === el){ closePopover(); return; }
  openPopover(el, button, fill);
}
if(typeof document.addEventListener === 'function') document.addEventListener('pointerdown', function(ev){
  if(!POPOVER) return;
  var t = ev.target;
  if(POPOVER.el.contains(t) || (POPOVER.button && POPOVER.button.contains(t))) return;
  closePopover();
}, true);
