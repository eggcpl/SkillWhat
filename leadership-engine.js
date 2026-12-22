/* SkillWhat - calendar-based Leadership XP projection. All XP arithmetic uses quarters. */
(function (root) {
  'use strict';
  const LEAGUE = new Set([4,5,8,9,10,11,12,15,16,17,18,19,22,23,24,25,26,29]);
  const SEASON_LENGTH = 35, LEVEL_XP = 500, MAX_LEVEL = 30;
  const calendar = Object.freeze(Array.from({length: SEASON_LENGTH}, (_, i) => {
    const day = i + 1;
    const league = Number(LEAGUE.has(day));
    const ladder = Number(day >= 4 && day <= 29);
    const championship = day === 17 || day === 20 ? 3 : 0;
    const lockdown = day === 32 ? 3 : 0;
    return Object.freeze({day, league, ladder, championship, lockdown,
      baseXP: league * 24 + ladder * 7 + (championship + lockdown) * 12});
  }));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, Number.isFinite(+n) ? +n : min));
  const abs = (season, day) => (season - 1) * SEASON_LENGTH + day - 1;
  const moment = date => ({season: Math.floor(date / SEASON_LENGTH) + 1, day: date % SEASON_LENGTH + 1});
  const perSeason = extra => calendar.reduce((sum,d) => sum + d.baseXP,0) * (extra ? 1.25 : 1);
  function project(settings) {
    const season = Math.floor(clamp(settings.season,1,10000));
    const day = Math.floor(clamp(settings.day,1,35));
    const level = Math.floor(clamp(settings.level,0,MAX_LEVEL));
    const partial = level === MAX_LEVEL ? 0 : Math.round(clamp(settings.xp,0,499.75)*4);
    const age = Math.floor(clamp(settings.age,15,60));
    const birthday = Math.floor(clamp(settings.birthday,1,35));
    const retire = Math.floor(clamp(settings.retire,15,60));
    const start = abs(season,day), initial = level*LEVEL_XP*4+partial;
    const firstBirthday = abs(season+(birthday<=day?1:0),birthday);
    const retirement = retire <= age ? start : firstBirthday + (retire-age-1)*SEASON_LENGTH;
    const ageAt = date => age + (date < firstBirthday ? 0 : 1+Math.floor((date-firstBirthday)/SEASON_LENGTH));
    const milestones = [];
    let units = initial;
    const first = start + (settings.includeToday ? 0 : 1);
    let currentLevel = level;
    let careerUnits = initial;
    // Run until both the end of the career and the LS30 theoretical target have been reached.
    for (let date=first; date<retirement || units<MAX_LEVEL*LEVEL_XP*4; date++) {
      const daily = calendar[date % SEASON_LENGTH];
      units = Math.min(MAX_LEVEL*LEVEL_XP*4, units + daily.baseXP*(settings.extra?5:4));
      if(date<retirement) careerUnits=units;
      const newLevel = Math.floor(units/(LEVEL_XP*4));
      while(currentLevel < newLevel) {
        currentLevel++;
        milestones.push({level:currentLevel,...moment(date), offset:date-start, age:ageAt(date), beforeRetirement:date<retirement});
      }
    }
    const target = level===MAX_LEVEL ? {level,season,day,offset:0,age,beforeRetirement:true} : milestones.find(m=>m.level===MAX_LEVEL);
    const remainingSeason = calendar.filter(d=>d.day>day || (settings.includeToday && d.day===day)).reduce((sum,d)=>sum+d.baseXP,0)*(settings.extra?1.25:1);
    return {milestones, target, careerLevel:Math.floor(careerUnits/(LEVEL_XP*4)),careerXP:careerUnits/4,
      retirement:{...moment(retirement),offset:Math.max(0,retirement-start),age:retire},seasonXP:perSeason(settings.extra),remainingSeason,
      start:{season,day,level,xp:partial/4,age},initialXP:initial/4};
  }
  const engine=Object.freeze({calendar,perSeason,project,LEVEL_XP,MAX_LEVEL});
  if(typeof module!=='undefined'&&module.exports) module.exports=engine;
  else root.SkillWhatLeadership=engine;
})(typeof globalThis!=='undefined'?globalThis:this);
