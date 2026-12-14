/* Загружает классические скрипты проекта в один vm-контекст с заглушками браузера. */
const fs = require('fs'), vm = require('vm'), path = require('path');

function fakeEl(){
  const el = {
    style:{setProperty(){}}, dataset:{}, children:[], value:'', checked:false, hidden:false, innerHTML:'', textContent:'',
    clientWidth:1000, clientHeight:600, parentNode:null,
    classList:{add(){}, remove(){}, toggle(){}, contains(){ return false; }},
    addEventListener(){}, removeEventListener(){}, setAttribute(){}, getAttribute(){ return null; },
    appendChild(){}, insertBefore(){}, remove(){}, focus(){}, click(){}, dispatchEvent(){},
    querySelector(){ return fakeEl(); }, querySelectorAll(){ return []; }, closest(){ return null; }, contains(){ return false; }
  };
  return el;
}
function load(files, globals){
  const els = {};
  const document = {
    getElementById(id){ return els[id] || (els[id] = fakeEl()); },
    querySelector(){ return fakeEl(); }, querySelectorAll(){ return []; },
    createElement(){ return fakeEl(); }, createElementNS(){ return fakeEl(); },
    addEventListener(){}, body:fakeEl(), activeElement:null
  };
  const ctx = Object.assign({
    document, console, setTimeout, clearTimeout, TextEncoder, TextDecoder,
    requestAnimationFrame(f){ return setTimeout(f,0); }, addEventListener(){}
  }, globals || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  /* icons.js has no dependencies and the page loads it first: every test gets icon() */
  if(files.indexOf('js/icons.js') < 0) files = ['js/icons.js'].concat(files);
  /* so is the message line: drag readouts and notes write there from anywhere */
  if(files.indexOf('js/messages.js') < 0) files = ['js/messages.js'].concat(files);
  /* color-math.js is pure and layers, render, export and storage read opacity through it */
  if(files.indexOf('js/color-math.js') < 0) files = ['js/color-math.js'].concat(files);
  /* markers.js is pure and calls chrome() only when asked: every test gets the marker styles */
  if(files.indexOf('js/markers.js') < 0) files = files.concat(['js/markers.js']);
  /* storage.js migrates through splitFields, as on the page */
  if(files.indexOf('js/storage.js') >= 0 && files.indexOf('js/split-fields.js') < 0)
    files.splice(files.indexOf('js/storage.js'), 0, 'js/split-fields.js');
  files.forEach(function(f){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'), ctx, {filename:f});
  });
  return ctx;
}
/* все скрипты приложения в порядке index.html, без запуска (main.js): список не расходится со страницей */
function appFiles(){
  const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  return Array.from(html.matchAll(/<script defer src="(js\/[a-z-]+\.js)[?"]/g), m => m[1])
    .filter(f => f !== 'js/main.js');
}
/* объекты из vm имеют чужие прототипы — для deepStrictEqual переносим их в свой мир */
function plain(x){ return x === undefined ? x : JSON.parse(JSON.stringify(x)); }
module.exports = {load, plain, appFiles};
