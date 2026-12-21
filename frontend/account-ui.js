'use strict';
window.ZephyrAccountUI=function({request,onSignedIn,onSignedOut}){
  const dialog=document.createElement('dialog');dialog.className='learning-dialog account-dialog';dialog.id='account-dialog';dialog.setAttribute('aria-labelledby','account-title');
  dialog.innerHTML=`<div class="auth-layout"><aside class="auth-story" aria-label="Zéphyr, compagnon de langues"><a class="auth-wordmark" href="/ui/"><img src="/ui/logo.svg" alt="" width="36" height="36"><b>Zéphyr</b></a><div class="auth-constellation" aria-hidden="true"><i></i><i></i><i></i><i></i><span>z</span></div><div class="auth-story-copy"><span class="auth-eyebrow">UN NOUVEAU SOUFFLE</span><h3>Le monde s’ouvre.<br>À vous de parler.</h3><p>Un compagnon pour apprendre,<br>une conversation à la fois.</p></div><div class="auth-story-foot"><span></span> À VOTRE RYTHME, CHAQUE JOUR</div></aside>
  <section class="auth-main"><button type="button" id="account-close" aria-label="Fermer la fenêtre de compte">×</button><div class="auth-mobile-brand"><img src="/ui/logo.svg" alt="" width="34" height="34"><b>Zéphyr</b><span>Votre compagnon de langues</span></div><header class="auth-heading"><span class="auth-eyebrow">VOTRE ESPACE PERSONNEL</span><h2 id="account-title">Ravi de vous retrouver.</h2><p id="account-subtitle">Reprenez là où votre dernière conversation s’est arrêtée.</p></header><nav id="account-tabs" class="account-tabs" aria-label="Accès au compte"><button id="account-login-tab" type="button" aria-pressed="true">Connexion</button><button id="account-register-tab" type="button" aria-pressed="false">Inscription</button></nav><p id="account-status" class="learning-status" role="status"></p><div id="account-content"></div><div class="auth-bottom"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg> Un espace personnel pour votre apprentissage.</div></section></div>`;
  document.body.append(dialog);const $=id=>dialog.querySelector('#'+id),content=$('account-content'),status=$('account-status'),button=document.getElementById('account-button');
  let user=null,busy=false,draftEmail='',authenticationRequired=true,options={email_delivery:false,email_verification_required:false},linkMode=null,resetToken='',lastMode='login';
  request('/api/auth/options',{},false).then(value=>{options=value;if(dialog.open&&!busy&&!user&&['login','register'].includes(lastMode))show(lastMode);}).catch(()=>{});
  const text=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;return node;};
  const eye=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  function passwordField(id,label,autocomplete,min,help=''){
    return `<div class="auth-field"><label for="${id}">${label}</label><div class="auth-password"><input id="${id}" ${id==='account-password'?'name="password"':''} type="password" autocomplete="${autocomplete}" minlength="${min}" maxlength="128" ${help?'aria-describedby="account-password-help"':''} required><button type="button" class="password-toggle" data-password-target="${id}" aria-controls="${id}" aria-label="Afficher ${id==='account-confirm'?'la confirmation du mot de passe':'le mot de passe'}" aria-pressed="false">${eye}</button></div>${help?`<p id="account-password-help" class="auth-field-help">${help}</p>`:''}</div>`;
  }
  function message(value,error=false){status.textContent=value;status.classList.toggle('error',error);}
  function setBusy(value){busy=value;content.querySelectorAll('button,input').forEach(node=>node.disabled=value);$('account-login-tab').disabled=value;$('account-register-tab').disabled=value;dialog.classList.toggle('auth-busy',value);}
  function heading(title,subtitle){$('account-title').textContent=title;$('account-subtitle').textContent=subtitle;$('account-tabs').hidden=true;}
  function action(label,handler,primary=false){const node=text('button',label);node.type='button';node.className=primary?'learning-primary auth-submit':'auth-link';node.addEventListener('click',handler);return node;}
  async function post(path,body,pending){setBusy(true);message(pending);try{return await request(path,{method:'POST',body:JSON.stringify(body)},false);}finally{setBusy(false);}}
  function special(mode){
    if(mode==='pending'){
      heading('Vérifiez votre boîte mail.','Un lien de confirmation vous attend à '+draftEmail+'.');
      content.append(text('p','Ouvrez le lien reçu pour activer votre compte, puis connectez-vous. Pensez à regarder dans vos courriers indésirables.'));
      content.append(action('Renvoyer le lien',async()=>{try{await post('/api/auth/resend-verification',{email:draftEmail},'Envoi…');message('Si ce compte attend une confirmation, un nouveau lien vient d’être envoyé.');}catch(error){message(error.message,true);}}),action('Retour à la connexion',()=>show('login')));
      return;
    }
    const reset=mode==='reset';
    heading(reset?'Nouveau mot de passe.':'Mot de passe oublié.',reset?'Choisissez un mot de passe d’au moins 8 caractères.':'Nous vous envoyons un lien valable une heure.');
    const form=document.createElement('form');form.className='account-form';
    form.innerHTML=reset?passwordField('account-password','Nouveau mot de passe','new-password',8,'8 caractères minimum.')+passwordField('account-confirm','Confirmer le mot de passe','new-password',8):'<div class="auth-field"><label for="account-email">Adresse e-mail</label><input id="account-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="vous@exemple.com" required></div>';
    form.insertAdjacentHTML('beforeend','<button class="learning-primary auth-submit" type="submit"><span>'+(reset?'Enregistrer':'Envoyer le lien')+'</span><span aria-hidden="true">↗</span></button>');
    content.append(form);if(!reset)$('account-email').value=draftEmail;
    form.querySelectorAll('[data-password-target]').forEach(toggle=>toggle.addEventListener('click',()=>{const input=$(toggle.dataset.passwordTarget),visible=input.type==='password';input.type=visible?'text':'password';toggle.setAttribute('aria-pressed',String(visible));}));
    const back=document.createElement('div');back.className='auth-switch';back.append(action('Retour à la connexion',()=>{linkMode=null;resetToken='';show('login');}));content.append(back);
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(busy||!form.reportValidity())return;
      try{
        if(reset){
          if($('account-password').value!==$('account-confirm').value){message('Les deux mots de passe ne correspondent pas.',true);return;}
          await post('/api/auth/reset-password',{token:resetToken,password:$('account-password').value},'Enregistrement…');
          linkMode=null;resetToken='';show('login');message('Mot de passe mis à jour. Connectez-vous avec le nouveau.');
        }else{
          draftEmail=$('account-email').value.trim();
          await post('/api/auth/forgot-password',{email:draftEmail},'Envoi…');
          message('Si un compte existe pour cette adresse, un lien vient d’être envoyé. Il est valable une heure.');
        }
      }catch(error){message(error.message,true);}
      finally{if($('account-password'))$('account-password').value='';if($('account-confirm'))$('account-confirm').value='';}
    });
    $(reset?'account-password':'account-email').focus();
  }
  function show(mode='login'){
    if(busy)return;lastMode=mode;if($('account-email'))draftEmail=$('account-email').value;message('');content.replaceChildren();
    $('account-tabs').hidden=!!user||!authenticationRequired;
    if(authenticationRequired&&!user&&['forgot','reset','pending'].includes(mode)){special(mode);if(!dialog.open)dialog.showModal();return;}
    if(!authenticationRequired){$('account-title').textContent='Votre profil local.';$('account-subtitle').textContent='Votre parcours est conservé sur cette installation.';content.append(text('p','Cette installation utilise un profil local. La connexion à un compte n’y est pas activée.'));}
    else if(user){
      $('account-title').textContent='Votre espace vous attend.';$('account-subtitle').textContent='Vous êtes connecté à votre compte Zéphyr.';content.append(text('h3',user.name),text('p',user.email));
      if(options.email_delivery&&user.email_verified===false){content.append(text('p','Adresse e-mail non confirmée.'),action('Renvoyer le lien de confirmation',async()=>{try{await post('/api/auth/resend-verification',{email:user.email},'Envoi…');message('Un nouveau lien vient d’être envoyé.');}catch(error){message(error.message,true);}}));}
      const logout=text('button','Se déconnecter');logout.className='learning-primary auth-submit';logout.type='button';content.append(logout);
      logout.addEventListener('click',async()=>{setBusy(true);message('Déconnexion…');try{await request('/api/auth/logout',{method:'POST'},false);onSignedOut();}catch(error){message(error.message,true);}finally{setBusy(false);}});
    }else{
      const signup=mode==='register';$('account-title').textContent=signup?'Une nouvelle aventure.':'Ravi de vous retrouver.';
      $('account-subtitle').textContent=signup?'Créez votre espace et faites le premier pas.':'Reprenez là où votre dernière conversation s’est arrêtée.';
      $('account-login-tab').setAttribute('aria-pressed',String(!signup));$('account-register-tab').setAttribute('aria-pressed',String(signup));
      const form=document.createElement('form');form.className='account-form';
      form.innerHTML=`${signup?'<div class="auth-field"><label for="account-name">Votre prénom</label><input id="account-name" name="name" autocomplete="given-name" maxlength="100" placeholder="Comment vous appelez-vous ?" required></div>':''}
        <div class="auth-field"><label for="account-email">Adresse e-mail</label><input id="account-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="vous@exemple.com" required></div>
        ${passwordField('account-password','Mot de passe',signup?'new-password':'current-password',signup?8:1,signup?'8 caractères minimum. Les phrases de passe sont aussi acceptées.':'')}
        ${signup?passwordField('account-confirm','Confirmer le mot de passe','new-password',8):''}
        <button class="learning-primary auth-submit" type="submit"><span>${signup?'Créer mon compte':'Me connecter'}</span><span aria-hidden="true">↗</span></button>`;
      content.append(form);$('account-email').value=draftEmail;
      form.querySelectorAll('[data-password-target]').forEach(toggle=>toggle.addEventListener('click',()=>{const input=$(toggle.dataset.passwordTarget),visible=input.type==='password';input.type=visible?'text':'password';toggle.setAttribute('aria-pressed',String(visible));toggle.setAttribute('aria-label',(visible?'Masquer ':'Afficher ')+(input.id==='account-confirm'?'la confirmation du mot de passe':'le mot de passe'));}));
      const switchLine=document.createElement('div');switchLine.className='auth-switch';switchLine.append(text('span',signup?'Vous avez déjà un compte ?':'Pas encore de compte ?'));
      const toggle=text('button',signup?'Se connecter':'Créer un compte');toggle.type='button';toggle.addEventListener('click',()=>show(signup?'login':'register'));switchLine.append(toggle);content.append(switchLine);
      if(!signup&&options.email_delivery){const forgot=action('Mot de passe oublié ?',()=>show('forgot'));const line=document.createElement('div');line.className='auth-switch';line.append(forgot);content.append(line);}
      const note=text('p',signup?(options.email_verification_required?'Un e-mail de confirmation vous sera envoyé : ouvrez son lien avant votre première connexion.':options.email_delivery?'Votre compte est utilisable immédiatement. Un e-mail de confirmation vous sera envoyé.':'Votre compte est utilisable immédiatement. Aucun e-mail de confirmation n’est envoyé.'):options.email_delivery?'Vous pouvez réinitialiser votre mot de passe par e-mail.':'La réinitialisation du mot de passe par e-mail n’est pas configurée sur cette installation.');note.className='auth-note';content.append(note);
      form.addEventListener('submit',async event=>{
        event.preventDefault();if(busy||!form.reportValidity())return;
        const password=$('account-password').value;
        if(signup&&password!==$('account-confirm').value){message('Les deux mots de passe ne correspondent pas.',true);$('account-confirm').focus();return;}
        const payload={email:$('account-email').value.trim(),password};if(signup)payload.name=$('account-name').value.trim();
        setBusy(true);message(signup?'Création de votre compte…':'Connexion…');
        try{const data=await request('/api/auth/'+(signup?'register':'login'),{method:'POST',body:JSON.stringify(payload)},false);if(data.verification_required){draftEmail=payload.email;busy=false;show('pending');return;}onSignedIn();}
        catch(error){if(!signup&&error.status===403){draftEmail=payload.email;busy=false;show('pending');message(error.message,true);}else message(error.message,true);}
        finally{if($('account-password'))$('account-password').value='';if($('account-confirm'))$('account-confirm').value='';setBusy(false);}
      });
    }
    if(!dialog.open)dialog.showModal();
    if(!user&&authenticationRequired)$(mode==='register'?'account-name':'account-email').focus();
  }
  async function handleLink(){
    const match=/^#(verify-email|reset-password)=([A-Za-z0-9_-]{10,256})$/.exec(location.hash);if(!match)return false;
    history.replaceState(null,'',location.pathname+location.search);  // le jeton ne reste pas dans la barre d'adresse
    if(match[1]==='reset-password'){linkMode='reset';resetToken=match[2];show('reset');return true;}
    linkMode='verify';heading('Confirmation de l’adresse.','');content.replaceChildren();if(!dialog.open)dialog.showModal();
    try{await post('/api/auth/verify-email',{token:match[2]},'Vérification…');message('Adresse e-mail confirmée.');content.append(text('p','Merci, votre adresse est confirmée.'),action('Continuer',()=>{linkMode=null;location.reload();},true));}
    catch(error){message(error.message,true);content.append(action('Retour à la connexion',()=>{linkMode=null;show('login');}));}
    return true;
  }
  $('account-close').addEventListener('click',()=>{linkMode=null;dialog.close();});
  $('account-login-tab').addEventListener('click',()=>show('login'));$('account-register-tab').addEventListener('click',()=>show('register'));
  dialog.addEventListener('close',()=>{dialog.querySelectorAll('#account-password,#account-confirm').forEach(input=>{input.value='';input.type='password';});});
  button.addEventListener('click',()=>show());
  return {show,handleLink,linkActive:()=>!!linkMode,setSession(session){authenticationRequired=true;user=session?.user||null;button.setAttribute('aria-label',user?'Ouvrir mon compte':'Se connecter ou créer un compte');document.getElementById('account-button-label').textContent=user?(user.name||'Mon compte'):'Se connecter';},setLegacy(){authenticationRequired=false;button.hidden=false;button.setAttribute('aria-label','Informations du profil local');document.getElementById('account-button-label').textContent='Profil local';}};
};
