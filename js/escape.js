/* What one press of Escape does: the innermost open thing closes first. Pure. */
"use strict";

/* state: {menu, typing, kern, tool, split, guide, entered, selected}, each true when it is open or on.
   Order: a menu or popover, typing, Kern, a tool other than Select, the split view, a selected guide,
   the block stepped into, the selection. null: nothing to leave */
var ESCAPE_ORDER = [['menu','menu'], ['typing','typing'], ['kern','kern'], ['tool','tool'], ['split','split'],
                    ['guide','guide'], ['entered','stepout'], ['selected','deselect']];
function escapeAction(state){
  for(var i = 0; i < ESCAPE_ORDER.length; i++) if(state[ESCAPE_ORDER[i][0]]) return ESCAPE_ORDER[i][1];
  return null;
}
