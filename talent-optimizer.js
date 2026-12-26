/* SkillWhat: weapon/role-aware talent planner. Scores are heuristic utility, not engine probabilities.
   Documented skill curves are interpolated between supplied anchors (clamped outside). */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const curves={
  miss:[[90,22],[100,16],[110,10]], head:[[90,8],[100,20],[110,32]], legs:[[90,16],[100,14],[110,12]],
  range:[[90,.55],[100,.78],[110,1]], recoil:[[50,3],[70,7],[90,10],[100,39],[110,60]],
  recoilCap:[[50,15],[90,15],[100,8.7],[110,4]], hp:[[60,0],[90,5],[100,45],[110,85]],
  move:[[61,1.4],[90,2],[100,6],[110,10]], turn:[[61,7.4],[90,9],[100,12.5],[110,16]],
  cone:[[90,2],[95,3.5],[100,5],[105,6.5],[110,8]], flank:[[90,45],[100,60],[110,75]],
  gsHead:[[90,0],[100,4],[110,8]], gsLeg:[[90,0],[100,5],[110,10]],
  converge:[[61,0],[90,20],[100,48],[110,95]], stack:[[61,5],[90,10],[100,18],[110,30]]
};
function curve(key,value){const p=curves[key];if(value<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++){if(value<=p[i][0]){const [a,b]=p[i-1],[c,d]=p[i];return b+(value-a)/(c-a)*(d-b)}}return p.at(-1)[1]}
// Documented opening-shot bonuses; other factors are explicit tuning assumptions.
const weapons={
 'AK-47':{group:'rifle',q:[2.6,5.2],sustain:.9,range:.68,slow:.30},
 'M4A1':{group:'rifle',q:[2.2,4.5],sustain:.95,range:.64,slow:.25},
 'Galil':{group:'rifle',q:[2.6,5.2],sustain:.95,range:.58,slow:.25},
 'Famas':{group:'rifle',q:[2.6,5.2],sustain:.95,range:.58,slow:.25},
 'AWP':{group:'sniper',q:[6,12],sustain:.12,range:1,slow:1},
 'SSG 08':{group:'sniper',q:[5.8,11.6],sustain:.18,range:.93,slow:.95},
 'MP5':{group:'smg',q:[1.5,3],sustain:1,range:.23,slow:.10},
 'MP9':{group:'smg',q:[1.5,3],sustain:1,range:.18,slow:.10},
 'MAC-10':{group:'smg',q:[1.5,3],sustain:1,range:.16,slow:.10},
 'Glock':{group:'pistol',q:[3.7,7.3],sustain:.48,range:.28,slow:.55},
 'P200':{group:'pistol',q:[3.7,7.3],sustain:.43,range:.38,slow:.6},
 'Dual Barretas':{group:'pistol',q:[3.5,7],sustain:.72,range:.18,slow:.40},
 'Deagle':{group:'pistol',q:[4.3,8.6],sustain:.25,range:.75,slow:.9}
};
const aliases={'SSG08':'SSG 08','P2000':'P200','Dual Berettas':'Dual Barretas','Desert Eagle':'Deagle','FAMAS':'Famas','M4A1-S':'M4A1'};
function knownWeapon(name){const key=aliases[name]||name;return Object.hasOwn(weapons,key)?key:null}
// Relative likelihood multipliers, deliberately not asserted as measured match frequencies.
const roles={
 balanced:{opening:1,turn:1,stationary:1,moving:1,team:1,clutch:1,flash:1,flank:1,wait:1,range:1,points:1,solo:1,hurt:1},
 entry:{opening:1.55,turn:1.45,stationary:.45,moving:1.45,team:.85,clutch:.65,flash:1.4,flank:.75,wait:.35,range:.8,points:.65,solo:1.1,hurt:1.2},
 team:{opening:.65,turn:.85,stationary:1.15,moving:.85,team:1.65,clutch:.65,flash:1.3,flank:.7,wait:1.05,range:1,points:1.2,solo:.85,hurt:1},
 clutch:{opening:.65,turn:1.1,stationary:1.25,moving:.85,team:.45,clutch:1.75,flash:.85,flank:1.25,wait:1.35,range:1.15,points:1.35,solo:1.4,hurt:1.45}
};
const skillNames=['Aim','Handling','Quickness','Determination','Awareness','Teamplay','Gamesense','Movement'];
function getSkills(snapshot,weapon,favorite){return Object.fromEntries(skillNames.map(n=>{const s=snapshot[n];const final=typeof s==='number'?s:s?.final;const base=typeof s==='number'?s:s?.base;return [n,clamp((Number.isFinite(final)?final:0)+(favorite&&knownWeapon(favorite)===weapon&&Number.isFinite(base)?base*.03:0),0,110)]}))}
// Curves for the additional impact of all-skill boosts. A small linear component
// preserves value where the official document has no measured curve below 90.
function skillValue(name,s){switch(name){
 case 'Aim':return .44*(22-curve('miss',s))/12+.36*(curve('head',s)-8)/24+.12*(curve('range',s)-.55)/.45+.08*s/110;
 case 'Handling':return .55*curve('recoil',s)/60+.35*(15-curve('recoilCap',s))/11+.10*s/110;
 case 'Quickness':return .8*curve('turn',s)/16+.2*s/110;
 case 'Determination':return .85*curve('hp',s)/85+.15*s/110;
 case 'Awareness':return .60*(curve('cone',s)-2)/6+.32*(curve('flank',s)-45)/30+.08*s/110;
 case 'Gamesense':return .70*curve('converge',s)/95+.22*curve('gsHead',s)/8+.08*s/110;
 case 'Teamplay':return .9*curve('stack',s)/30+.1*s/110;
 case 'Movement':return .9*curve('move',s)/10+.1*s/110;
 default:return s/110;
}}
function makeScorer({snapshot,weapon,role,favorite,talents,innates=[]}){
 const key=knownWeapon(weapon)||'AK-47',w=weapons[key],r=roles[role]||roles.balanced;
 const s=getSkills(snapshot,key,favorite),A=s.Aim,H=s.Handling,Q=s.Quickness,D=s.Determination,W=s.Awareness,G=s.Gamesense,T=s.Teamplay,M=s.Movement;
 const q=Q<=90?0:Q<=100?w.q[0]*(Q-90)/10:w.q[0]+(w.q[1]-w.q[0])*(Q-100)/10;
 // Scores estimate incremental usefulness; not percentages or a validated duel model.
 const mastery=group=>group===w.group?1:group==='pistol'?.30:.015;
 const legOpportunity=clamp((curve('legs',A)-(w.slow<.5?curve('gsLeg',G)*.30:0)-Math.max(0,H-90)*.09)/14,.25,1.4);
 const switchNeed=clamp(1.25-curve('converge',G)/180,.65,1.25);
 const longNeed=clamp(1.20-curve('range',A)*.35-curve('recoil',H)/300,.55,1.2);
 const allSkillWeights={Aim:1.35,Handling:.65+.55*w.sustain,Quickness:r.turn*(.8+.45*w.slow),Determination:r.hurt*.95,Awareness:r.turn*.95,Teamplay:r.team*.65,Gamesense:r.team*.8,Movement:r.moving*.95};
 function boostedValue(pct){return skillNames.reduce((v,n)=>v+allSkillWeights[n]*(skillValue(n,clamp(s[n]*(1+pct/100),0,110))-skillValue(n,s[n])),0)*55}
 function effect(name,totalRank){const values=talents[name].values;return totalRank>0?(parseFloat(values[Math.min(totalRank,values.length)-1])||0):0}
 // Marginal value from all paid ranks, with the innate baseline subtracted below.
 function total(name,e){switch(name){
 case 'SMG Mastery':return e*.58*mastery('smg')*legOpportunity;
 case 'Pistols Mastery':return e*.72*mastery('pistol')*legOpportunity;
 case 'Assault Rifles Mastery':return e*.82*mastery('rifle')*legOpportunity;
 case 'Sniper Mastery':return e*.64*mastery('sniper')*legOpportunity;
 case 'Control Mastery':return e*1.6*w.sustain*(.65+curve('recoilCap',H)/24);
 case 'Hawk Eye':return e*.34*w.range*r.range*longNeed;
 case 'Spray Transfer':return e*2.15*(.55+.45*w.sustain)*switchNeed;
 case 'Precision Mastery':return e*2.6*(.75+curve('head',A)/75)*(1+.12*w.slow);
 case 'Point Blank':return e*2.15*r.opening*(1.15-.70*w.range);
 case 'Runner':return e*2.4*r.moving*(.85+curve('move',M)/40);
 case 'Fast Fingers':return e*2.65*r.turn*(.78+w.q[1]/20)*(1+q/45);
 case 'Evasion':return e*2.25*r.moving*(.85+curve('move',M)/40);
 case 'Fast Flick':return e*2.45*r.turn*r.moving*(1.20-curve('turn',Q)/40)*(1+(8-curve('cone',W))/30);
 case 'Hot Start':return e*2.0*r.opening/Math.sqrt(r.points);
 case 'Backstabber':return e*1.45*r.flank*(.70+curve('flank',W)/90);
 case 'Opening Duel':return e*1.8*r.opening;
 case 'Breach':return e*1.8*r.flash;
 case 'Flash Alert':return e*.52*r.flash;
 case 'Calmness':return e*2.5*r.stationary;
 case 'Resilient':return Math.min(e,100-curve('hp',D))*.48*r.hurt*(.8+curve('hp',D)/150);
 case 'Patience':return e*1.85*r.wait;
 case 'Bounce Back':return boostedValue(e)*.50;
 case 'Lone Ranger':return boostedValue(e)*r.solo*1.45;
 case 'Slow Burn':return e*Math.min(12,6*r.points)*3;
 case 'Clutch':return e*1.65*r.clutch+(e>0?1.1*r.clutch:0);
 case 'Blindsight':return Math.max(0,e-15)*.22*r.flash*(.75+curve('turn',Q)/32);
 case 'Recovery':return e*3.5*r.flash;
 case 'Focus Fire':return e*2.8*r.team;
 case 'Comms Boost':return r.team*35*(skillValue('Gamesense',clamp(G*(1+e/100),0,110))-skillValue('Gamesense',G)+skillValue('Teamplay',clamp(T*(1+e/100),0,110))-skillValue('Teamplay',T));
 case 'Team Rhythm':return e*7*r.team;
 case 'Firing Line':return e*1.2*r.team*w.range*(1-curve('stack',T)/100);
 case 'Trade Kill':return e*2.15*r.team*legOpportunity;
 default:return 0;
 }}
 const innateSet=new Set(innates);
 return (name,rank)=>Math.max(0,total(name,effect(name,rank+(innateSet.has(name)?1:0)))-total(name,effect(name,innateSet.has(name)?1:0)));
}
function plan(config){
 const {talents,prereq,masteries,unlocks,level,budget,locks={}}=config;
 const names=Object.keys(talents),limit=Math.max(0,Math.floor(budget));
 const scorer=makeScorer(config); const lockNames=Object.keys(locks);
 if(lockNames.some(n=>!talents[n]||!Number.isInteger(locks[n])||locks[n]<1||locks[n]>talents[n].max||level<talents[n].level))return null;
 const children=Object.fromEntries(names.map(n=>[n,[]]));for(const [n,p] of Object.entries(prereq))children[p].push(n);
 const required={}; function needs(n){return required[n]??(required[n]=Object.hasOwn(locks,n)||children[n].some(needs))}
 for(const n of names)needs(n);
 const empty=[{score:0,plan:{}}];
 function keep(result,cost,p){if(!result[cost]||p.score>result[cost].score+1e-10)result[cost]=p}
 function merge(a,b){const result=[];for(let i=0;i<a.length;i++){if(!a[i])continue;for(let j=0;j<b.length&&i+j<=limit;j++){if(!b[j])continue;keep(result,i+j,{score:a[i].score+b[j].score,plan:{...a[i].plan,...b[j].plan}})}}return result}
 function options(n){const result=[],max=level>=talents[n].level?talents[n].max:0;const branches=children[n].map(child=>[child,options(child)]);const forced=Object.hasOwn(locks,n)?locks[n]:null;
 for(let rank=0;rank<=Math.min(max,limit);rank++){
   if(forced!==null&&rank!==forced)continue;
   if(rank<talents[n].max&&branches.some(([child])=>needs(child)))continue;
   let current=[];current[rank]={score:scorer(n,rank),plan:{[n]:rank}};
   if(rank===talents[n].max)for(const [,opts] of branches)current=merge(current,opts);
   for(let cost=0;cost<current.length;cost++)if(current[cost])keep(result,cost,current[cost]);
 }return result}
 let masters=empty;for(const m of masteries)masters=merge(masters,options(m));
 const blocked=unlocks.some(needs)?[]:masters.slice(0,5);
 let open=masters.slice();open.fill(undefined,0,Math.min(5,open.length));for(const u of unlocks)open=merge(open,options(u));
 let plans=open.slice();blocked.forEach((p,cost)=>{if(p)keep(plans,cost,p)});
 for(const n of names)if(!prereq[n]&&!masteries.includes(n)&&!unlocks.includes(n))plans=merge(plans,options(n));
 let best=null,spent=0;for(let cost=0;cost<plans.length;cost++){const p=plans[cost];if(p&&(!best||p.score>best.score+1e-10||(Math.abs(p.score-best.score)<=1e-10&&cost>spent))){best=p;spent=cost}}
 if(!best)return null;
 const ranks=Object.fromEntries(names.map(n=>[n,best.plan[n]||0]));
 if(lockNames.some(n=>ranks[n]!==locks[n]))return null;
 return {ranks,score:best.score,spent,weapon:knownWeapon(config.weapon)||'AK-47',role:roles[config.role]?config.role:'balanced'};
}
const api={plan,makeScorer,knownWeapon,weapons,curve,getSkills};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SkillWhatTalentOptimizer=api;
})(typeof globalThis!=='undefined'?globalThis:this);
