/* UI for the Leadership Tracker, integrated with the existing player card. */
(function(){
  'use strict';
  const E=window.SkillWhatLeadership, $=id=>document.getElementById(id);
  const dialog=$('ls-dialog'); if(!E||!dialog)return;
  const fmt=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
  const spot=m=>`S${m.season} · D${m.day}`;
  let lastPlayerKey=null,lastLevel=null;
  const lpLeft=()=>Math.min(E.LEVEL_LP,Math.max(1,Math.round(Number($('ls-xp').value)||E.LEVEL_LP)));
  const read=()=>({season:+$('ls-season').value,day:+$('ls-day').value,level:+$('ls-level').value,lp:+$('ls-level').value>=E.MAX_LEVEL?0:E.LEVEL_LP-lpLeft(),age:+$('ls-age').value,birthday:+$('ls-birthday').value,retire:+$('ls-retire').value,extra:$('ls-extra').checked,includeToday:$('ls-today').checked});
  function setFromCard(force=false){
    const name=document.querySelector('.player-name')?.textContent?.trim()||'Player';
    const ageText=document.querySelector('.player-age')?.textContent||'';
    const key=name+'|'+ageText;
    const {age,birthdayDay}=parseAgeString(ageText); const gd=calculateGameDate();
    const changed=key!==lastPlayerKey;
    if(force||changed){$('ls-season').value=gd.season;$('ls-day').value=gd.day;$('ls-age').value=age??20;$('ls-birthday').value=birthdayDay??1;$('ls-retire').value=getMaxCareerAge();$('ls-xp').value=E.LEVEL_LP;$('ls-extra').checked=false;$('ls-today').checked=true;}
    if(force||changed||leadership!==lastLevel){$('ls-level').value=leadership;$('ls-xp').value=leadership===E.MAX_LEVEL?0:E.LEVEL_LP;}
    $('ls-player').textContent=name+' · '+ageText;lastPlayerKey=key;lastLevel=leadership;
  }
  function drawChart(normal,extra,selected){
    const w=760,h=220,left=34,right=743,top=15,bottom=188;
    const horizon=Math.max(35,normal.retirement.offset,normal.target.offset,extra.target.offset);
    const X=d=>left+d/horizon*(right-left),Y=level=>bottom-level/30*(bottom-top);
    let svg='';
    for(let i=0;i<=30;i+=5)svg+=`<line x1="${left}" x2="${right}" y1="${Y(i)}" y2="${Y(i)}" stroke="#3a3f38" stroke-width="1"/><text x="${left-7}" y="${Y(i)+4}" fill="#a1a99d" text-anchor="end" font-size="11">${i}</text>`;
    const start=(normal.start.season-1)*35+normal.start.day-1;
    for(let i=0;i<=5;i++){const t=Math.round(horizon*i/5),a=start+t;svg+=`<text x="${X(t)}" y="207" fill="#a1a99d" font-size="11" text-anchor="${i===0?'start':i===5?'end':'middle'}">S${Math.floor(a/35)+1} D${a%35+1}</text>`;}
    const rx=X(normal.retirement.offset);svg+=`<line x1="${rx}" x2="${rx}" y1="${top}" y2="${bottom}" stroke="#e8c667" stroke-dasharray="5 4"/><text x="${rx>660?rx-5:rx+5}" y="${top+11}" text-anchor="${rx>660?'end':'start'}" fill="#e8c667" font-size="10">Age ${normal.retirement.age}</text>`;
    for(const [res,color,active] of [[normal,'#858f80',!selected],[extra,'#94dc80',selected]]){
      let path=`M${X(0)} ${Y(res.start.level)}`;for(const m of res.milestones)path+=` H${X(m.offset)} V${Y(m.level)}`;path+=` H${X(horizon)}`;
      svg+=`<path d="${path}" fill="none" stroke="${color}" stroke-width="${active?2.8:1.7}" opacity="${active?1:.8}" stroke-linejoin="round"/>`;
      for(const m of res.milestones)svg+=`<circle cx="${X(m.offset)}" cy="${Y(m.level)}" r="${active?2.6:1.8}" fill="${color}"><title>${active?'Selected · ':''}LS ${m.level} · ${spot(m)} · ${m.age}yo</title></circle>`;
    }
    $('ls-chart').innerHTML=svg;
  }
  function render(){
    const atMax=+($('ls-level').value)>=E.MAX_LEVEL;
    if(atMax)$('ls-xp').value=0;
    else if($('ls-xp').disabled)$('ls-xp').value=E.LEVEL_LP;
    const config=read(); const normal=E.project({...config,extra:false}),extra=E.project({...config,extra:true});const active=config.extra?extra:normal;
    $('ls-xp').disabled=active.start.level===30;
    $('ls-season-xp').textContent=fmt(active.remainingSeason);
    $('ls-next').textContent=active.milestones[0]?spot(active.milestones[0]):'Maxed';
    $('ls-target').textContent=active.start.level===30?'Reached':spot(active.target);
    $('ls-target-sub').textContent=active.start.level===30?'+5.0% boost':`${active.target.age}yo · ${active.target.offset} days${active.target.beforeRetirement?'':' · after retirement'}`;
    $('ls-at-retire').textContent=`${active.careerLevel} / 30 LS`;
    $('ls-retire-sub').textContent=`+${E.boost(active.careerLevel).toFixed(1)}% · ${spot(active.retirement)}`;
    $('ls-progress-bar').style.width=`${active.start.level===30?100:active.start.lp/5}%`;
    $('ls-progress-label').textContent=active.start.level===30?'Maximum level reached':`${fmt(E.LEVEL_LP-active.start.lp)} LP left to LS ${active.start.level+1} · ${fmt(active.start.lp)} / 500 LP earned · ${fmt(active.remainingSeason)} LP remaining this season`;
    $('ls-milestones').innerHTML=active.milestones.map(m=>`<tr${m.beforeRetirement?'':' class="ls-after"'}><td>${m.level}</td><td>+${E.boost(m.level).toFixed(1)}%</td><td>${spot(m)}</td><td>${m.age}yo${m.beforeRetirement?'':'*'}</td></tr>`).join('')||'<tr><td colspan="4">Maximum leadership reached.</td></tr>';
    $('ls-calendar').innerHTML=active.seasonDays.map(d=>{
      const excluded=d.day<active.start.day || (d.day===active.start.day&&!config.includeToday);
      const lp=excluded?0:d.lp;
      const description=excluded?(d.day<active.start.day?'Past day — excluded':'Today excluded'):d.retired?'Retired':d.age<13?'Not yet eligible':d.academy?'Academy practice':`${d.league} League, ${d.ladder} Ladder, ${d.championship} Championship, ${d.lockdown} Lockdown`;
      return `<div class="${lp?'ls-play ':''}${d.day===active.start.day?'ls-current':''}"${excluded?' style="opacity:.45"':''} title="Day ${d.day} · Age ${d.age}: ${description}"><b>${d.day}</b><small>${fmt(lp)} LP</small></div>`;
    }).join('');
    drawChart(normal,extra,config.extra);
  }
  $('ls-open').addEventListener('click',()=>{setFromCard();render();dialog.showModal()});
  $('ls-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  $('ls-sync').addEventListener('click',()=>{setFromCard(true);render()});
  for(const id of ['season','day','age','birthday','retire','level','xp','extra','today']){
    const el=$('ls-'+id);el.addEventListener('input',render);
    if(el.type==='number')el.addEventListener('change',()=>{const min=+el.min,max=+el.max,step=+el.step||1;el.value=Math.round(Math.max(min,Math.min(max,+el.value||min))/step)*step;render()});
  }
  $('ls-apply').addEventListener('click',()=>{const current=E.project(read()).start.level;leadership=current;lastLevel=current;if(updateLeadershipUI)updateLeadershipUI();else renderSkills();dialog.close()});
})();
