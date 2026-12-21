const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {runInNewContext}=require('node:vm');const {join}=require('node:path');
// A tiny DOM stand-in: enough to run the mascot's update loop and inspect what it draws.
function node(){const n={attrs:{},styles:{},children:[],hidden:false,classList:{add(){},remove(){}},
  setAttribute(k,v){n.attrs[k]=String(v);},getAttribute(k){return n.attrs[k];},append(){},
  style:{setProperty(k,v){n.styles[k]=v;}},
  set innerHTML(html){n._html=html;n.children=[...html.matchAll(/<text/g)].map(node);},get innerHTML(){return n._html||'';}};
  Object.defineProperty(n.style,'opacity',{set(v){n.styles.opacity=v;},get(){return n.styles.opacity;}});return n;}
function setup(){
  const registry=new Map(),counts={'.m-eye':2,'.m-pupil':2,'.m-spark':2,'.m-dots circle':3,'.m-rings circle':2,'.m-sparks path':4};
  const root=node();root.querySelector=selector=>{if(!registry.has(selector))registry.set(selector,node());return registry.get(selector);};
  root.querySelectorAll=selector=>{const key='all:'+selector;if(!registry.has(key))registry.set(key,Array.from({length:counts[selector]||1},node));return registry.get(key);};
  const window={};runInNewContext(readFileSync(join(__dirname,'../mascot.js'),'utf8'),{window,document:{createElement:()=>root},Math});
  const mascot=window.ZephyrMascot({stage:{append(){}}});return {mascot,registry,root};
}
const frame=(extra={})=>({time:3,delta:.033,state:'idle',volume:0,pointer:{x:0,y:0,strength:0},hue:187,quiet:false,language:'fr',...extra});

test('The mascot wears the hat and letters of the language being learned',()=>{
  const {mascot,registry}=setup();
  mascot.update(frame({language:'fr'}));const hat=registry.get('.m-hat').innerHTML;assert.match(hat,/d9534f/);
  assert.equal(registry.get('.m-letters').children.length,5);
  mascot.update(frame({language:'es'}));assert.notEqual(registry.get('.m-hat').innerHTML,hat);
  mascot.update(frame({language:'xx'}));assert.match(registry.get('.m-hat').innerHTML,/polygon/);
});
test('The mouth opens with the volume of the voice and closes when idle',()=>{
  const {mascot,registry}=setup();
  mascot.update(frame({state:'idle'}));const closed=registry.get('.m-mouth').attrs.d,closedFill=registry.get('.m-mouth').attrs.fill;
  for(let i=0;i<30;i++)mascot.update(frame({state:'speaking',volume:.9,time:3+i*.033}));
  const open=registry.get('.m-mouth').attrs.d;assert.notEqual(open,closed);assert.equal(registry.get('.m-mouth').attrs.fill,'var(--m-dark)');assert.equal(closedFill,'none');
});
test('Every state and the reduced-motion mode draw finite values',()=>{
  const {mascot,registry}=setup();
  for(const state of ['idle','listening','thinking','speaking'])for(const quiet of [false,true]){
    mascot.update(frame({state,quiet,volume:state==='speaking'?.7:0,pointer:{x:.8,y:-.4,strength:1}}));
    for(const name of ['transform']){assert.ok(!/NaN|undefined|Infinity/.test(registry.get('.m-body').attrs[name]),state);}
    assert.ok(!/NaN/.test(registry.get('.m-mouth').attrs.d),state);
  }
});
test('The mascot stays hidden and does no work while hidden',()=>{
  const {mascot,registry}=setup();mascot.hidden=true;mascot.update(frame());assert.equal(registry.has('.m-mouth')&&registry.get('.m-mouth').attrs.d,undefined);
});
