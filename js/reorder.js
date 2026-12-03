/* Drag to reorder rows of a panel list, on pointer events. */
"use strict";

/* ---------- перестановка перетаскиванием ---------- */
/* своя, а не родная перетаскиваемость: та по-разному ведёт себя в браузерах и отбирает
   протяжку у числовых полей, лежащих внутри перетаскиваемого блока.
   opts: row — селектор строки (прямой ребёнок host), skip — с чего перетаскивание не
   начинается, move(откуда, куда) — сами строки */
function reorderable(host, opts){
  host.addEventListener('pointerdown', function(ev){
    if(ev.button || ev.pointerType === 'touch') return;      /* пальцем панель прокручивают */
    var row = ev.target.closest(opts.row);
    if(!row || ev.target.closest(opts.skip)) return;
    reorderSession(host, opts, row, ev.clientY);
  });
}
/* строка под высотой y; в зазоре — ближайшая; в стороне от списка — никакая */
function rowAtHeight(host, y){
  var best = null, near = 16;
  [].forEach.call(host.children, function(r){
    var b = r.getBoundingClientRect(), d = Math.max(b.top - y, y - b.bottom, 0);
    if(d < near){ near = d; best = r; }
  });
  return best;
}
function reorderSession(host, opts, row, y0){
  var active = false, over = null;
  function mark(next){
    if(over) over.classList.remove('over');
    over = next;
    if(over) over.classList.add('over');
  }
  function swallow(ev){ ev.preventDefault(); ev.stopPropagation(); }
  function move(ev){
    if(!ev.buttons){ end(false); return; }                    /* отпустили там, где не услышали */
    if(!active){
      if(Math.abs(ev.clientY - y0) < 4) return;
      active = true;
      row.classList.add('drag');
      if(typeof getSelection === 'function') getSelection().removeAllRanges();
      if(typeof document !== 'undefined') document.body.classList.add('reordering');
    }
    ev.preventDefault();
    var at = rowAtHeight(host, ev.clientY);
    mark(at === row ? null : at);
  }
  function up(){ end(true); }
  function key(ev){ if(ev.key === 'Escape') end(false); }
  function end(drop){
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', cancel);
    removeEventListener('keydown', key, true);
    var to = over;
    mark(null);
    if(!active) return;
    row.classList.remove('drag');
    document.body.classList.remove('reordering');
    /* щелчок, которым кончается перетаскивание, ничего не выбирает */
    addEventListener('click', swallow, true);
    setTimeout(function(){ removeEventListener('click', swallow, true); }, 0);
    if(drop && to) opts.move(row, to);
  }
  function cancel(){ end(false); }
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', cancel);
  addEventListener('keydown', key, true);
}
