/* Настройки в том виде, в каком их пишет опубликованная версия (v:12, метка before-layers). */
const line = (text, scale) => ({text, scale:scale || 100, vscale:100, align:null, gap:100, space:120, track:0, font:null});
const flat = () => ({c00:[0,0], c10:[1,0], c11:[1,1], c01:[0,1]});
const bent = () => ({c00:[0,0], c10:[1,-0.25], c11:[1.1,1], c01:[0,1.2]});
const layer = (uid, text, x, y, over) => Object.assign({uid, visible:true, x, y, ink:'#f4f3ef', lines:[line(text)], main:0,
  h:flat(), skew:{x:0, y:0}, mode:'persp', box:'metrics', capBox:true, track:0, softLead:120, vscaleAll:100, kern:true, stack:false}, over);
const settings = (layers, over) => Object.assign({v:12, remember:true, size:100, track:0, softLead:120, align:'center',
  snap:true, vlock:false, kernMode:false, expFrame:false, mesh:true, guides:false, rulers:true, rulerGuides:[],
  bg:'#16161a', block:{gap:20, align:'center', x:0, top:0},
  plane:{on:false, open:true, h:flat(), skew:{x:0, y:0}, mode:'persp', frame:null, guides:[], split:0.5},
  layers, layer:layers[layers.length-1].uid}, over);
const plane = over => Object.assign({on:true, open:true, h:bent(), skew:{x:8, y:-5}, mode:'persp', frame:{w:500, h:300},
  guides:[{id:'g1', axis:'x', pos:40}], split:0.4}, over);
const member = {stack:true};
const SAVES = {
  plain: () => settings([layer('a','AAA',0,0,{h:bent(), skew:{x:10, y:0}}), layer('b','BB',150,220,{mode:'mesh', ink:'#ff0000'})]),
  block: () => settings([layer('b','BB',0,200,member), layer('f','F',600,0,{h:bent()}), layer('a','AAAA',0,0,member)],
    {block:{gap:30, align:'left', x:-40, top:-70}}),
  planeFree: () => settings([layer('a','AAA',0,0,{h:bent()}), layer('b','BB',150,220)], {plane:plane()}),
  planeBlock: () => settings([layer('b','BB',0,200,member), layer('a','AAAA',0,0,member)],
    {plane:plane(), block:{gap:30, align:'right', x:200, top:-70}}),
  /* места участников — как их пишет опубликованная версия: уже расставленные */
  planeMixed: () => settings([layer('b','BB',0,100,member), layer('f','F',600,0,{h:bent()}),
    layer('h','HHH',-300,400,{visible:false}), layer('a','AAAA',0,0,member)],
    {plane:plane({mode:'mesh'}), block:{gap:30, align:'center', x:0, top:-70}})
};
module.exports = {SAVES};
