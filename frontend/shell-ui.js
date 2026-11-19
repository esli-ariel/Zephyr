'use strict';
// Bottom tab bar for phones: the three main destinations stay one thumb away.
// Each tab forwards to the matching sidebar control, so routing and state stay in one place.
(function(){
  const items=[
    {id:'nav-conversation',label:'Parler',icon:'<path d="M20 11a8 8 0 0 1-8 8H5l-3 3v-10a9 9 0 0 1 18-1Z"/><path d="M7 9h8M7 13h5"/>'},
    {id:'sidebar-learning',label:'Parcours',icon:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 8 1 1 2-2M13 8h4M7 13h10M7 17h7"/>'},
    {id:'nav-profile',label:'Profil',icon:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'},
  ];
  const bar=document.createElement('nav');bar.className='tabbar';bar.setAttribute('aria-label','Navigation rapide');
  const sync=()=>{for(const button of bar.querySelectorAll('button')){const source=document.getElementById(button.dataset.target);if(!source)continue;
    button.disabled=!!source.disabled;if(source.getAttribute('aria-current')==='page')button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}};
  for(const item of items){
    const button=document.createElement('button');button.type='button';button.dataset.target=item.id;
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg><span>${item.label}</span>`;
    button.addEventListener('click',()=>document.getElementById(item.id)?.click());bar.append(button);
  }
  document.body.append(bar);
  const observer=new MutationObserver(sync);
  for(const item of items){const source=document.getElementById(item.id);if(source)observer.observe(source,{attributes:true,attributeFilter:['aria-current','disabled']});}
  sync();
})();

// ---------------------------------------------------------------------------
// Daily comfort: one clear gesture on the home screen, a calm "More" menu,
// a rotating invitation, today's session up front, keyboard and haptics.
(function(){
  const $=id=>document.getElementById(id);
  const actions=document.querySelector('.voice-actions'),mic=$('mic');if(!actions||!mic)return;

  // 1. Secondary voice controls live in a disclosure instead of crowding the microphone.
  const more=document.createElement('div');more.className='more-menu';more.id='more-menu';more.hidden=true;
  const appearance=document.querySelector('.presence-switch');if(appearance)more.append(appearance);
  for(const id of ['continuous-voice','open-voice-settings','open-companion','demo']){const node=$(id);if(node)more.append(node);}
  const toggle=document.createElement('button');toggle.type='button';toggle.className='more-toggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','more-menu');toggle.innerHTML='<span aria-hidden="true">⋯</span> Plus d’options';
  const setMore=open=>{more.hidden=!open;toggle.setAttribute('aria-expanded',String(open));};
  toggle.addEventListener('click',()=>setMore(more.hidden));
  mic.after(toggle);actions.append(more);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!more.hidden)setMore(false);});

  // 2. A rotating invitation under the title (one short line).
  const invite=document.querySelector('.intro p');
  if(invite){
    const lines=['Qu’avez-vous envie de dire aujourd’hui ?','Parlez, Zéphyr vous écoute.','Une phrase suffit pour commencer.','Dites-moi comment s’est passée votre journée.'];let index=0;
    invite.removeAttribute('class');invite.textContent=lines[0];invite.classList.add('invite');
    setInterval(()=>{if(document.hidden)return;index=(index+1)%lines.length;invite.classList.add('invite-out');setTimeout(()=>{invite.textContent=lines[index];invite.classList.remove('invite-out');},260);},7000);
  }

  // 3. Today's session moves to the top of the home screen.
  const daily=$('daily-session'),intro=document.querySelector('.intro');if(daily&&intro)intro.after(daily);

  // 4. Space starts or stops listening when no field has the focus; a short vibration confirms the tap.
  document.addEventListener('keydown',event=>{
    if(event.code!=='Space'||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
    const target=event.target,tag=target?.tagName;if(['INPUT','TEXTAREA','SELECT','BUTTON','A'].includes(tag)||target?.isContentEditable||document.querySelector('dialog[open]'))return;
    if(mic.disabled)return;event.preventDefault();mic.click();
  });
  mic.addEventListener('click',()=>{try{navigator.vibrate?.(12);}catch{}});
})();

// ---------------------------------------------------------------------------
// Onboarding: three quick choices on the first visit, then Zéphyr starts the lesson.
(function(){
  const KEY='zephyr.onboarded',$=id=>document.getElementById(id);
  try{if(localStorage.getItem(KEY))return;}catch{return;}
  const steps=[
    {title:'Quelle langue voulez-vous explorer ?',key:'langue',options:[['l’anglais','Anglais','🇬🇧'],['l’espagnol','Espagnol','🇪🇸'],['l’allemand','Allemand','🇩🇪'],['l’italien','Italien','🇮🇹'],['le portugais','Portugais','🇵🇹'],['le français','Français','🇫🇷']]},
    {title:'Quel est votre niveau ?',key:'niveau',options:[['débutant','Débutant','🌱'],['intermédiaire','Intermédiaire','🌿'],['avancé','Avancé','🌳']]},
    {title:'Pourquoi apprenez-vous ?',key:'objectif',options:[['voyager','Voyager','✈️'],['travailler','Travail','💼'],['converser au quotidien','Conversation','💬'],['préparer un examen','Examen','🎓']]},
  ];
  const answers={};let index=0,shown=false;
  const dialog=document.createElement('dialog');dialog.className='onboarding';dialog.setAttribute('aria-labelledby','onboarding-title');
  const finish=skip=>{try{localStorage.setItem(KEY,'1');}catch{}dialog.close();
    if(skip||!answers.langue)return;
    const prompt=`Je souhaite apprendre ${answers.langue}. Mon niveau est ${answers.niveau||'débutant'} et mon objectif est de ${answers.objectif||'converser au quotidien'}. Peux-tu m’aider à commencer ?`;
    const field=$('message'),send=$('send');if(field&&send){field.value=prompt;field.dispatchEvent(new Event('input',{bubbles:true}));send.click();}};
  function render(){
    const step=steps[index];dialog.replaceChildren();
    const card=document.createElement('div');card.className='onboarding-card';
    const dots=steps.map((_,i)=>`<i class="${i<=index?'on':''}"></i>`).join('');
    card.innerHTML=`<div class="onboarding-top"><img src="/ui/logo.svg" alt="" width="36" height="36"><span class="onboarding-steps" aria-label="Étape ${index+1} sur ${steps.length}">${dots}</span></div><h2 id="onboarding-title" tabindex="-1">${step.title}</h2><div class="onboarding-options"></div><div class="onboarding-foot"><button type="button" class="onboarding-skip">Passer</button></div>`;
    const list=card.querySelector('.onboarding-options');
    for(const [value,label,icon] of step.options){const button=document.createElement('button');button.type='button';button.innerHTML=`<span aria-hidden="true">${icon}</span><span>${label}</span>`;button.addEventListener('click',()=>{answers[step.key]=value;if(index<steps.length-1){index++;render();}else finish(false);});list.append(button);}
    card.querySelector('.onboarding-skip').addEventListener('click',()=>finish(true));
    dialog.append(card);card.querySelector('h2').focus();
  }
  document.body.append(dialog);
  const gate=$('open-learning');
  const check=()=>{if(shown||!gate||gate.disabled)return;shown=true;setTimeout(()=>{if(document.querySelector('dialog[open]'))return;render();dialog.showModal();},900);};
  if(gate){new MutationObserver(check).observe(gate,{attributes:true,attributeFilter:['disabled']});check();}
})();

// ---------------------------------------------------------------------------
// Rhythm and comfort: streak of practice days, spoken captions, interface sounds, reduced motion.
(function(){
  const $=id=>document.getElementById(id);
  const read=(key,fallback)=>{try{const value=localStorage.getItem(key);return value===null?fallback:value;}catch{return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  const more=$('more-menu');

  // Streak: days on which a message was sent from this device (kept locally, never uploaded).
  const dayKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const days=()=>{try{return new Set(JSON.parse(read('zephyr.days','[]')));}catch{return new Set();}};
  const chip=document.createElement('div');chip.className='streak';chip.hidden=true;
  const tools=document.querySelector('.header-tools');if(tools)tools.prepend(chip);
  function renderStreak(){
    const set=days(),today=new Date();let streak=0;const cursor=new Date(today);
    if(!set.has(dayKey(cursor)))cursor.setDate(cursor.getDate()-1);
    while(set.has(dayKey(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}
    const week=Array.from({length:7},(_,i)=>{const d=new Date(today);d.setDate(today.getDate()-6+i);return set.has(dayKey(d));});
    const done=week.filter(Boolean).length;
    chip.hidden=!set.size;chip.title=`${streak} jour${streak>1?'s':''} d’affilée · ${done}/7 jours cette semaine (sur cet appareil)`;
    chip.innerHTML=`<span aria-hidden="true">🔥</span><span>${streak} jour${streak>1?'s':''}</span><span class="streak-dots" aria-hidden="true">${week.map(on=>`<i class="${on?'on':''}"></i>`).join('')}</span>`;
    chip.setAttribute('aria-label',chip.title);
  }
  const mark=()=>{const set=days();set.add(dayKey(new Date()));write('zephyr.days',JSON.stringify([...set].sort().slice(-60)));renderStreak();};
  $('send')?.addEventListener('click',()=>{if($('message')?.value.trim())mark();});
  renderStreak();

  // Toggles live in the « Plus d'options » menu.
  function toggle(label,key,fallback,apply){
    const button=document.createElement('button');button.type='button';button.className='chip-toggle';
    let on=read(key,fallback?'1':'0')==='1';
    const paint=()=>{button.setAttribute('aria-pressed',String(on));button.textContent=label;apply(on);};
    button.addEventListener('click',()=>{on=!on;write(key,on?'1':'0');paint();});paint();more?.append(button);return ()=>on;
  }
  const soundsOn=toggle('Sons','zephyr.sounds',true,()=>{});
  const captionsOn=toggle('Sous-titres','zephyr.captions',true,on=>{if(!on)caption?.classList.remove('on');});
  toggle('Réduire les animations','zephyr.reduceMotion',false,on=>{if(on)document.documentElement.dataset.motion='reduced';else delete document.documentElement.dataset.motion;});

  // Spoken captions: the reply is shown under the companion while it speaks.
  const stage=document.querySelector('.orb-stage'),caption=document.createElement('p');caption.className='voice-caption';caption.setAttribute('aria-hidden','true');stage?.append(caption);
  let hideTimer=0;
  new MutationObserver(()=>{
    const state=document.body.dataset.voiceState;clearTimeout(hideTimer);
    if(state==='speaking'&&captionsOn()){const replies=document.querySelectorAll('#messages .message.assistant p'),text=replies[replies.length-1]?.textContent.trim();
      if(text){const plain=text.replace(/```[\s\S]*?```/g,' ').replace(/[*_`#>~|]/g,'').replace(/^\s*[-•]\s+/gm,'').replace(/\p{Extended_Pictographic}/gu,'').replace(/\s+/g,' ').trim();
        const limit=innerWidth<600?88:140;caption.textContent=plain.length>limit?plain.slice(0,limit-3).replace(/\s+\S*$/,'')+'…':plain;caption.classList.add('on');}}
    else hideTimer=setTimeout(()=>caption.classList.remove('on'),700);
  }).observe(document.body,{attributes:true,attributeFilter:['data-voice-state']});

  // Interface sounds: a soft rising blip when listening starts, a falling one when it stops.
  let audio=null;
  const blip=(from,to)=>{if(!soundsOn())return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();const now=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(to,now+.11);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.06,now+.02);gain.gain.exponentialRampToValueAtTime(.0001,now+.16);
    osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+.18);}catch{}};
  const mic=$('mic');if(mic){let previous=mic.getAttribute('aria-pressed');
    new MutationObserver(()=>{const next=mic.getAttribute('aria-pressed');if(next===previous)return;previous=next;if(next==='true')blip(520,880);else blip(760,420);}).observe(mic,{attributes:true,attributeFilter:['aria-pressed']});}
})();
