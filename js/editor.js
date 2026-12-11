/* The flat editor of one item: which item it holds, the roles of the panes, opening and closing. */
"use strict";

/* ---------- плоский редактор ---------- */
/* в нём один предмет — свободный слой или блок: слева он без изгиба, справа вся композиция.
   Открыт ли редактор, не сохраняется */
var EDITOR = null;

function editorOpen(){ return EDITOR !== null; }
function editorTarget(){ return EDITOR; }
/* что открыть при нынешнем выделении: один выделенный блок (на любой глубине), иначе блок, внутри
   которого стоят, иначе единственный предмет */
function canOpenEditor(){
  var s = selected();
  if(s.length === 1 && blockById(s[0])) return s[0];
  if(entered()) return entered();
  return s.length === 1 ? s[0] : null;
}
/* 'normal' — обычный холст, 'flat' — плоская половина, 'bent' — композиция справа */
function paneRole(){
  if(!editorOpen()) return 'normal';
  return currentPane() === 'bent' ? 'bent' : 'flat';
}
/* на изогнутой половине не набирают и не раскладывают */
function textHere(){ return paneRole() !== 'bent'; }
function inEditor(uid){ return editorOpen() && (EDITOR === uid || within(uid, EDITOR)); }

/* ---------- фигуры половины ---------- */
var FLAT_CACHE = {};
/* свободный слой без собственного изгиба. Пока контуры те же, кривые не подбираются заново */
function flatShape(shape, rough){
  var r = shape.uid === S.layer ? S : layerRecord(shape.uid);
  if(blockOf(shape.uid) || isUnbent(r)) return shape;
  var hit = FLAT_CACHE[shape.uid];
  if(hit && hit.subs === shape.subs && hit.ink === shape.ink) return hit.shape;
  var warped = shape.subs.map(function(sp){ return sp.pts; });
  var out = {uid:shape.uid, ink:shape.ink, bb:shape.bb, frame:shape.bb, subs:shape.subs, warped:warped,
             boxes:shape.flatBoxes,
             d:rough ? polyPath(warped) : curveFrom(shape.subs, warped, Math.max(shape.bb.h*0.0012, 0.005))};
  if(!rough) FLAT_CACHE[shape.uid] = {subs:shape.subs, ink:shape.ink, shape:out};
  return out;
}
/* что рисует эта половина из плоских фигур */
function paneShapes(shapes, rough){
  if(paneRole() !== 'flat') return composeShapes(shapes, rough);
  return shapes.filter(function(s){ return inEditor(s.uid); })
               .map(function(s){ return flatShape(s, rough); });
}
/* null — на этой половине слоя нет */
function paneShape(uid){
  var s = layerShape(uid);
  return (s && paneShapes([s], gesturing())[0]) || null;
}

/* ---------- открыть и закрыть ---------- */
function switchEditor(id){
  finishTyping(); resetSelection();
  deselectGuide();                              /* выделение принадлежало прежней половине */
  EDITOR = id;
  usePane('main'); applyPanes();
  recompute(); syncUI(); refit();
}
function openEditor(){
  var id = canOpenEditor();
  if(id && id !== EDITOR) switchEditor(id);
}
function closeEditor(){ if(editorOpen()) switchEditor(null); }
function toggleEditor(){ if(editorOpen()) closeEditor(); else openEditor(); }
/* a block in the editor keeps it while everything selected is inside it (a member of an inner block
   picked on the flat pane does not narrow the editor to that block) */
function holdsSelection(id){
  var s = selected();
  return !!blockById(id) && s.length > 0 && s.every(function(k){ return within(k, id); });
}
/* перед отрисовкой: редактор идёт за выделением. 'target' — в нём другой предмет, 'closed' —
   показывать стало нечего. Посреди нажатия не закрывается: холсты не должны уйти из-под руки */
function followSelection(){
  if(!editorOpen()) return null;
  var id = canOpenEditor();
  if(id === EDITOR || holdsSelection(EDITOR)) return null;
  if(id){ EDITOR = id; return 'target'; }
  if(isInteracting()) return null;
  deselectGuide(); EDITOR = null; usePane('main');
  syncUI();
  return 'closed';
}
