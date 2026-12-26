/* Keep the existing Hearts calculations authoritative.
   This script derives the visual progress from their rendered output. */
(function () {
  'use strict';

  function getMilestonePresentation(games, requirementLabel, seasonLabel) {
    const required = Number.parseInt(requirementLabel, 10);
    const played = Math.max(0, Number.parseInt(games, 10) || 0);
    const progress = required > 0 ? Math.min(100, 100 * played / required) : 0;
    const label = String(requirementLabel).replace(/\s*→\s*$/, '').trim();
    const status = String(seasonLabel).trim();
    const state = status.includes('❌') ? 'unavailable'
      : status.includes('✔') || status.includes('✓') ? 'reached'
      : 'pending';
    return { label, progress, state };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getMilestonePresentation };
  }
  if (typeof document === 'undefined') return;

  const popup = document.getElementById('game-popup');
  const games = document.getElementById('games-played');
  const loyal = document.getElementById('loyal-status');
  if (!popup || !games || !loyal) return;

  const milestones = Array.from(popup.querySelectorAll('.heart-row'))
    .map(row => ({
      row,
      requirement: row.querySelector('.heart-label'),
      season: row.querySelector('.heart-season'),
      boost: row.querySelector('.heart-boost')
    }))
    .filter(milestone => milestone.requirement && milestone.season);

  // Boost labels follow the existing game data, including any later changes.
  if (typeof heartBoosts !== 'undefined') {
    milestones.forEach(({ boost }, index) => {
      if (boost && Number.isFinite(heartBoosts[index + 1])) {
        boost.textContent = '+' + heartBoosts[index + 1] + '%';
      }
    });
  }

  function render() {
    loyal.dataset.loyal = String(loyal.textContent.trim() === 'YES');
    for (const { row, requirement, season } of milestones) {
      const result = getMilestonePresentation(games.textContent, requirement.textContent, season.textContent);
      // The legacy updater includes a text arrow which is now redundant in the grid.
      if (requirement.textContent !== result.label) requirement.textContent = result.label;
      row.dataset.heartState = result.state;
      row.style.setProperty('--heart-progress', result.progress + '%');
    }
  }

  // Observe only text updated by main.js; never change the original calculations.
  const observer = new MutationObserver(render);
  for (const target of [games, loyal, ...milestones.flatMap(m => [m.requirement, m.season])]) {
    observer.observe(target, { childList: true, characterData: true, subtree: true });
  }
  render();
  const academy=document.getElementById("heart-academy-games");
  function updateAcademyVisibility(){document.getElementById("heart-academy-label").hidden=!(parseAgeString(document.querySelector(".player-age").textContent).age<20)}
  new MutationObserver(updateAcademyVisibility).observe(document.querySelector(".player-age"),{childList:true,subtree:true,characterData:true});
  updateAcademyVisibility();
  academy.addEventListener("change",()=>{academy.value=Math.max(0,Math.min(350,Math.floor(+academy.value||0)));updateHeartsBasedOnGames(+games.textContent||0);computeMaxCareerHeart();});

  const gameInput = document.getElementById('game-input');
  const gameOk = document.getElementById('game-ok');
  if (gameInput && gameOk) gameInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      gameOk.click();
    }
  });
})();
