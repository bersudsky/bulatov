/* The message line above the island: drag readouts, short notes, storage, load and font errors. */
"use strict";

var msgEl = document.getElementById('msg');
var MSG = null;              /* {text, kind}: a note or an error */
var READOUT = '';            /* what a drag measures right now; shown over the note while it lasts */
var msgTimer = null;

function drawMessage(){
  var html = READOUT || (MSG ? MSG.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '');
  msgEl.innerHTML = html;
  msgEl.hidden = !html;
  msgEl.classList.toggle('error', !READOUT && !!MSG && MSG.kind === 'error');
  msgEl.title = !READOUT && MSG && MSG.kind === 'error' ? 'Click to dismiss' : '';
}
/* kind 'info' or 'error'; ms: hide after that long, 0 or none: until dismissed or replaced */
function showMessage(text, kind, ms){
  clearTimeout(msgTimer);
  MSG = text ? {text:String(text), kind:kind === 'error' ? 'error' : 'info'} : null;
  if(MSG && ms) msgTimer = setTimeout(clearMessage, ms);
  drawMessage();
}
function clearMessage(){ clearTimeout(msgTimer); MSG = null; drawMessage(); }
function messageText(){ return MSG ? MSG.text : ''; }
/* readouts are built here from numbers and fixed words, so they may carry <b> */
function readout(html){ READOUT = html || ''; drawMessage(); }
function clearReadout(){ if(READOUT){ READOUT = ''; drawMessage(); } }
/* notes of the storage panel also reach the line, so they are seen whatever is selected */
var MSG_ERROR = /could not|couldn’t|can’t|cannot|unavailable|full|not being saved|no longer|failed/i;
function plainText(html){ return String(html).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
function echoMessage(html, keep){
  var text = plainText(html);
  if(!text){ if(MSG && MSG.kind === 'info') clearMessage(); return; }
  var error = MSG_ERROR.test(text);
  showMessage(text, error ? 'error' : 'info', error ? 0 : (keep ? 8000 : 5000));
}
msgEl.addEventListener('click', function(){ if(!READOUT) clearMessage(); });
