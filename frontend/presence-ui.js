'use strict';
window.ZephyrPresenceMode={normalize:value=>value==='humanoid'?'humanoid':'points'};
window.ZephyrPresenceUI=function({stage,vocabulary,onChange}){
  const key='zephyr.visualMode';let mode='points',renderer=null,lastSync='';
  try{mode=window.ZephyrPresenceMode.normalize(localStorage.getItem(key));}catch{}
  const controls=document.createElement('div');controls.className='presence-switch';controls.setAttribute('role','group');controls.setAttribute('aria-label','Apparence de Zéphyr');
  controls.innerHTML='<button type="button" data-presence="points" aria-pressed="true">Points</button><button type="button" data-presence="humanoid" aria-pressed="false">Mascotte</button>';
  document.querySelector('.voice-actions').before(controls);
  const mascot=window.ZephyrMascot({stage});
  function sync(){const next=mode+'|'+!!renderer?.ready;if(lastSync===next)return;lastSync=next;document.body.dataset.visualMode=mode;stage.classList.toggle('webgl-ready',!!renderer?.ready);stage.dataset.renderer=renderer?.ready?'webgl':'canvas';mascot.hidden=mode!=='humanoid';for(const button of controls.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.presence===mode));}
  controls.addEventListener('click',event=>{const button=event.target.closest('[data-presence]');if(!button)return;mode=window.ZephyrPresenceMode.normalize(button.dataset.presence);try{localStorage.setItem(key,mode);}catch{}sync();onChange(mode);});sync();
  import('/ui/presence-3d.mjs?v=0.9.13-orb').then(module=>{try{renderer=module.createPresenceScene({stage,vocabulary,onReady:sync,onUnavailable:sync});sync();}catch{sync();}}).catch(()=>sync());
  window.addEventListener('pagehide',event=>{if(!event.persisted)renderer?.dispose();});
  return {get mode(){return mode;},render(frame){sync();if(mode==='humanoid')mascot.update(frame);if(renderer?.ready)return renderer.render({...frame,mode});return mode==='humanoid';}};
};
