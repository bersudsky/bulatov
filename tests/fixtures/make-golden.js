/* Один раз снимает эталон с кода метки before-layers. Перезаписывать только с этого кода. */
const fs = require('fs'), path = require('path');
const {open, paths} = require('../golden-setup');
const {SAVES} = require('./saves-v12');
(async () => {
  const out = {};
  for(const name of Object.keys(SAVES)) out[name] = paths(await open(SAVES[name]()));
  fs.writeFileSync(path.join(__dirname, 'golden-v12.json'), JSON.stringify(out));
  console.log(Object.entries(out).map(([k,v]) => k+':'+v.length+' paths '+v.map(p=>p.n.length)).join('\n'));
  process.exit(0);
})();
