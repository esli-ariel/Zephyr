'use strict';
// Languages the application knows: names, speech locales and aliases. Unsupported languages are never guessed.
window.ZephyrVocabulary = (() => {
  const languages = {
    en:{name:'Anglais',profile:'anglais',speech:'en-GB',aliases:['en','english','anglais']},
    es:{name:'Espagnol',profile:'espagnol',speech:'es-ES',aliases:['es','spanish','espagnol','espanol']},
    de:{name:'Allemand',profile:'allemand',speech:'de-DE',aliases:['de','german','allemand','deutsch']},
    it:{name:'Italien',profile:'italien',speech:'it-IT',aliases:['it','italian','italien','italiano']},
    pt:{name:'Portugais',profile:'portugais',speech:'pt-BR',aliases:['pt','portuguese','portugais','portugues']},
    fr:{name:'Français',profile:'français',speech:'fr-FR',aliases:['fr','french','francais']},
  };
  function resolveLanguage(value){
    const normalized=String(value||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    return Object.keys(languages).find(code=>languages[code].aliases.includes(normalized)||new RegExp('^'+code+'[-_][a-z]{2}$').test(normalized))||null;
  }
  return {languages,resolveLanguage};
})();
