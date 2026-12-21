const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {join}=require('node:path');
const window={};
runInNewContext(readFileSync(join(__dirname,'../visual-vocabulary.js'),'utf8'),{window});
const {languages,resolveLanguage}=window.ZephyrVocabulary;

test('Profile languages resolve across accents, names and locales',()=>{
  for(const [input,expected] of [['English','en'],['anglais','en'],['EN-us','en'],['Español','es'],['de_DE','de'],['Português','pt'],['français','fr'],['Italiano','it']])assert.equal(resolveLanguage(input),expected);
});
test('Unknown or missing profile languages never become an English translation',()=>{
  for(const input of [null,undefined,'','bambara','wolof','en-unknown'])assert.equal(resolveLanguage(input),null);
});
test('Every language has a name, a speech locale and aliases',()=>{for(const [code,item] of Object.entries(languages)){assert.ok(item.name&&item.speech&&item.aliases.includes(code),code);assert.match(item.speech,/^[a-z]{2}-[A-Z]{2}$/);}});
