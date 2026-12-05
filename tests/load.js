/* Загружает классические скрипты проекта в один vm-контекст с заглушками браузера. */
const fs = require('fs'), vm = require('vm'), path = require('path');

function fakeEl(){
  const el = {
    style:{}, dataset:{}, children:[], value:'', checked:false, hidden:false, innerHTML:'', textContent:'',
    clientWidth:1000, clientHeight:600, parentNode:null,
    classList:{add(){}, remove(){}, toggle(){}, contains(){ return false; }},
    addEventListener(){}, removeEventListener(){}, setAttribute(){}, getAttribute(){ return null; },
    appendChild(){}, insertBefore(){}, remove(){}, focus(){}, click(){}, dispatchEvent(){},
    querySelector(){ return fakeEl(); }, querySelectorAll(){ return []; }, closest(){ return null; }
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
