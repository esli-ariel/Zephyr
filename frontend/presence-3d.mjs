import * as THREE from './vendor/three/three.module.js';
import {createHumanoid} from './humanoid.mjs?v=0.9.11-orb';

export function createPresenceScene({stage,onReady,onUnavailable,count=2100}){
  const canvas=document.createElement('canvas');canvas.className='presence-webgl';canvas.setAttribute('aria-hidden','true');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});if(!context)throw new Error('WebGL 2 unavailable');
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  stage.prepend(canvas);const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.1,40);camera.position.z=4.4;
  scene.add(new THREE.HemisphereLight(0xffffff,0x26333b,2.1));const key=new THREE.DirectionalLight(0xfff0da,3.0);key.position.set(-3,4,5);scene.add(key);const rimLight=new THREE.DirectionalLight(0x77e4e1,2.4);rimLight.position.set(3,1,-3);scene.add(rimLight);
  const avatar=createHumanoid();scene.add(avatar.group);
  // Resting shape: a globe of points, denser on "continents", joined into a luminous network.
  const rest=new Float32Array(count*3),warm=new Float32Array(count);
  const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
  const land=(x,y,z)=>Math.sin(2.1*x+1.3)*Math.cos(2.7*y-.4)+Math.sin(3.3*z+x*1.7)*.8+Math.sin(5.1*x+4.3*y)*.35;
  for(let i=0;i<count;i++){
    let dx=0,dy=1,dz=0;
    for(let t=0;t<12;t++){const u=hash(i*7.13+t*1.91)*2-1,a=hash(i*3.77+t*5.31)*Math.PI*2,q=Math.sqrt(1-u*u);dx=q*Math.cos(a);dy=u;dz=q*Math.sin(a);if(land(dx,dy,dz)+.6>(hash(i*1.7+t*9.1)*2-1)*1.5)break;}
    const halo=hash(i*5.3)<.10,radius=halo?1.05+hash(i*2.9)*.28:1+(hash(i*4.1)-.5)*.02;
    rest[i*3]=dx*radius;rest[i*3+1]=dy*radius;rest[i*3+2]=dz*radius;warm[i]=hash(i*9.7)<.12?1:0;
  }
  const linkPairs=[];
  {const nodes=[];for(let i=0;i<count&&nodes.length<900;i++)if(Math.hypot(rest[i*3],rest[i*3+1],rest[i*3+2])<1.03)nodes.push(i);
    const seen=new Set();
    for(const a of nodes){const near=[];for(const b of nodes){if(a===b)continue;const d=Math.hypot(rest[a*3]-rest[b*3],rest[a*3+1]-rest[b*3+1],rest[a*3+2]-rest[b*3+2]);if(d<.44)near.push([d,b]);}
      near.sort((m,n)=>m[0]-n[0]);for(const [,b] of near.slice(0,4)){const key=Math.min(a,b)*10000+Math.max(a,b);if(!seen.has(key)){seen.add(key);linkPairs.push([a,b]);}}}}
  const makeLinks=(pairs,color)=>{const array=new Float32Array(pairs.length*6),lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.BufferAttribute(array,3).setUsage(THREE.DynamicDrawUsage));
    const lineMaterial=new THREE.LineBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending});const lines=new THREE.LineSegments(lineGeometry,lineMaterial);lines.frustumCulled=false;scene.add(lines);return {pairs,array,lineGeometry,lineMaterial,lines};};
  const coolLinks=makeLinks(linkPairs.filter(([a,b])=>!warm[a]&&!warm[b]),0x73e4df),warmLinks=makeLinks(linkPairs.filter(([a,b])=>warm[a]||warm[b]),0xff9a3c);
  let lineLevel=.5,spinAngle=0;
  // Light pulses travel from node to node along the links, like data moving through the network.
  const neighbours=new Map();for(const [a,b] of linkPairs){(neighbours.get(a)||neighbours.set(a,[]).get(a)).push(b);(neighbours.get(b)||neighbours.set(b,[]).get(b)).push(a);}
  const linkedNodes=[...neighbours.keys()],pulseCount=Math.min(56,linkedNodes.length);
  const pulses=Array.from({length:pulseCount},(_,k)=>{const from=linkedNodes[Math.floor(Math.random()*linkedNodes.length)];return {from,to:neighbours.get(from)[0],t:Math.random(),speed:.45+Math.random()*.7,warm:k%5===0?1:0};});
  const pulsePositions=new Float32Array(pulseCount*3),pulseAlpha=new Float32Array(pulseCount),pulseWarm=Float32Array.from(pulses,p=>p.warm),pulseGeometry=new THREE.BufferGeometry();
  pulseGeometry.setAttribute('position',new THREE.BufferAttribute(pulsePositions,3).setUsage(THREE.DynamicDrawUsage));pulseGeometry.setAttribute('aAlpha',new THREE.BufferAttribute(pulseAlpha,1).setUsage(THREE.DynamicDrawUsage));pulseGeometry.setAttribute('aWarm',new THREE.BufferAttribute(pulseWarm,1));
  const pulseMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uColor:{value:new THREE.Color('#73e4df')},uWarm:{value:new THREE.Color('#ff9a3c')},uRatio:{value:renderer.getPixelRatio()},uLevel:{value:1}},
    vertexShader:`attribute float aAlpha;attribute float aWarm;uniform float uRatio;varying float vAlpha;varying float vWarm;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(42.0/-mv.z*uRatio,3.0,22.0*uRatio);vAlpha=aAlpha;vWarm=aWarm;}`,
    fragmentShader:`uniform vec3 uColor;uniform vec3 uWarm;uniform float uLevel;varying float vAlpha;varying float vWarm;void main(){float r=length(gl_PointCoord-.5)*2.0;if(r>1.0)discard;float glow=pow(1.0-r,2.0);float core=1.0-smoothstep(.0,.35,r);vec3 c=pow(mix(uColor,uWarm,vWarm),vec3(1.0/2.2));gl_FragColor=vec4(mix(c,vec3(1.0),core*.6),min(1.0,glow*.8+core)*vAlpha*uLevel);}`});
  const pulseCloud=new THREE.Points(pulseGeometry,pulseMaterial);pulseCloud.frustumCulled=false;scene.add(pulseCloud);
  const positions=new Float32Array(count*3),sizes=new Float32Array(count),geometry=new THREE.BufferGeometry();for(let i=0;i<count;i++)sizes[i]=(.7+((i*.75487766)%1)*.65)*(warm[i]?1.45:1);
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));geometry.setAttribute('aWarm',new THREE.BufferAttribute(warm,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uColor:{value:new THREE.Color('#73e4df')},uWarm:{value:new THREE.Color('#ff9a3c')},uRatio:{value:renderer.getPixelRatio()},uSize:{value:23},uOpacity:{value:1}},
    vertexShader:`attribute float aSize;attribute float aWarm;uniform float uRatio;uniform float uSize;varying float vDepth;varying float vWarm;void main(){vWarm=aWarm;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uSize/-mv.z*uRatio,1.0,12.0*uRatio);vDepth=clamp((position.z+1.6)/3.2,.0,1.0);}`,
    fragmentShader:`uniform vec3 uColor;uniform vec3 uWarm;uniform float uOpacity;varying float vDepth;varying float vWarm;void main(){float r=length(gl_PointCoord-.5)*2.0;if(r>1.0)discard;float halo=pow(1.0-r,2.6);float core=1.0-smoothstep(.30,.62,r);float alpha=min(1.0,(halo*.35+core*.95)*(.55+vDepth*.45))*uOpacity;vec3 tint=pow(mix(uColor,uWarm,vWarm),vec3(1.0/2.2));gl_FragColor=vec4(tint,alpha);}`});
  const cloud=new THREE.Points(geometry,material);cloud.frustumCulled=false;scene.add(cloud);
  let width=0,height=0,ready=true,disposed=false,first=true;
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();ready=false;onUnavailable();});
  canvas.addEventListener('webglcontextrestored',()=>{if(!disposed){ready=true;first=true;onReady();}});
  onReady();
  return {get ready(){return ready&&!disposed;},render(frame){
    if(!ready||disposed)return false;
    if(frame.width<=0||frame.height<=0)return true;
    if(width!==frame.width||height!==frame.height){width=frame.width;height=frame.height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=4.4/Math.min(1,camera.aspect*1.25);camera.updateProjectionMatrix();}
    const human=frame.mode==='humanoid';avatar.group.visible=human;cloud.visible=!human;coolLinks.lines.visible=warmLinks.lines.visible=pulseCloud.visible=!human;
    const day=frame.theme>.5;scene.background=null;material.uniforms.uSize.value=23;
    const hue=frame.hue??187,pointer=frame.pointer||{x:0,y:0,strength:0};
    if(human){avatar.update({time:frame.time,volume:frame.volume,state:frame.state,quiet:frame.quiet,day,hue,pointer});}
    else{
      material.uniforms.uOpacity.value=1;material.uniforms.uSize.value=19;
      material.blending=day?THREE.NormalBlending:THREE.AdditiveBlending;material.uniforms.uColor.value.setHSL((hue+Math.sin(frame.time*.19)*8)/360,.88,day?.36:.60);
      const halfHeight=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.position.z,wx=pointer.x*halfHeight*camera.aspect,wy=-pointer.y*halfHeight;
      if(!frame.quiet)spinAngle+=frame.delta*(frame.state==='thinking'?1.1:frame.state==='speaking'?.24:.14);
      const spin=frame.quiet?.6:spinAngle,spinCos=Math.cos(spin),spinSin=Math.sin(spin),tiltCos=Math.cos(.32),tiltSin=Math.sin(.32);
      for(let i=0;i<count;i++){
        const index=i*3,y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),angle=i*2.399963229728653,phase=i*.73;
        const rx=rest[index]*spinCos+rest[index+2]*spinSin,rz=rest[index+2]*spinCos-rest[index]*spinSin,ry=rest[index+1]*tiltCos-rz*tiltSin,rzz=rest[index+1]*tiltSin+rz*tiltCos;
        const freeX=rx+(frame.quiet?0:Math.sin(frame.time*.7+phase)*.012),freeY=ry+(frame.quiet?0:Math.cos(frame.time*.5+phase)*.012),freeZ=rzz;
        let x=freeX,yy=freeY,z=freeZ;
        if(frame.state==='listening'){x=freeX*.85;yy=freeY*.85+(frame.quiet?0:Math.sin(y*10-frame.time*4)*frame.volume*.20);z=freeZ;}
        else if(frame.state==='speaking'){
          // The voice ripples over the globe: bands follow the volume and a shock ring sweeps from pole to pole.
          const len=Math.hypot(freeX,freeY,freeZ)||1,ny=freeY/len,v=frame.quiet?.3:frame.volume,band=Math.sin(ny*7-frame.time*6.5)*.5+.5,front=((frame.time*.7)%1)*2-1,shock=Math.exp(-((ny-front)**2)/.03);
          const push=1+v*.14+(frame.quiet?0:band*v*.16+shock*(.05+v*.22))+(len>1.04?v*.35:0);
          x=freeX*push;yy=freeY*push;z=freeZ*push;
        }else if(frame.state==='thinking'){
          // A dense core spins while a few points orbit it on three tilted rings.
          if(i%4===0){
            const ring=(i>>2)%3,a=frame.time*(1.4+ring*.5)+i*.37,rr=.98+ring*.09,tilt=[.15,1.0,-1.0][ring],roll=[.3,.2,-.45][ring];
            const x1=Math.cos(a)*rr,z1=Math.sin(a)*rr,y2=-z1*Math.sin(tilt),z2=z1*Math.cos(tilt);x=x1*Math.cos(roll)-y2*Math.sin(roll);yy=x1*Math.sin(roll)+y2*Math.cos(roll);z=z2;
          }else{const core=frame.quiet?.5:.5+Math.sin(frame.time*3+freeY*3)*.03;x=freeX*core;yy=freeY*core;z=freeZ*core;}
        }
        if(pointer.strength>.01&&!frame.quiet){const dx=x-wx,dy=yy-wy,d=Math.hypot(dx,dy)||1;if(d<.7){const push=(1-d/.7)**2*.28*pointer.strength;x+=dx/d*push;yy+=dy/d*push;}}
        const pulse=frame.quiet?0:frame.pulse*.10;x*=1+pulse;yy*=1+pulse;z*=1+pulse;
        const ease=first||frame.quiet?1:1-Math.exp(-frame.delta*(frame.state==='speaking'?8:4.8));positions[index]+=(x-positions[index])*ease;positions[index+1]+=(yy-positions[index+1])*ease;positions[index+2]+=(z-positions[index+2])*ease;
      }
      geometry.attributes.position.needsUpdate=true;first=false;
      const target=frame.state==='thinking'?0:frame.state==='listening'?.1:frame.state==='speaking'?.16+frame.volume*.3:.17;lineLevel+=(target-lineLevel)*(frame.quiet?1:Math.min(1,frame.delta*3));
      const coolColor=material.uniforms.uColor.value,warmColor=day?0xd9741c:0xff9a3c;
      for(const set of [coolLinks,warmLinks]){
        set.lineMaterial.blending=day?THREE.NormalBlending:THREE.AdditiveBlending;set.lineMaterial.opacity=lineLevel*(day?1.1:1)*(set===warmLinks?1.15:1);
        const out=set.array;set.pairs.forEach(([a,b],k)=>{const o=k*6;out[o]=positions[a*3];out[o+1]=positions[a*3+1];out[o+2]=positions[a*3+2];out[o+3]=positions[b*3];out[o+4]=positions[b*3+1];out[o+5]=positions[b*3+2];});
        set.lineGeometry.attributes.position.needsUpdate=true;
      }
      pulses.forEach((p,k)=>{
        p.t+=frame.quiet?0:frame.delta*p.speed*(frame.state==='speaking'?1+frame.volume*2:1);
        if(p.t>=1){const options=neighbours.get(p.to),next=options.filter(n=>n!==p.from);p.from=p.to;p.to=(next.length?next:options)[Math.floor(Math.random()*(next.length||options.length))];p.t=0;}
        const a=p.from*3,b=p.to*3,o=k*3;pulsePositions[o]=positions[a]+(positions[b]-positions[a])*p.t;pulsePositions[o+1]=positions[a+1]+(positions[b+1]-positions[a+1])*p.t;pulsePositions[o+2]=positions[a+2]+(positions[b+2]-positions[a+2])*p.t;
        pulseAlpha[k]=Math.sin(Math.PI*p.t);
      });
      pulseGeometry.attributes.position.needsUpdate=true;pulseGeometry.attributes.aAlpha.needsUpdate=true;
      pulseMaterial.blending=day?THREE.NormalBlending:THREE.AdditiveBlending;pulseMaterial.uniforms.uLevel.value=frame.quiet||frame.state==='thinking'?0:frame.state==='speaking'?1+frame.volume:.8;
      pulseMaterial.uniforms.uColor.value.copy(coolColor);pulseMaterial.uniforms.uWarm.value.set(warmColor);
      coolLinks.lineMaterial.color.copy(coolColor);if(!day)coolLinks.lineMaterial.color.offsetHSL(0,0,-.12);warmLinks.lineMaterial.color.set(warmColor);
    }
    renderer.render(scene,camera);return true;
  },dispose(){disposed=true;ready=false;avatar.dispose();for(const set of [coolLinks,warmLinks]){set.lineGeometry.dispose();set.lineMaterial.dispose();}pulseGeometry.dispose();pulseMaterial.dispose();geometry.dispose();material.dispose();renderer.dispose();canvas.remove();}};
}
