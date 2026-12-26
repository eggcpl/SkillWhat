// SkillWhat: exact DP across base-item combinations, birthday points and named variants.
// Each variant may be fitted to any of the four categories. "-none-" is always available.
(function(root){
  'use strict';
  function optimize(c){
    const {skills,equipment,categories,variants,natural,weights}=c;
    if(skills.length!==8||categories.length!==4||natural.length!==8||
      natural.some(v=>!Number.isFinite(v)||v<0||v>100))throw new Error('Invalid natural skills');
    const budget=Math.min(Math.max(0,Math.floor(c.budget||0)),natural.reduce((a,v)=>a+Math.floor(100-v),0));
    const pct=Number(c.percent)||0,mode=c.mode==='all'?'all':'primary',n=skills.length;
    const none=variants.find(v=>!v.skill),perSkill=skills.map(k=>variants.find(v=>v.skill===k));
    if(!none||perSkill.some(v=>!v))throw new Error('Incomplete gear variants');
    const size=(budget+1)*5,history=new Int16Array(size*n),old=new Float64Array(size),next=new Float64Array(size);
    const chosen=[],items=categories.map(k=>equipment[k]);
    let best=-Infinity,answer;
    // The integer shown by the skill card is authoritative. Tiny epsilon prevents
    // floating-point errors when the mathematical value is an exact integer.
    const real=(v)=>Math.min(110,Math.floor(v+1e-8));
    function score(i,raw){
      const shown=real(raw),cap=+(shown===110),waste=Math.max(0,raw-110);
      return mode==='all'
        ?cap*1e9+shown*1e6+shown*weights[i]*100-waste*.01
        :shown*weights[i]*1e6+cap*1e3+shown-waste*.01;
    }
    function evaluate(){
      const gear=skills.map(k=>chosen.reduce((a,it)=>a+(it.boosts[k]||0),0));
      old.fill(-Infinity);old[0]=0;
      for(let i=0;i<n;i++){
        next.fill(-Infinity);
        for(let p=0;p<=Math.min(budget,Math.floor(100-natural[i]));p++){
          const base=(natural[i]+p)*(1+pct/100)+gear[i];
          for(let b=0;b<=4;b++){
            const value=score(i,base+b*perSkill[i].amount)-b*1e-5;
            for(let j=0;j<=budget-p;j++)for(let k=0;k<=4-b;k++){
              const src=j*5+k,dst=src+5*p+b,v=old[src]+value;
              if(v>next[dst]){next[dst]=v;history[i*size+dst]=5*p+b;}
            }
          }
        }
        old.set(next);
      }
      let pos=5*budget;
      for(let b=1;b<=4;b++)if(old[5*budget+b]>old[pos])pos=5*budget+b;
      if(old[pos]<=best)return;
      best=old[pos];
      const add={},plus=[],values={},rawValues={},boosts={};
      let waste=0;
      for(let i=n-1;i>=0;i--){
        const step=history[i*size+pos],p=Math.floor(step/5),b=step%5;
        pos-=step;const key=skills[i];
        add[key]=p;
        for(let j=0;j<b;j++)plus.push(perSkill[i]);
        boosts[key]=gear[i]+b*perSkill[i].amount;
        const raw=(natural[i]+p)*(1+pct/100)+boosts[key];
        rawValues[key]=raw;values[key]=real(raw);waste+=Math.max(0,raw-110)-Math.max(0,(natural[i]+p)*(1+pct/100)-110);
      }
      while(plus.length<4)plus.push(none);
      answer={add,chosen:[...chosen],plus,values,rawValues,boosts,used:budget,
        total:Object.values(values).reduce((a,b)=>a+b,0),
        capped:Object.values(values).filter(v=>v===110).length,waste:Math.max(0,waste),mode,percent:pct};
    }
    function visit(i){
      if(i===4){evaluate();return;}
      for(const item of items[i]){chosen[i]=item;visit(i+1)}
    }
    visit(0);return answer;
  }
  const api={optimize};
  if(typeof module!=='undefined')module.exports=api;else root.SkillWhatGear=api;
})(globalThis);
