(function(){
  'use strict';
  const E=window.SkillWhatLeadership, $=id=>document.getElementById(id);
  const dlg=$('ls-dialog'),fmt=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
  const spot=m=>m?'S'+m.season+' · D'+m.day:'—';
  let mode='ls',key='',states={},lastRetire;
  const ids=['season','day','age','birthday','retire','level','xp','extra','today','academy','senior'];
  const field=k=>$('ls-'+k);
  function number(k){
    const f=field(k),step=+f.step||1;
    if(f.tagName==='SELECT')return +f.value;
    return Math.max(+f.min,Math.min(+f.max||9999,Math.round(+f.value/step)*step));
  }
  function read(){
    return {mode,season:number('season'),day:number('day'),age:number('age'),birthday:number('birthday'),
      retire:+field('retire').value,level:number('level'),xp:number('xp'),extra:field('extra').checked,
      includeToday:field('today').checked,academyLeader:field('academy').checked,seniorLeader:field('senior').checked};
  }
  function sync(force){
    const name=document.querySelector('.player-name').textContent.trim();
    const text=document.querySelector('.player-age').textContent;
    const {age,birthdayDay}=parseAgeString(text), gd=calculateGameDate(),retire=getMaxCareerAge();
    const who=[name,text,gd.season,gd.day].join('|');
    if(key!==who){states={};key=who;}
    const current=mode==='ls'?leadership:experience;
    let state=force?null:states[mode];
    if(!state)state={...gd,age:age??20,birthday:birthdayDay??1,retire,level:current,xp:0,extra:false,today:false,academy:true,senior:true,cardLevel:current};
    if(state.cardLevel!==current){state.level=current;state.xp=0;state.cardLevel=current;}
    if(lastRetire!==retire){for(const saved of Object.values(states))saved.retire=retire;lastRetire=retire;}
    states[mode]=state;
    for(const k of ids){const f=field(k);if(f.type==='checkbox')f.checked=state[k];else f.value=state[k];}
    $('ls-player').textContent=name+' · '+text;
    render();
  }
  function chart(c,r){
    const isLS=mode==='ls',normal=isLS?E.project({...c,extra:false}):r,extra=isLS?E.project({...c,extra:true}):null;
    const max=Math.max(5,Math.ceil((extra||normal).careerLevel/5)*5);
    const horizon=Math.max(1,r.retirement.offset);
    const X=d=>33+d/horizon*709,Y=l=>184-l/max*162;
    let svg='';
    for(let i=0;i<=5;i++){
      const n=i*max/5,at=Math.round(horizon*i/5),offset=c.day-1+at;
      svg+='<path d="M33 '+Y(n)+' H742" stroke="#3b3b40"/><text x="26" y="'+(Y(n)+4)+'" text-anchor="end">'+n+'</text>';
      if(horizon>=5||i===0||i===5)svg+='<text x="'+X(at)+'" y="207" text-anchor="'+(i===0?'start':i===5?'end':'middle')+'">S'+(c.season+Math.floor(offset/35))+' D'+(offset%35+1)+'</text>';
    }
    if(isLS&&max>=25)svg+='<path d="M33 '+Y(25)+' H742" stroke="#ff902b" stroke-dasharray="4 5"/><text x="740" y="'+(Y(25)-5)+'" text-anchor="end" fill="#ffab60">LS25 · 5%</text>';
    for(const [data,color,active] of [[normal,isLS?'#aab0ba':'#c3a1ff',!isLS||!c.extra],[extra,'#84df94',c.extra]]){
      if(!data)continue;
      let path='M33 '+Y(c.level);
      for(const m of data.milestones)path+=' H'+X(m.offset)+' V'+Y(m.level);
      svg+='<path d="'+path+' H742" stroke="'+color+'" stroke-width="'+(active?3:1.6)+'" fill="none"/>';
      for(const m of data.milestones)svg+='<circle cx="'+X(m.offset)+'" cy="'+Y(m.level)+'" r="3" fill="'+color+'"><title>Level '+m.level+' · '+spot(m)+' · '+m.age+'yo</title></circle>';
    }
    $('ls-chart').innerHTML=svg;
  }
  function render(){
    const c=read(),r=E.project(c),isLS=mode==='ls',unit=isLS?'LP':'XP',next=r.milestones[0];
    const put=(id,t)=>$(id).textContent=t;
    put('ls-season-xp',fmt(r.seasonXP)+' '+unit);
    put('ls-next',spot(next));put('next-label',isLS?'Next level':'Next talent point');
    put('ls-target',isLS?(c.level>=25?'Reached':r.target?spot(r.target):'Unreached'):'+'+r.milestones.length);
    put('ls-target-sub',isLS?(c.level>=25?'Boost capped at 5%':r.target?r.target.age+'yo · '+r.target.offset+' days':'Before retirement'):'Projected level-ups');
    put('ls-at-retire',(isLS?'LS ':'Level ')+r.careerLevel);
    put('ls-retire-sub',(isLS?'+'+E.boost(r.careerLevel)+'% · ':'')+spot(r.retirement));
    $('ls-progress-bar').style.width=c.xp/5+'%';
    put('ls-progress-label',fmt(c.xp)+' / 500 '+unit+' · '+fmt(500-c.xp)+' to level '+(c.level+1)+' · '+fmt(r.remainingSeason)+' '+unit+' remaining this season');
    $('ls-milestones').innerHTML=r.milestones.map(m=>'<tr><td>'+m.level+'</td><td>'+(isLS?'+'+E.boost(m.level)+'%':'+1')+'</td><td>'+spot(m)+'</td><td>'+m.age+'yo</td></tr>').join('')||'<tr><td colspan="4">No further level before retirement.</td></tr>';
    $('ls-calendar').innerHTML=r.days.map(d=>{
      const title=d.age>=c.retire?'Retired':d.age<20?'Academy practice':d.league+' League · '+d.ladder+' Ladder · '+(d.championship+d.lockdown)+' tournament';
      return '<div class="'+(d.points?'ls-play ':'')+(d.included?'':'ls-past ')+(d.day===c.day?'ls-current':'')+'" title="'+title+' · '+d.age+'yo"><b>'+d.day+'</b><small>'+fmt(d.points)+' '+unit+'</small></div>';
    }).join('');
    chart(c,r);
  }
  function open(which){
    mode=which;
    const isLS=mode==='ls',label=isLS?'Leadership':'Experience',unit=isLS?'LP':'XP';
    dlg.dataset.mode=mode;
    $('ls-heading').textContent=label+' Tracker';
    $('level-label').textContent=label;
    $('points-label').textContent='Current '+unit+' / 500';
    field('xp').step=isLS?'0.25':'1';field('xp').max=isLS?'499.75':'499';
    field('level').max=isLS?'99':'60';
    $('season-label').textContent=unit+' this season';
    $('target-label').textContent=isLS?'LS25 · Max boost':'Future talent points';
    $('gain-label').textContent=isLS?'Boost':'Talent';
    $('ls-apply').textContent='Apply current '+label;
    sync(false);dlg.showModal();dlg.scrollTop=0;dlg.querySelector('.ls-table-wrap').scrollTop=0;
  }
  $('ls-open').onclick=()=>open('ls');
  $('xp-open').onclick=e=>{e.stopPropagation();open('xp');};
  $('ls-close').onclick=()=>dlg.close();
  $('ls-sync').onclick=()=>sync(true);
  for(const k of ids){
    const f=field(k);
    f.oninput=()=>{states[mode][k]=f.type==='checkbox'?f.checked:number(k);render();};
    f.onchange=()=>{if(f.type==='number')f.value=number(k);f.oninput();};
  }
  $('ls-apply').onclick=()=>{
    const c=read();states[mode].cardLevel=c.level;
    if(mode==='ls'){leadership=c.level;updateLeadershipUI();}
    else{experience=c.level;updateExperienceUI();}
    dlg.close();
  };
  dlg.onclick=e=>{if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close();}};
  for(const b of document.querySelectorAll('#load-button,#clear-load-btn,.rubber-btn'))b.addEventListener('click',()=>{states={};});
})();
