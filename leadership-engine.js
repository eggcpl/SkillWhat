// SkillWhat career forecast. LP fractions are exact multiples of 0.25.
(function(root){
  'use strict';
  const leagueDays = new Set([4,5,8,9,10,11,12,15,16,17,18,19,22,23,24,25,26,29]);
  const calendar = Array.from({length:35},(_,i)=>{
    const day=i+1, league=+leagueDays.has(day), ladder=+(day>=4&&day<=29);
    const championship=day===17||day===20?3:0, lockdown=day===32?3:0;
    return {day,league,ladder,championship,lockdown,baseXP:league*24+ladder*7+(championship+lockdown)*12};
  });
  const dateAt=n=>({season:1+Math.floor(n/35),day:1+n%35});
  const boost=ls=>Math.min(25,Math.max(0,ls))/5;
  function gain(age,d,c){
    if(age>=c.retire)return 0;
    if(c.mode==='xp'){
      if(age<20)return 57;
      const [l,a,t]=age<25?[30,10,15]:age<30?[26,8,14]:age<37?[22,6,12]:[12,4,10];
      return d.league*l+d.ladder*a+(d.championship+d.lockdown)*t;
    }
    const leader=age<20?c.academyLeader!==false:c.seniorLeader!==false;
    return leader?(age<20?28:d.baseXP)*(c.extra?1.25:1):0;
  }
  function project(c){
    const start=(c.season-1)*35+c.day-1;
    const birthday=start+((c.birthday-c.day+35)%35||35);
    const ageAt=n=>c.age+1+Math.floor((n-birthday)/35);
    const end=c.age>=c.retire?start:birthday+(c.retire-c.age-1)*35;
    const first=start+(c.includeToday?0:1);
    let points=c.level*500+c.xp;
    const milestones=[],days=calendar.map(d=>{
      const n=start-c.day+d.day,age=ageAt(n);
      return {...d,age,points:gain(age,d,c),included:n>=first&&n<end};
    });
    for(let n=first;n<end;n++){
      const age=ageAt(n),prev=Math.floor(points/500);
      points+=gain(age,calendar[n%35],c);
      const level=Math.floor(points/500);
      if(level>prev)milestones.push({level,age,offset:n-start,...dateAt(n)});
    }
    return {milestones,days,careerLevel:Math.floor(points/500),remainder:points%500,
      remainingSeason:days.reduce((a,d)=>a+(d.included?d.points:0),0),
      seasonXP:days.reduce((a,d)=>a+d.points,0),retirement:{...dateAt(end),offset:end-start},
      target:milestones.find(m=>m.level===25)};
  }
  const api={calendar,project,boost,gain,perSeason:extra=>722*(extra?1.25:1)};
  if(typeof module!=='undefined')module.exports=api;else root.SkillWhatLeadership=api;
})(globalThis);
