/* SkillWhat - calendar-based Leadership Points projection. LP is rounded per match. */
(function (root) {
  'use strict';
  const LEAGUE = new Set([4,5,8,9,10,11,12,15,16,17,18,19,22,23,24,25,26,29]);
  const SEASON_LENGTH = 35, LEVEL_LP = 500, MAX_LEVEL = 30, MAX_BOOST = 5;
  const gains = Object.freeze({academy:28,league:24,ladder:7,tournament:12});
  const matchLP = (type,extra=false) => Math.round(gains[type]*(extra?1.25:1));
  const calendar = Object.freeze(Array.from({length: SEASON_LENGTH}, (_, i) => {
    const day = i + 1;
    const league = Number(LEAGUE.has(day));
    const ladder = Number(day >= 4 && day <= 29);
    const championship = day === 17 || day === 20 ? 3 : 0;
    const lockdown = day === 32 ? 3 : 0;
    return Object.freeze({day, league, ladder, championship, lockdown,
      baseLP: league * gains.league + ladder * gains.ladder + (championship + lockdown) * gains.tournament});
  }));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, Number.isFinite(+n) ? +n : min));
  const abs = (season, day) => (season - 1) * SEASON_LENGTH + day - 1;
  const moment = date => ({season: Math.floor(date / SEASON_LENGTH) + 1, day: date % SEASON_LENGTH + 1});
  const boost = level => Math.min(MAX_BOOST,Math.round(clamp(level,0,MAX_LEVEL)*2)/10);
  function dailyLP(d,age,extra=false){
    if(age<13)return 0;
    if(age<20)return matchLP('academy',extra);
    return d.league*matchLP('league',extra)+d.ladder*matchLP('ladder',extra)+(d.championship+d.lockdown)*matchLP('tournament',extra);
  }
  const perSeason=(extra=false,age=20)=>calendar.reduce((sum,d)=>sum+dailyLP(d,age,extra),0);
  function project(settings) {
    const season = Math.floor(clamp(settings.season,1,10000));
    const day = Math.floor(clamp(settings.day,1,35));
    const level = Math.floor(clamp(settings.level,0,MAX_LEVEL));
    const partial = level === MAX_LEVEL ? 0 : Math.round(clamp(settings.lp ?? settings.xp,0,LEVEL_LP-1));
    const age = Math.floor(clamp(settings.age,13,60));
    const birthday = Math.floor(clamp(settings.birthday,1,35));
    const retire = Math.floor(clamp(settings.retire,13,60));
    const start = abs(season,day), initial = level*LEVEL_LP+partial;
    // The displayed age is already the new age on the current birthday.
    const firstBirthday = abs(season+(birthday<=day?1:0),birthday);
    const ageAt = date => age+1+Math.floor((date-firstBirthday)/SEASON_LENGTH);
    const retirement = retire <= age ? start : firstBirthday + (retire-age-1)*SEASON_LENGTH;
    const milestones = [];
    let units = initial;
    const first = start + (settings.includeToday ? 0 : 1);
    let currentLevel = level;
    let careerUnits = initial;
    const max = MAX_LEVEL*LEVEL_LP;
    // Continue only to show the theoretical LS30 date when beyond retirement.
    for (let date=first; date<retirement || units<max; date++) {
      const a=ageAt(date), daily=calendar[date % SEASON_LENGTH];
      units = Math.min(max, units + dailyLP(daily,a,settings.extra));
      if(date<retirement) careerUnits=units;
      const newLevel = Math.floor(units/LEVEL_LP);
      while(currentLevel < newLevel) {
        currentLevel++;
        milestones.push({level:currentLevel,...moment(date), offset:date-start, age:a, beforeRetirement:date<retirement});
      }
    }
    const target = level===MAX_LEVEL ? {level,season,day,offset:0,age,beforeRetirement:true} : milestones.find(m=>m.level===MAX_LEVEL);
    const seasonStart=abs(season,1);
    const seasonDays=calendar.map(d=>{
      const date=seasonStart+d.day-1,a=ageAt(date);
      return {...d,age:a,academy:a>=13&&a<20,retired:date>=retirement,lp:date<retirement?dailyLP(d,a,settings.extra):0};
    });
    const seasonLP=seasonDays.reduce((sum,d)=>sum+d.lp,0);
    const remainingSeason=seasonDays.filter(d=>d.day>day || (settings.includeToday && d.day===day)).reduce((sum,d)=>sum+d.lp,0);
    return {milestones, target, careerLevel:Math.floor(careerUnits/LEVEL_LP),careerLP:careerUnits,remainder:careerUnits%LEVEL_LP,
      retirement:{...moment(retirement),offset:Math.max(0,retirement-start),age:retire},seasonLP,remainingSeason,seasonDays,
      start:{season,day,level,lp:partial,age},initialLP:initial};
  }
  const engine=Object.freeze({calendar,gains,matchLP,dailyLP,perSeason,project,boost,LEVEL_LP,MAX_LEVEL,MAX_BOOST});
  if(typeof module!=='undefined'&&module.exports) module.exports=engine;
  else root.SkillWhatLeadership=engine;
})(typeof globalThis!=='undefined'?globalThis:this);
