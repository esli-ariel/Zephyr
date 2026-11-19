'use strict';
// Zéphyr's mascot: a small, friendly breath of wind drawn in SVG. It blinks, looks at the pointer,
// leans in to listen, wonders while thinking and opens its mouth with the volume of the voice.
window.ZephyrMascot=function({stage}){
  const gid='mascot-body-'+Math.random().toString(36).slice(2,8);
  const root=document.createElement('div');root.className='mascot';root.setAttribute('aria-hidden','true');
  root.innerHTML=`<svg viewBox="0 0 300 300" fill="none">
  <defs><radialGradient id="${gid}" cx="38%" cy="28%" r="85%"><stop offset="0" style="stop-color:var(--m-light)"/><stop offset="1" style="stop-color:var(--m-main)"/></radialGradient></defs>
  <g class="m-rings" stroke="var(--m-main)" stroke-width="2"><circle cx="150" cy="158" r="100" opacity="0"/><circle cx="150" cy="158" r="100" opacity="0"/></g>
  <g class="m-wisps" stroke="var(--m-main)" stroke-width="5" stroke-linecap="round"><path d="M42 150C44 96 92 52 150 52" opacity=".55" stroke-dasharray="46 22"/><path d="M258 168C256 224 208 262 150 262" opacity=".55" stroke-dasharray="46 22"/><path d="M70 220C48 196 44 170 52 140" opacity=".35" stroke-dasharray="20 18"/></g>
  <g class="m-all"><g class="m-body">
    <path class="m-tail" d="M150 222c-8 26 10 44 34 40-18-4-22-20-14-34" fill="var(--m-main)" opacity=".75"/>
    <g fill="url(#${gid})"><circle cx="150" cy="160" r="72"/><circle cx="98" cy="170" r="44"/><circle cx="202" cy="170" r="44"/><circle cx="122" cy="118" r="44"/><circle cx="180" cy="116" r="46"/><circle cx="150" cy="104" r="40"/><circle cx="150" cy="198" r="58"/></g>
    <g class="m-face">
      <ellipse cx="98" cy="190" rx="12" ry="7.5" fill="hsl(350 85% 74%)" opacity=".5"/><ellipse cx="202" cy="190" rx="12" ry="7.5" fill="hsl(350 85% 74%)" opacity=".5"/>
      <g class="m-brows" stroke="var(--m-dark)" stroke-width="4" stroke-linecap="round"><path class="m-brow-l" d="M106 130q14-9 28-2"/><path class="m-brow-r" d="M166 128q14-7 28 2"/></g>
      <g class="m-eye m-eye-l"><ellipse cx="122" cy="158" rx="17" ry="21" fill="#fff"/><circle class="m-pupil" cx="122" cy="160" r="10" fill="var(--m-dark)"/><circle class="m-spark" cx="118" cy="154" r="3.6" fill="#fff"/></g>
      <g class="m-eye m-eye-r"><ellipse cx="178" cy="158" rx="17" ry="21" fill="#fff"/><circle class="m-pupil" cx="178" cy="160" r="10" fill="var(--m-dark)"/><circle class="m-spark" cx="174" cy="154" r="3.6" fill="#fff"/></g>
      <path class="m-mouth" d="M136 188Q150 198 164 188Q150 198 136 188Z" stroke="var(--m-dark)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    </g></g>
    <g class="m-dots" fill="var(--m-main)"><circle cx="214" cy="70" r="5"/><circle cx="232" cy="52" r="7"/><circle cx="256" cy="38" r="9"/></g>
    <g class="m-sparks" fill="var(--m-light)"><path d="M48 96l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/><path d="M252 112l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M232 232l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path d="M62 238l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></g>
  </g></svg>`;
  stage.append(root);
  const q=selector=>root.querySelector(selector),all=selector=>[...root.querySelectorAll(selector)];
  const body=q('.m-body'),face=q('.m-face'),wisps=q('.m-wisps'),eyes=all('.m-eye'),pupils=all('.m-pupil'),sparks=all('.m-spark'),mouth=q('.m-mouth'),browL=q('.m-brow-l'),browR=q('.m-brow-r'),dots=all('.m-dots circle'),rings=all('.m-rings circle'),stars=all('.m-sparks path'),dotGroup=q('.m-dots'),starGroup=q('.m-sparks');
  const smooth={x:0,y:0,open:0,lean:0,look:0};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function mouthPath(open,smile){
    const w=24-open*5,left=150-w,right=150+w,line=188;
    return `M${left} ${line}Q150 ${line+smile*11-open*3} ${right} ${line}Q150 ${line+smile*11+open*34+3} ${left} ${line}Z`;
  }
  return {
    root,
    set hidden(value){root.hidden=value;},
    update({time,delta,state,volume,pointer,hue,quiet}){
      if(root.hidden)return;
      const t=quiet?0:time,speaking=state==='speaking',thinking=state==='thinking',listening=state==='listening';
      root.style.setProperty('--m-main',`hsl(${hue} 78% 58%)`);root.style.setProperty('--m-light',`hsl(${hue} 88% 82%)`);root.style.setProperty('--m-dark',`hsl(${(hue+20)%360} 45% 20%)`);root.style.setProperty('--m-glow',`hsl(${hue} 85% 60% / .45)`);
      const k=quiet?1:Math.min(1,delta*7),follow=quiet?0:(pointer?.strength||0),px=(pointer?.x||0)*follow,py=(pointer?.y||0)*follow;
      smooth.x+=(px-smooth.x)*k;smooth.y+=(py-smooth.y)*k;
      const v=speaking&&!quiet?clamp(volume,0,1):0;smooth.open+=(v-smooth.open)*Math.min(1,k*1.6);
      smooth.lean+=((listening?1:0)-smooth.lean)*Math.min(1,k*.6);smooth.look+=((thinking?1:0)-smooth.look)*Math.min(1,k*.6);
      // Body: floats, breathes, squashes and stretches with the voice, tilts to think, leans in to listen.
      const bob=Math.sin(t*1.6)*5,breathe=1+Math.sin(t*1.6)*.018,jump=smooth.open*9,sx=breathe*(1-smooth.open*.035)*(1+smooth.lean*.03),sy=breathe*(1+smooth.open*.07)*(1+smooth.lean*.03);
      const tilt=smooth.x*6+(thinking?-7+Math.sin(t*.9)*2:0)+smooth.lean*4+(speaking?Math.sin(t*6)*smooth.open*3:0);
      body.setAttribute('transform',`translate(${smooth.x*8} ${bob-jump+smooth.lean*5}) rotate(${tilt} 150 220) translate(150 220) scale(${sx} ${sy}) translate(-150 -220)`);
      face.setAttribute('transform',`translate(${smooth.x*7} ${smooth.y*4})`);
      // Eyes: blink, look at the pointer, wander upwards when thinking, widen to listen.
      const blink=!quiet&&t%4.3<.13?Math.sin(t%4.3/.13*Math.PI):0,widen=1+smooth.lean*.1;
      eyes.forEach((eye,index)=>{const cx=index?178:122;eye.setAttribute('transform',`translate(${cx} 158) scale(${widen} ${widen*(1-blink*.92)}) translate(${-cx} -158)`);});
      const wander=quiet?0:Math.sin(t*.7)*2.2,lookX=smooth.x*7+smooth.look*(7+Math.sin(t*1.3)*3)+wander,lookY=smooth.y*6-smooth.look*7;
      pupils.forEach(p=>p.setAttribute('transform',`translate(${lookX} ${lookY})`));sparks.forEach(p=>p.setAttribute('transform',`translate(${lookX*.7} ${lookY*.7})`));
      browL.setAttribute('transform',`translate(0 ${-smooth.lean*5-smooth.look*4+(speaking?-smooth.open*3:0)}) rotate(${smooth.look*-8} 120 130)`);browR.setAttribute('transform',`translate(0 ${-smooth.lean*5-smooth.look*7+(speaking?-smooth.open*3:0)}) rotate(${smooth.look*10} 180 130)`);
      // Mouth: a smile at rest, an "o" to listen, a thinking wiggle, wide open with the voice.
      const smile=thinking?-.15+Math.sin(t*3)*.2:listening?.1:1-smooth.open*.5,open=listening?.22:thinking?.05:smooth.open;
      mouth.setAttribute('d',mouthPath(open,smile));mouth.setAttribute('fill',open>.06?'var(--m-dark)':'none');
      // Wind wisps swirl: slowly at rest, quickly when thinking, pulsing outwards when speaking.
      wisps.setAttribute('transform',`rotate(${t*(18+(thinking?110:speaking?50:0))} 150 158) translate(150 158) scale(${1+smooth.open*.18}) translate(-150 -158)`);
      // Thought bubble while thinking.
      dotGroup.style.opacity=String(smooth.look);dots.forEach((dot,i)=>dot.setAttribute('transform',`translate(0 ${Math.sin(t*3-i*.9)*3}) scale(${.8+Math.max(0,Math.sin(t*3-i*.9))*.35})`));
      // Sparkles fly out with the voice.
      starGroup.style.opacity=String(clamp(smooth.open*1.6,0,1));stars.forEach((star,i)=>star.setAttribute('transform',`translate(${(i%2?-1:1)*smooth.open*6} ${Math.sin(t*5+i)*4}) rotate(${t*40*(i%2?-1:1)} ${[52,255,235,66][i]} ${[110,123,246,252][i]})`));
      // Sound rings while listening or speaking.
      rings.forEach((ring,i)=>{const phase=((t*.7+i*.5)%1),active=(listening?.55:0)+smooth.open;ring.setAttribute('r',String(95+phase*70));ring.setAttribute('opacity',String(active*(1-phase)*.7));});
    },
  };
};
