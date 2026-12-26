// Allocate birthday points and four gear variants together. For each of 256
// base loadouts, keep the best score by (points used, variants used).
(function(){
  'use strict';
  const $=id=>document.getElementById(id),btn=$('limit-open'),dlg=$('limit-dialog');
  const player=()=>parseAgeString(document.querySelector('.player-age').textContent);
  const input=$('limit-games'),ageField=$('limit-age'),summary=$('limit-summary');
  const names=['None','Small','Medium','Big','Gold','Platinum','Diamond','Fire'];
  function optimize(limits,budget,percent,mode='all'){
    return SkillWhatGear.optimize({skills:BG_SKILLS,equipment:EQUIPMENT,categories:GEAR_DISPLAY_ORDER,
      variants:BG_PLUS,natural:limits,weights:BG_WEIGHTS,budget,percent,mode});
  }
  window.SkillWhatLimitOptimizer=optimize;
  window.SkillWhatCareerConfig=function(o){
    const {age,birthdayDay}=player(),gd=calculateGameDate(),retire=getMaxCareerAge();
    const list=BG_SKILLS.map(k=>skills.find(s=>s.name===k));
    return {age,day:gd.day,season:gd.season,birthday:birthdayDay,retire,
      skills:BG_SKILLS,weights:BG_WEIGHTS,limits:list.map(s=>s.max),current:list.map(s=>s.value),
      loyal:$('loyal-status').textContent.trim()==='YES',anti:$('antisocial-btn').classList.contains('active'),
      fire:heartState===7,...o};
  };
  window.SkillWhatBuildCareer=function(config){
    return SkillWhatCareer.plan(config,SkillWhatLeadership.calendar,optimize);
  };
  function forecast(){
    const auto=$('limit-auto').checked;
    ageField.disabled=auto;
    const games=Math.max(0,Math.floor(+input.value||0));
    const academyGames=Math.max(0,Math.min(350,+$('limit-academy').value||0));
    const leader=$('limit-lead').checked?5:getLeadershipBoost(),weapon=$('limit-fw').checked?3:0;
    const target=auto?null:Math.min(getMaxCareerAge()-1,Math.max(20,Math.floor(+ageField.value||30)));
    const training=$("limit-training").value===""?undefined:Math.max(0,+$("limit-training").value);
    const config=SkillWhatCareerConfig({target,games,academyGames,leader,weapon,training,includeToday:$('limit-today').checked});
    if(auto)$('limit-heart').textContent='Automatic peak · training, decay and achievable Heart';
    else{
      const h=SkillWhatCareer.heart(config,SkillWhatLeadership.calendar);
      $('limit-heart').textContent=h.name+' Heart +'+h.boost+'% · '+h.projected+' games by age '+target;
    }
    $('limit-info').textContent=(config.anti?'Anti Social':config.loyal?'Loyal':'Normal')+' · Retires at '+config.retire+' · Leadership +'+leader+'% · FW +'+weapon+'%';
    return config;
  }
  function open(){
    const {age,birthdayDay}=player();
    if(!(age>=13&&age<20))return;
    input.value=parseInt($('games-played').textContent,10)||0;
    ageField.max=getMaxCareerAge()-1;
    ageField.value=limitPlan?.target??30;
    $('limit-auto').checked=limitPlan?.automatic??true;
    $('limit-training').value=limitPlan?.training??'';
    $('limit-academy').value=limitPlan?.academyGames??$('heart-academy-games').value??0;
    $('limit-player').textContent=document.querySelector('.player-name').textContent+' · '+age+'yo · '+(20-age)+' birthday points';
    $('limit-run').disabled=!birthdayDay;
    if(birthdayDay)forecast();else $('limit-heart').textContent='Load the birthday day to calculate the forecast.';
    dlg.showModal();input.select();
  }
  window.refreshLimitButton=function(){
    const {age}=player();
    const valid=age>=13&&age<20&&player().birthdayDay>=1&&player().birthdayDay<=35&&BG_SKILLS.every(k=>skills.some(s=>s.name===k&&Number.isInteger(s.max)&&s.max>=0&&s.max<=100));
    btn.hidden=!valid;
    btn.textContent=limitPlan?'✓ Limit Points +'+limitPlan.used:'Limit Points +'+(20-age);
    btn.setAttribute('aria-pressed',String(!!limitPlan));
    summary.hidden=!limitPlan;
    const scenario=$('best-gear-scenario');if(scenario){scenario.options[1].disabled=!limitPlan;if(!limitPlan)scenario.value='current';}
    if(limitPlan){
      const p=limitPlan;
      summary.textContent='Forecast · '+names[p.tier]+' +'+heartBoosts[p.tier]+'% · Age '+p.target+' · Best Gear '+p.total+'/880 · Details ↗';
    }
  };
  window.applyLimitGear=function(){
    const p=limitPlan;if(!p)return;
    GEAR_DISPLAY_ORDER.forEach((k,i)=>{equipped[k]=p.chosen[i];applyGearVariant(k,p.plus[i]);});
    recomputeEquipmentBoosts();renderAllEquipmentUI();updateGearButtonState();renderMiniGear();renderSkills();
    $('best-gear-result')?.replaceChildren();
  };
  btn.onclick=()=>{
    if(limitPlan){details();return;}
    open();
  };
  $('limit-close').onclick=()=>dlg.close();
  $('limit-form').oninput=()=>{if(player().birthdayDay)forecast();};
  $('limit-form').onsubmit=e=>{
    e.preventDefault();
    const config=forecast(),r=SkillWhatBuildCareer(config);
    $('heart-academy-games').value=config.academyGames;
    $('game-input').value=config.games;
    $('game-ok').click();
    limitPlan={...r.potential,...config,automatic:config.target===null,target:r.peak.age,
      tier:r.peak.tier,pct:r.peak.boost+config.leader+config.weapon,projected:r.peak.projected,
      peakOffset:r.peak.offset,actualTotal:r.actual.total};
    maxMode=true;maxBtn.classList.add('max-active');
    renderSkills();dlg.close();
    details();
  };
  const report=$('limit-report');
  function details(){
    const p=limitPlan;if(!p)return;
    $('plan-caption').textContent=names[p.tier]+' Heart · Age '+p.target+' · LS +'+p.leader+'% · FW +'+p.weapon+'%';
    $('plan-total').textContent=p.total+' / 880 · fully trained';
    $('plan-estimate').textContent='Estimated at selected peak: '+p.actualTotal+'/880 · '+p.projected+' games · natural skill training and decay included.';
    $('plan-skills').replaceChildren();$('plan-gear').replaceChildren();
    function row(id,a,b){
      const line=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b');
      label.textContent=a;value.textContent=b;line.append(label,value);$(id).append(line);
    }
    BG_SKILLS.forEach(k=>row('plan-skills',k+(p.add[k]?'  +'+p.add[k]:''),p.values[k]));
    GEAR_DISPLAY_ORDER.forEach((k,i)=>row('plan-gear',p.chosen[i].name,p.plus[i].name));
    $('plan-count').textContent=p.used+' of '+(20-player().age)+' birthday points allocated · Natural cap 100';
    report.showModal();
  }
  summary.onclick=details;
  $('plan-edit').onclick=()=>{report.close();open();};
  $('plan-close').onclick=()=>report.close();
  $('plan-clear').onclick=()=>{limitPlan=null;maxMode=false;maxBtn.classList.remove('max-active');report.close();renderSkills();};
  $('plan-apply').onclick=()=>{window.applyLimitGear();report.close();};
  document.addEventListener('DOMContentLoaded',window.refreshLimitButton);
  for(const k of ['game-ok','game-img-btn','antisocial-btn','career-plus-btn','shortlived-btn']){
    $(k)?.addEventListener('click',()=>{if(limitPlan){limitPlan=null;renderSkills();}});
  }
})();
