const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {runInNewContext}=require('node:vm');const {join}=require('node:path');const {pathToFileURL}=require('node:url');
const window={};for(const name of ['visual-vocabulary.js','presence-ui.js'])runInNewContext(readFileSync(join(__dirname,'../'+name),'utf8'),{window});
test('Presence choices accept only points or humanoid and recover safely from obsolete values',()=>{for(const value of [null,undefined,'','robot','<script>','three'])assert.equal(window.ZephyrPresenceMode.normalize(value),'points');assert.equal(window.ZephyrPresenceMode.normalize('humanoid'),'humanoid');});
test('The holographic bust is finite, texture-free, voice-driven and stable with reduced motion',async()=>{
  const {createHumanoid}=await import(pathToFileURL(join(__dirname,'../humanoid.mjs')));const avatar=createHumanoid();const geometries=new Set(),materials=new Set();
  avatar.group.traverse(node=>{if(node.geometry){geometries.add(node.geometry);assert.ok(node.geometry.attributes.position.array.every(Number.isFinite));}if(node.material){materials.add(node.material);assert.ok(!node.material.map);}});
  const mouth=avatar.group.getObjectByName('voice-mouth'),head=avatar.group.getObjectByName('head');
  avatar.update({time:2,volume:.1,state:'speaking',quiet:false,day:false});const small=mouth.scale.y;
  avatar.update({time:3,volume:.9,state:'speaking',quiet:false,day:false});assert.ok(mouth.scale.y>small);
  avatar.update({time:8,volume:0,state:'idle',quiet:true,day:true});const still=[head.rotation.y,head.rotation.z,avatar.group.position.y];assert.equal(mouth.scale.y,1);
  avatar.update({time:18,volume:0,state:'idle',quiet:true,day:true});assert.deepEqual([head.rotation.y,head.rotation.z,avatar.group.position.y],still);
  let released=0;for(const item of [...geometries,...materials])item.addEventListener('dispose',()=>released++);avatar.dispose();assert.equal(released,geometries.size+materials.size);
});
