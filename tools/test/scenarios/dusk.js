// "Make a fire before dark": from 3 h before dusk the game says what the camp fire still needs (the pit and what
// is missing for it, lighting it, fuel to last into the night), at 3 h, 1.5 h and at dusk, once each, with
// "Head back to camp" when far away late in the day, and a short reminder in the HUD until the fire is ready.
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, shot } = t;
  const fail = (m) => { throw new Error(m); };
  const toasts = () => evalG(() => gdjs.Survive.game.ui.toasts.map((x) => x.msg));
  const hud = () => evalG(() => gdjs.Survive.game.hud.weather.getText());
  const at = async (hour, setup) => {
    await evalG(([h, s]) => { const SV = gdjs.Survive; const g = SV.game; g.ui.toasts = []; g.ui.drawToasts(); if (s) (new Function('SV', 'g', s))(SV, g); SV.run.hour = h; }, [hour, setup || '']);
    await sleep(1500);
    return { toasts: await toasts(), hud: await hud() };
  };
  await start(t, 'hunter');
  await evalG(() => { const SV = gdjs.Survive; SV.game.closePanel(); SV.run.inv.stick = 1; SV.run.inv.dry_grass = 0; SV.Weather.set && SV.Weather.set('clear'); });
  // Early afternoon: nothing.
  let r = await at(13.5);
  if (r.toasts.some((m) => m.includes('daylight')) || r.hud.includes('dark')) fail('warned too early: ' + JSON.stringify(r));
  // 17:00, no fire pit and short of sticks and grass.
  r = await at(16.97);
  console.log('17:00', JSON.stringify(r));
  const w1 = r.toasts.find((m) => m.includes('daylight'));
  if (!w1 || !w1.includes('Build a fire pit') || !w1.includes('2 sticks') || !w1.includes('1 dry grass')) fail('3 h warning: ' + w1);
  if (!r.hud.includes('dark in 3 h · no fire')) fail('hud: ' + r.hud);
  await shot('60_dusk_3h');
  // Once per stage.
  await evalG(() => { gdjs.Survive.game.ui.toasts = []; });
  await sleep(1200);
  if ((await toasts()).some((m) => m.includes('daylight'))) fail('the 3 h warning repeated');
  // 18:30, pit built but not lit, far from camp: head back.
  r = await at(18.47, "SV.Run.add('stick', 3); SV.Run.add('dry_grass', 1); g.buildFire(); g.closePanel(); g.ui.toasts = []; SV.run.player.x = g.area.cx + 900;");
  console.log('18:30', JSON.stringify(r));
  const w2 = r.toasts.find((m) => m.includes('daylight'));
  if (!w2 || !w2.includes('Head back to camp and light your fire') || w2.split('camp').length > 2) fail('1.5 h warning: ' + w2);
  if (!r.hud.includes('dark in 1.5 h · fire not lit')) fail('hud: ' + r.hud);
  await shot('61_dusk_light');
  // Dusk, lit but with an hour of fuel.
  r = await at(19.98, "g.fireLit(true); g.closePanel(); g.area.fire.fuel = 1; g.ui.toasts = []; SV.run.player.x = g.area.cx; SV.run.player.y = g.area.cy + 300;");
  console.log('dusk', JSON.stringify(r));
  const w3 = r.toasts.find((m) => m.startsWith('It is getting dark'));
  if (!w3 || !w3.includes('burns out at about') || !w3.includes('gather sticks')) fail('dusk warning: ' + w3);
  if (!r.hud.includes('fire low')) fail('hud: ' + r.hud);
  await shot('62_dusk_fuel');
  // Fed: the reminder goes.
  await evalG(() => { gdjs.Survive.game.area.fire.fuel = 8; });
  await sleep(600);
  if ((await hud()).includes('dark')) fail('reminder stayed with a full fire');
  // The next evening with the fire ready: no warning.
  r = await at(16.97, 'SV.run.day += 1; g.area.fire.fuel = 10;');
  if (r.toasts.some((m) => m.includes('daylight')) || r.hud.includes('dark')) fail('warned with the fire ready: ' + JSON.stringify(r));
};
