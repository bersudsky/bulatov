const test = require('node:test'), assert = require('node:assert/strict');
const {setup, two} = require('./layers-setup');

test('a storage error shows as a message while a layer is selected', () => {
  const c = two(setup()); c.setSelection(['b']);
  c.memSay('Browser storage is full — changes are not being saved.', true);
  const m = c.document.getElementById('msg');
  assert.equal(m.hidden, false);
  assert.match(m.innerHTML, /storage is full/);
  assert.equal(c.MSG.kind, 'error');
});
test('a drag readout shows over a note and gives it back', () => {
  const c = setup(), m = c.document.getElementById('msg');
  c.showMessage('Font added.', 'info');
  c.readout('Scale <b>120%</b>');
  assert.equal(m.innerHTML, 'Scale <b>120%</b>');
  c.clearReadout();
  assert.equal(m.innerHTML, 'Font added.');
  c.clearMessage();
  assert.equal(m.hidden, true);
});
test('message text is not markup', () => {
  const c = setup(), m = c.document.getElementById('msg');
  c.showMessage('<img src=x> & co', 'error');
  assert.equal(m.innerHTML, '&lt;img src=x&gt; &amp; co');
});
test('notes with markup from the storage panel reach the line as plain text', () => {
  const c = setup();
  c.memSay('<b>Font added</b> — 12 KB.');
  assert.equal(c.messageText(), 'Font added — 12 KB.');
  assert.equal(c.MSG.kind, 'info');
});
