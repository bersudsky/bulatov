/* Icons: one inline SVG sprite in index.html (Lucide, see tools/build-icons.py). */
"use strict";

/* name — symbol i-NAME; cls — extra class */
function icon(name, cls){
  return '<svg class="ico'+(cls ? ' '+cls : '')+'" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
}
