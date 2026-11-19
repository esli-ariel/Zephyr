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
