// Iron Man: one life, the save is deleted on death.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, waitFor } = t;
  await start(t, 'herbologist', 'ironman');
  await tapLabel('camp:forage');
  await evalG(() => { gdjs.Survive.run.hour += 1.2; });
  await sleep(1500);
  console.log('saved?', await evalG(() => !!localStorage.getItem('survive.run')));
  await evalG(() => { gdjs.Survive.run.player.health = 0.01; gdjs.Survive.run.player.heat = 0; });
  await waitFor(() => gdjs.Survive.game.debugState().panel === 'end');
  await shot('40_ironman_dead');
  console.log('save after death?', await evalG(() => !!localStorage.getItem('survive.run')), 'load button', await evalG(() => !!gdjs.Survive.game.ui.findHit('end:load')));
  await tapLabel('end:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu');
  console.log('continue button?', await evalG(() => !!gdjs.Survive.game.ui.findHit('continue')));
};
