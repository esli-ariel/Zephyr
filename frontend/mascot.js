'use strict';
// Zéphyr's mascot: the "word buddy", a talking speech bubble. It wears a hat from the language being learned,
// letters of that language orbit around it, and it blinks, looks at the pointer, leans in to listen,
// wonders while thinking and opens its mouth with the volume of the voice.
window.ZephyrMascot=function({stage}){
  const gid='mascot-body-'+Math.random().toString(36).slice(2,8);
  const root=document.createElement('div');root.className='mascot';root.setAttribute('aria-hidden','true');
  root.innerHTML=`<svg viewBox="0 0 300 300" fill="none">
  <defs><radialGradient id="${gid}" cx="38%" cy="28%" r="85%"><stop offset="0" style="stop-color:var(--m-light)"/><stop offset="1" style="stop-color:var(--m-main)"/></radialGradient></defs>
  <g class="m-rings" stroke="var(--m-main)" stroke-width="2"><circle cx="150" cy="158" r="100" opacity="0"/><circle cx="150" cy="158" r="100" opacity="0"/></g>
  <g class="m-letters" font-weight="800" text-anchor="middle" font-family="Inter,system-ui,sans-serif"></g>
  <g class="m-all"><g class="m-body">
    <path class="m-tail" d="M96 214 L82 262 L140 224 Z" fill="var(--m-main)"/>
    <rect x="70" y="92" width="160" height="136" rx="52" fill="url(#${gid})"/>
    <g class="m-hat"></g>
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
  const body=q('.m-body'),face=q('.m-face'),letterGroup=q('.m-letters'),hatGroup=q('.m-hat'),eyes=all('.m-eye'),pupils=all('.m-pupil'),sparks=all('.m-spark'),mouth=q('.m-mouth'),browL=q('.m-brow-l'),browR=q('.m-brow-r'),dots=all('.m-dots circle'),rings=all('.m-rings circle'),stars=all('.m-sparks path'),dotGroup=q('.m-dots'),starGroup=q('.m-sparks');
  const HATS={
    fr:'<ellipse cx="150" cy="94" rx="50" ry="14" fill="#d9534f"/><ellipse cx="162" cy="88" rx="38" ry="12" fill="#e8706c"/><rect x="148" y="72" width="6" height="12" rx="3" fill="#d9534f"/>',
    en:'<ellipse cx="150" cy="96" rx="60" ry="8" fill="#2d3748"/><path d="M104 95Q104 56 150 56Q196 56 196 95Z" fill="#3b4658"/><rect x="104" y="83" width="92" height="9" fill="#d9534f"/>',
    es:'<ellipse cx="150" cy="97" rx="80" ry="12" fill="#e8b04a"/><path d="M118 95Q120 52 150 52Q180 52 182 95Z" fill="#f2c25d"/><rect x="118" y="85" width="64" height="8" fill="#d9534f"/>',
    de:'<path d="M104 95Q110 62 150 58Q190 62 196 95Z" fill="#3f8f5a"/><ellipse cx="150" cy="96" rx="58" ry="9" fill="#2f6e44"/><path d="M178 72Q196 40 212 52Q196 58 184 76Z" fill="#ffb25e"/>',
    it:'<g stroke="#d7dde4" stroke-width="1.5" fill="#fff"><rect x="116" y="78" width="68" height="18" rx="3"/><circle cx="126" cy="68" r="16"/><circle cx="150" cy="58" r="19"/><circle cx="174" cy="68" r="16"/></g>',
    grad:'<polygon points="150,54 216,78 150,100 84,78" fill="#2d3748"/><rect x="128" y="90" width="44" height="12" rx="3" fill="#3b4658"/><line x1="208" y1="80" x2="208" y2="106" stroke="#ffb25e" stroke-width="3"/><circle cx="208" cy="109" r="4" fill="#ffb25e"/>',
  };
  const LETTERS={fr:['é','à','ç','œ','ê'],en:['A','th','Z','ing','?'],es:['ñ','¿','¡','á','ll'],de:['ä','ß','ü','ö','Z'],it:['à','gn','ò','ci','è'],pt:['ã','ç','õ','ê','á']};
  let language=null;
  const smooth={x:0,y:0,open:0,lean:0,look:0};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function mouthPath(open,smile){
    const w=24-open*5,left=150-w,right=150+w,line=188;
    return `M${left} ${line}Q150 ${line+smile*11-open*3} ${right} ${line}Q150 ${line+smile*11+open*34+3} ${left} ${line}Z`;
  }
  return {
    root,
    set hidden(value){root.hidden=value;},
    update({time,delta,state,volume,pointer,hue,quiet,language:code}){
      if(root.hidden)return;
      const lang=HATS[code]?code:'grad';
      if(lang!==language){language=lang;hatGroup.innerHTML=HATS[lang];const set=LETTERS[code]||['A','B','C','?','!'];letterGroup.innerHTML=set.map(letter=>`<text font-size="${letter.length>1?20:26}" fill="var(--m-main)" dominant-baseline="middle">${letter}</text>`).join('');}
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
      // Letters of the language orbit the bubble: calm at rest, close when listening, spinning when thinking, flung out by the voice.
      const letters=[...letterGroup.children],spin=t*(.35+(thinking?1.5:speaking?.6:0)),radius=(listening?96:112)+smooth.open*26;
      letters.forEach((letter,i)=>{const angle=spin+i*(Math.PI*2/letters.length),x=150+Math.cos(angle)*radius*1.12,y=162+Math.sin(angle)*radius*.78,depth=(Math.sin(angle)+1)/2;
        letter.setAttribute('transform',`translate(${x} ${y}) rotate(${Math.sin(t*1.3+i)*10})`);letter.setAttribute('opacity',String(.35+depth*.6));});
      // Thought bubble while thinking.
      dotGroup.style.opacity=String(smooth.look);dots.forEach((dot,i)=>dot.setAttribute('transform',`translate(0 ${Math.sin(t*3-i*.9)*3}) scale(${.8+Math.max(0,Math.sin(t*3-i*.9))*.35})`));
      // Sparkles fly out with the voice.
      starGroup.style.opacity=String(clamp(smooth.open*1.6,0,1));stars.forEach((star,i)=>star.setAttribute('transform',`translate(${(i%2?-1:1)*smooth.open*6} ${Math.sin(t*5+i)*4}) rotate(${t*40*(i%2?-1:1)} ${[52,255,235,66][i]} ${[110,123,246,252][i]})`));
      // Sound rings while listening or speaking.
      rings.forEach((ring,i)=>{const phase=((t*.7+i*.5)%1),active=(listening?.55:0)+smooth.open;ring.setAttribute('r',String(95+phase*70));ring.setAttribute('opacity',String(active*(1-phase)*.7));});
    },
  };
};
