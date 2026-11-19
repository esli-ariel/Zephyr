const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {runInNewContext}=require('node:vm');const {join}=require('node:path');
const window={};runInNewContext(readFileSync(join(__dirname,'../streak.js'),'utf8'),{window});
const {dayKey,compute}=window.ZephyrStreak;
const today=new Date(2026,10,19,12,0,0);
const ago=n=>{const d=new Date(today);d.setDate(d.getDate()-n);return dayKey(d);};

test('The streak counts consecutive days ending today',()=>{
  const result=compute(new Set([ago(0),ago(1),ago(2)]),today);
  assert.equal(result.streak,3);assert.equal(result.done,3);assert.deepEqual(Array.from(result.week).slice(-3),[true,true,true]);
});
test('Missing today does not break a streak that ended yesterday',()=>{assert.equal(compute(new Set([ago(1),ago(2)]),today).streak,2);});
test('A gap resets the streak and an empty history gives zero',()=>{
  assert.equal(compute(new Set([ago(0),ago(2),ago(3)]),today).streak,1);
  assert.equal(compute(new Set(),today).streak,0);assert.equal(compute([ago(5)],today).streak,0);
});
test('The week strip covers seven days, oldest first, across month and year boundaries',()=>{
  const newYear=new Date(2027,0,2,9,0,0),keys=[dayKey(newYear),dayKey(new Date(2027,0,1)),dayKey(new Date(2026,11,31))];
  const result=compute(new Set(keys),newYear);assert.equal(result.streak,3);assert.equal(result.week.length,7);assert.equal(result.week[6],true);
});
