'use strict';
// Practice streak: consecutive days with at least one message, computed from a set of local day keys.
window.ZephyrStreak=(()=>{
  const dayKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  function compute(days,today=new Date()){
    const set=days instanceof Set?days:new Set(days),cursor=new Date(today);let streak=0;
    if(!set.has(dayKey(cursor)))cursor.setDate(cursor.getDate()-1);
    while(set.has(dayKey(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}
    const week=Array.from({length:7},(_,i)=>{const d=new Date(today);d.setDate(today.getDate()-6+i);return set.has(dayKey(d));});
    return {streak,week,done:week.filter(Boolean).length};
  }
  return {dayKey,compute};
})();
