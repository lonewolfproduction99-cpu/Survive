// Menu flow up to the first area (shared by the scenarios).
module.exports = async ({ tapLabel, waitFor, sleep, evalG }, profession, difficulty, map) => {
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
  // Head into wooded land: a barren way (no trees, plants or animals) would leave the scenarios nothing to use.
  const dir = await evalG(() => {
    const o = gdjs.Survive.game.options || [];
    const i = o.findIndex((x) => !(gdjs.Survive.Travel.land(x.land) || {}).Barren);
    if (i < 0 && o[0]) o[0].land = 'forest';
    return Math.max(0, i);
  });
  await tapLabel('dir:' + dir);
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1000);
};
