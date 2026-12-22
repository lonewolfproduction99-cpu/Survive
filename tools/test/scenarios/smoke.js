// Title -> new run -> first area; a few screenshots.
module.exports = async ({ shot, sleep, tapLabel, state, waitFor }) => {
  await shot('01_title');
  await tapLabel('new');
  await shot('02_difficulty');
  await tapLabel('difficulty:normal');
  await tapLabel('map:pinelake');
  await shot('03_profession');
  await tapLabel('profession:hunter');
  await tapLabel('profession:go');
  await tapLabel('extra:matches');
  await tapLabel('extra:bottle_empty');
  await shot('04_extras');
  await tapLabel('start');
  await tapLabel('search');
  await shot('05_crash');
  await tapLabel('headout');
  await shot('06_direction');
  await tapLabel('dir:0');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1500);
  await shot('07_area_camp');
  console.log(JSON.stringify(await state()).slice(0, 1500));
};
