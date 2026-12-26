// SkillWhat projections, independent of the UI. Daily gain is a total skill-point
// estimate. The unknown senior ages are interpolated, and random decay is modeled
// as equal expected loss per skill, not as the game's actual random sequence.
(function(root){
  'use strict';
  const tiers=[50,100,200,400,600,800],boosts=[0,.5,1,3,5,6,8,6];
  const names=['None','Small','Medium','Big','Gold','Platinum','Diamond','Fire'];
  const birthdayOffset=(day,birthday)=>(birthday-day+35)%35||35;
  const ageAt=(age,day,birthday,offset)=>age+1+Math.floor((offset-birthdayOffset(day,birthday))/35);
  const untilAge=(age,day,birthday,target)=>target<=age?0:birthdayOffset(day,birthday)+(target-age-1)*35;
  const trainingRate=age=>age<16?1.95:age<19?1.83:1.73;
  const anchors=[[20,1.14],[30,.84],[31,.78],[37,.72],[39,.72]];
  function seniorRate(age,constant){
    if(Number.isFinite(constant))return Math.max(0,constant);
    for(let i=1;i<anchors.length;i++)if(age<=anchors[i][0]){
      const [a,x]=anchors[i-1],[b,y]=anchors[i];return x+(y-x)*(age-a)/(b-a);
    }
    return anchors.at(-1)[1];
  }
  function academy(c){
    let days=0,training=0;const byAge={};
    for(let i=c.includeToday?0:1;i<untilAge(c.age,c.day,c.birthday,20);i++){
      const a=ageAt(c.age,c.day,c.birthday,i),v=trainingRate(a);
      days++;training+=v;byAge[a]=(byAge[a]||0)+1;
    }
    return {days,training,byAge};
  }
  function heartTier(games,c){
    const mult=c.anti?1.25:c.loyal?.75:1;
    let tier=tiers.filter(n=>games+1e-8>=Math.floor(n*mult)).length;
    if(c.fire&&boosts[tier]<6)tier=7;
    return {tier,boost:boosts[tier],name:names[tier]};
  }
  function gamesOn(c,calendar,offset){
    const a=ageAt(c.age,c.day,c.birthday,offset),d=calendar[(c.day-1+offset)%35];
    return a<20?(c.academyGames||0)/35:d.league+d.ladder+d.championship+d.lockdown;
  }
  function heart(c,calendar){
    let games=Math.max(0,c.games||0);
    for(let i=c.includeToday?0:1;i<untilAge(c.age,c.day,c.birthday,c.target);i++)games+=gamesOn(c,calendar,i);
    return {projected:Math.floor(games+1e-8),...heartTier(games,c)};
  }
  function decay(age,retire=40){
    // Trait onset is confirmed; shifting the whole curve by two years is an assumption.
    const a=age+(40-retire);
    return a<28?0:a<34?.2*(a-27):.2*1.4**(a-28);
  }
  const sum=a=>a.reduce((x,y)=>x+y,0);
  function train(values,limits,weights,amount){
    let left=amount;
    while(left>1e-8){
      let best=-1,score=-Infinity;
      for(let i=0;i<values.length;i++)if(values[i]<limits[i]-1e-8){
        const s=weights[i]*(1+(limits[i]-values[i])/100);
        if(s>score){best=i;score=s;}
      }
      if(best<0)break;
      const n=Math.min(1,left,limits[best]-values[best]);values[best]+=n;left-=n;
    }
    return Math.max(0,left);
  }
  function graduate(current,limits,weights,training){
    const values=current.map((v,i)=>Math.min(limits[i],Math.max(0,v)));
    const unused=train(values,limits,weights,Math.max(0,training));
    return {values,unused,deficit:sum(limits)-sum(values)};
  }
  function removeExpected(values,amount){
    let remaining=amount;
    while(remaining>1e-8){
      const active=values.filter(x=>x>1e-8).length;if(!active)break;
      const share=remaining/active;let removed=0;
      for(let i=0;i<values.length;i++){const n=Math.min(share,values[i]);values[i]-=n;removed+=n}
      if(removed<1e-8)break;remaining-=removed;
    }
    return amount-remaining;
  }
  function simulate(c,calendar){
    const caps=[...c.limits],values=c.current.map((v,i)=>Math.max(0,Math.min(v,caps[i])));
    const upgradeOrder=[];
    // Apply the planned birthday increases sequentially; prioritize primary skills.
    const sorted=c.weights.map((w,i)=>({w,i})).sort((a,b)=>b.w-a.w||a.i-b.i);
    const remaining=[...c.add];
    while(sum(remaining)>0)for(const {i} of sorted)if(remaining[i]>0){upgradeOrder.push(i);remaining[i]--}
    let games=Math.max(0,c.games||0),cursor=0,loss=0,unused=0;
    const rows=[],snapshots=[],nextBirthday=birthdayOffset(c.day,c.birthday);
    let graduation=null,year=null,first=null;
    const stop=untilAge(c.age,c.day,c.birthday,c.retire);
    function snapshot(age,offset){
      return {age,offset,values:[...values],limits:[...caps],total:sum(values),
        projected:Math.floor(games+1e-8),...heartTier(games,c)};
    }
    for(let offset=0;offset<stop;offset++){
      const age=ageAt(c.age,c.day,c.birthday,offset);
      const birthday=offset>=nextBirthday&&(offset-nextBirthday)%35===0;
      if(birthday&&age<=20&&cursor<upgradeOrder.length)caps[upgradeOrder[cursor++]]++;
      if(!year||year.age!==age){
        if(year){year.total=sum(values);rows.push(year)}
        year={age,days:0,loss:0,training:0,rate:decay(age,c.retire),total:sum(values)};
        const start=snapshot(age,offset);
        start.birthday=true;
        snapshots.push(start);
        if(age===20&&!graduation)graduation=start;
        if(!first)first=start;
      }
      if(offset===0&&!c.includeToday)continue;
      const rate=decay(age,c.retire),gain=age<20?trainingRate(age):seniorRate(age,c.training);
      const lost=removeExpected(values,rate);loss+=lost;year.loss+=lost;
      unused+=train(values,caps,c.weights,gain);year.training+=gain;year.days++;
      games+=gamesOn(c,calendar,offset);
      const s=snapshot(age,offset);s.birthday=false;snapshots.push(s);
    }
    if(year){year.total=sum(values);rows.push(year)}
    return {rows,loss,unused,snapshots,graduation,first,retirement:snapshot(c.retire,stop)};
  }
  // Estimate the peak across each age and attained Heart. Candidate selection
  // is deliberately approximate; gear itself is solved exactly for each candidate.
  // Senior match history is an independent eligibility constraint.
  function birthdayBudget(age,seniorGames=0){
    return Number.isInteger(age)&&age>=13&&age<20&&Number(seniorGames)===0?20-age:0;
  }
  function plan(c,calendar,solve){
    const budget=birthdayBudget(c.age,c.seniorGames??c.games??0),fixed=c.leader+c.weapon;
    const target=c.target==null?Math.min(c.retire-1,Math.max(30,c.age)):Math.max(c.age,Math.min(c.retire-1,c.target));
    const startingHeart=heart({...c,target},calendar);
    const getPotential=h=>solve(c.limits,budget,h.boost+fixed,'all');
    function scenario(h){
      const potential=getPotential(h);
      const add=c.skills.map(k=>potential.add[k]);
      const sim=simulate({...c,add},calendar);
      const floor=s=>s.values.map(v=>Math.max(0,Math.floor(v+1e-8)));
      const weighted=values=>c.skills.reduce((a,k,i)=>a+values[k]*c.weights[i],0);
      let best;
      function consider(s){
        const result=solve(floor(s),0,s.boost+fixed,'primary');
        const quality=weighted(result.values),score=quality+result.total/1e5;
        if(!best||score>best.score+1e-8||(Math.abs(score-best.score)<1e-8&&s.offset<best.snapshot.offset))best={snapshot:s,gear:result,score};
      }
      if(c.target!=null){
        const point=sim.snapshots.find(s=>s.age===target&&s.birthday)||sim.first;
        consider(point);
      }else{
        const candidates=new Map();
        for(const s of sim.snapshots){
          if(s.age<20)continue;
          const key=s.tier;
          const proxy=s.values.reduce((a,v,i)=>a+Math.min(110,v*(1+(s.boost+fixed)/100))*c.weights[i],0);
          const old=candidates.get(key);
          if(!old||proxy>old.proxy+1e-8)candidates.set(key,{s,proxy});
        }
        for(const candidate of candidates.values())consider(candidate.s);
      }
      return {potential,sim,best,add};
    }
    let h=startingHeart,result=scenario(h);
    // Reallocate with the actually attainable peak Heart (usually converges in 1 pass).
    for(let i=0;i<2&&result.best.snapshot.tier!==h.tier;i++){
      h=result.best.snapshot;result=scenario(h);
    }
    const peak=result.best.snapshot;
    const potential=peak.tier===h.tier?result.potential:getPotential(peak);
    // If the target tier changes once more, maintain consistency between shown
    // allocation and projected values by using the existing allocation and solving gear.
    let finalPotential=result.potential;
    if(peak.tier!==h.tier){
      const future=c.limits.map((v,i)=>v+result.add[i]);
      const p=solve(future,0,peak.boost+fixed,'all');
      finalPotential={...p,add:result.potential.add,used:result.potential.used};
    }
    return {potential:finalPotential,simulation:result.sim,peak,actual:result.best.gear,add:result.add,
      future:c.limits.map((v,i)=>v+result.add[i]),academy:academy(c)};
  }
  const api={academy,heart,heartTier,decay,graduate,simulate,plan,birthdayBudget,untilAge,trainingRate,seniorRate};
  if(typeof module!=='undefined')module.exports=api;else root.SkillWhatCareer=api;
})(globalThis);
