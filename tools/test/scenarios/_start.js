// Menu flow up to the first area (shared by the scenarios).
module.exports = async ({ tapLabel, waitFor, sleep }, profession, difficulty, map) => {
  await tapLabel('new');
  await tapLabel('difficulty:' + (difficulty || 'normal'));
  await tapLabel('map:' + (map || 'pinelake'));
  await tapLabel('profession:' + (profession || 'hunter'));
  await tapLabel('profession:go');
  await tapLabel('extra:matches');
  await tapLabel('extra:bottle_empty');
  await tapLabel('start');
  await tapLabel('search');
  await tapLabel('headout');
  await tapLabel('dir:0');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1000);
};
