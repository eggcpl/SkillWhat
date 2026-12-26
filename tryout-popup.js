(function(){
'use strict';
const $=id=>document.getElementById(id);
const dlg=document.createElement('dialog');dlg.id='tryout-dialog';dlg.setAttribute('aria-labelledby','tryout-heading');
dlg.innerHTML='<div class="limit-head"><h2 id="tryout-heading">Career analysis</h2><button id="tryout-close" type="button" aria-label="Close">✕</button></div><p id="tryout-player"></p><form id="tryout-form"><div class="tryout-fields"><label>Total games played<input id="tryout-games" type="number" min="0" max="100000" required></label><label>Games played in academy<input id="tryout-academy-played" type="number" min="0" max="100000" required></label><label>Target birthday<input id="tryout-peak" type="number" min="20" max="41" value="30" required disabled></label><label>Future academy Heart games / season<input id="tryout-academy" type="number" min="0" max="350" value="0" required></label><label>Senior training<select id="tryout-rate-mode"><option value="age">Age-based estimates</option><option value="constant">Custom daily rate</option></select></label><label id="tryout-rate-label" hidden>Custom skill gain / day<input id="tryout-training" type="number" min="0" max="3" step=".01" value="0.84" disabled required></label></div><p id="tryout-eligibility" role="status"></p><div class="tryout-checks"><label><input id="tryout-auto" type="checkbox" checked> Automatic peak</label><label><input id="tryout-fw" type="checkbox" checked> Favorite weapon +3%</label><label><input id="tryout-ls" type="checkbox" checked> Team LS +5%</label><label><input id="tryout-today" type="checkbox"> Include today</label></div><button id="tryout-run" type="submit">Analyze player</button></form><div id="tryout-results" aria-live="polite"></div>';
document.body.appendChild(dlg);
const sum=a=>a.reduce((x,y)=>x+y,0);
const btn=$('tryout-open');
function info(){return parseAgeString(document.querySelector('.player-age').textContent)}
function valid(){const {age,birthdayDay}=info();return age>=13&&age<getMaxCareerAge()&&birthdayDay>=1&&birthdayDay<=35&&BG_SKILLS.every(k=>skills.some(s=>s.name===k&&Number.isInteger(s.max)&&s.max>=0&&s.max<=100))}
function refresh(){const {age}=info();btn.hidden=!valid();btn.textContent=age<20?'Tryout Analyzer':'Career analysis'}
function row(parent,tag,text){const e=document.createElement(tag);e.textContent=text;parent.appendChild(e);return e}
function history(){return SkillWhatGameHistory.read($('tryout-games'),$('tryout-academy-played'))}
function showEligibility(){
  const h=history(),age=info().age,budget=h?SkillWhatCareer.birthdayBudget(age,h.senior):0;
  const status=$('tryout-eligibility');status.dataset.eligible=String(budget>0);
  status.textContent=h?'Senior games: '+h.senior+' · '+(budget?budget+' birthday points available':'No birthday points available'):'Enter valid total and academy games.';
  $('tryout-run').disabled=!h;
  return h;
}
function config(){
  const h=showEligibility();if(!h)return null;
  return SkillWhatCareerConfig({
    target:$('tryout-auto').checked?null:+$('tryout-peak').value,
    games:h.senior,seniorGames:h.senior,history:h,academyGames:Math.max(0,+$('tryout-academy').value||0),
    leader:$('tryout-ls').checked?5:getLeadershipBoost(),weapon:$('tryout-fw').checked?3:0,
    includeToday:$('tryout-today').checked,
    training:$('tryout-rate-mode').value==='constant'?Math.max(0,+$('tryout-training').value||0):undefined
  });
}
function run(){
  if(!valid())return;
  const c=config();if(!c)return;
  SkillWhatGameHistory.save(c.history);
  const o=SkillWhatBuildCareer(c),p=o.potential,s=o.peak,r=$('tryout-results'),g=o.simulation.graduation;
  r.replaceChildren();
  const day=1+(c.day-1+s.offset)%35,season=c.season+Math.floor((c.day-1+s.offset)/35);
  row(r,'h3',(c.target==null?'Estimated career peak':'Selected age')+' · '+s.age+'yo · S'+season+' D'+day);
  row(r,'p',s.name+' Heart +'+s.boost+'% · '+s.projected+' games · '+(s.boost+c.leader+c.weapon)+'% combined boost');
  const stats=document.createElement('div');stats.className='tryout-kpis';r.append(stats);
  row(stats,'strong',sum(o.future)+' / 800 natural limit');row(stats,'strong',p.total+' / 880 fully trained');row(stats,'strong',o.actual.total+' / 880 estimated peak');
  const table=document.createElement('table');r.append(table);
  const head=table.createTHead().insertRow();
  for(const name of ['Skill','Limit','Birthday',...(g?['Age 20']:[]),'Max','Peak'])row(head,'th',name);
  BG_SKILLS.forEach((k,i)=>{const tr=table.insertRow();for(const t of [k,c.limits[i],p.add[k]?'+'+p.add[k]:'—',...(g?[Math.floor(g.values[i]+1e-8)]:[]),p.values[k],o.actual.values[k]])row(tr,'td',t)});
  row(r,'p','Best peak gear: '+o.actual.chosen.map((x,i)=>x.name+' '+o.actual.plus[i].name).join(' · ')+' · '+o.actual.waste.toFixed(1)+' points wasted');
  if(c.age<20&&g){
    row(r,'h3','Academy graduation · age 20');
    row(r,'p',o.academy.days+' days · +'+o.academy.training.toFixed(1)+' estimated training points · '+Math.floor(g.total+1e-8)+' / '+sum(o.future)+' trained skills');
    row(r,'p',Math.ceil(Math.max(0,sum(o.future)-g.total-1e-8))+' points still to train at age 20.'+(SkillWhatCareer.birthdayBudget(c.age,c.seniorGames)?' Birthday points unlock one at a time.':' Birthday points unavailable after senior debut.'));
    const primary=BG_SKILLS.slice(0,5),min=Math.min(...primary.map(k=>o.actual.values[k]));
    const verdict=min>=108&&o.actual.total>=860?'Strong prospect':min>=103&&o.actual.total>=825?'Worth evaluating':'Review before investing';
    row(r,'h3',verdict);row(r,'p','Estimated peak threshold (heuristic): weakest primary skill '+min+'/110. The score is a comparison aid, not a transfer price or guaranteed match performance.');
    const profile=window.SkillWhatTalentProfile?.();
    const source=document.getElementById('skill-input')?.value||'';
    const godlike=source.match(/^\s*(?:isGodlike|Godlike)\s*:\s*(true|false)\s*$/im);
    row(r,'p','Godlike: '+(godlike?(godlike[1].toLowerCase()==='true'?'Confirmed by supplied flag':'False (supplied flag)'):'Unconfirmed')+(c.fire?' · Fire Heart selected':'')+'.');
    row(r,'p','Innates: '+(profile?.innates.length?profile.innates.join(', '):'Not entered / not interviewed')+(profile?.standout?' · Standout: '+profile.standout:'')+'. Godlike is not inferred from the number of talents.');
    if(SkillWhatCareer.birthdayBudget(c.age,c.seniorGames)>0&&p.used>0){
    const apply=row(r,'button','Apply birthday plan to card');apply.type='button';apply.className='tryout-apply';
    apply.onclick=()=>{
      const h=history();if(!h||h.total!==c.history.total||h.academy!==c.history.academy||!SkillWhatCareer.birthdayBudget(info().age,h.senior))return;
      SkillWhatGameHistory.save(h);$('heart-academy-games').value=c.academyGames;
      limitPlan={...p,...c,automatic:c.target===null,target:s.age,tier:s.tier,pct:s.boost+c.leader+c.weapon,projected:s.projected,peakOffset:s.offset,actualTotal:o.actual.total};
      maxMode=true;maxBtn.classList.add('max-active');renderSkills();dlg.close();
    };
    }
  }
  row(r,'h3','Skill progression and decay');
  row(r,'p','Estimated daily skill gain and random skill loss, until retirement at '+c.retire+'. Each bar shows end-of-age natural skills. Gross decay: '+o.simulation.loss.toFixed(1)+' skill points before training.');
  const chart=document.createElement('div');chart.className='career-bars';r.append(chart);
  for(const v of o.simulation.rows){
    const line=document.createElement('div'),bar=document.createElement('i');line.className='career-bar';
    row(line,'span',v.age+'yo');bar.style.width=(100*v.total/Math.max(1,sum(o.future)))+'%';bar.title='Training +'+v.training.toFixed(1)+' · decay −'+v.loss.toFixed(1);const track=document.createElement('div');track.append(bar);line.append(track);row(line,'b',Math.floor(v.total+1e-8)+'');row(line,'small','−'+v.rate.toFixed(2)+'/d');chart.append(line);
  }
  row(r,'p','Assumptions: academy Heart credit is configurable (default 0, not confirmed). Senior training interpolates known ages 20, 30, 31, 37 and 39 unless you enter a custom rate. Random decay uses equal expected skill loss; Short/Long Lived shifts the curve by two years. No playoffs. Automatic peak is an estimate, not a guaranteed game outcome.');
}
function syncControls(){
  $('tryout-peak').disabled=$('tryout-auto').checked;
  const custom=$('tryout-rate-mode').value==='constant';$('tryout-rate-label').hidden=!custom;$('tryout-training').disabled=!custom;
}
btn.addEventListener('click',()=>{if(!valid())return;const {age}=info();$('tryout-player').textContent=document.querySelector('.player-name').textContent+' · '+age+'yo';$('tryout-heading').textContent=age<20?'Tryout Analyzer':'Career & Decay';const h=SkillWhatGameHistory.saved();$('tryout-games').value=h.total;$('tryout-academy-played').value=h.academy;$('tryout-peak').min=Math.max(20,age);$('tryout-peak').max=getMaxCareerAge()-1;$('tryout-peak').value=Math.min(getMaxCareerAge()-1,Math.max(age,30));$('tryout-academy').value=$('heart-academy-games').value||0;$('tryout-results').replaceChildren();syncControls();dlg.showModal();run();});
$('tryout-form').addEventListener('submit',e=>{e.preventDefault();run()});
for(const id of ['tryout-games','tryout-academy-played'])$(id).oninput=()=>{showEligibility();$('tryout-results').replaceChildren();};
$('tryout-auto').onchange=syncControls;$('tryout-rate-mode').onchange=syncControls;
$('tryout-close').onclick=()=>dlg.close();
const prior=window.refreshLimitButton;window.refreshLimitButton=()=>{prior?.();refresh()};
document.addEventListener('DOMContentLoaded',refresh);
})();
