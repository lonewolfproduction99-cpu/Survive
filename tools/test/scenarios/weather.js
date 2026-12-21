// Weather: rain soaks you in the open (less under a tree, not under the lean-to), wet clothes chill
// you and dry by the fire, rainwater fills bottles, matches fizzle and storms drown an unsheltered
// fire, the sky warns before rain, fog and storm screens, wading soaks you.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG } = t;
  await start(t, 'hunter');
  await tapLabel('camp:forage');
  const setWeather = (kind, next, hours) => evalG((a) => {
    const run = gdjs.Survive.run;
    run.weather = { kind: a[0], until: gdjs.Survive.now() + a[2], next: a[1], warned: false };
  }, [kind, next, hours]);
  const wet = async () => { const s = await state(); return s.wet; };
  // Out in the open, in the rain.
  await setWeather('rain', 'storm', 6);
  const open = await evalG(() => {
    const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const a = g.area;
    for (let i = 0; i < 400; i++) {
      const x = 200 + Math.random() * 1600; const y = 200 + Math.random() * 1600;
      if (gdjs.Survive.World.inCamp(a, x, y) || gdjs.Survive.World.creekDist(a, x, y) < 120) continue;
      if (a.objs.some((o) => o.t === 'tree' && Math.hypot(o.x - x, o.y - y) < 90)) continue;
      p.x = x; p.y = y; p.wet = 0; return true;
    }
    return false;
  });
  const temps = async () => evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player;
    return { air: Math.round(gdjs.Survive.Run.airTemp()), felt: Math.round(gdjs.Survive.Body.feltTemp(g.area, p.x, p.y)) }; });
  console.log('open spot', open, 'temps dry', JSON.stringify(await temps()));
  await sleep(1500);
  await shot('30_rain');
  await evalG(() => gdjs.Survive.game.passTime(1));
  console.log('wet after 1 h in the open', await wet(), JSON.stringify(await temps()));
  // Under a tree.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const tr = g.area.objs.find((o) => o.t === 'tree');
    p.x = tr.x + 20; p.y = tr.y; p.wet = 0; g.passTime(1); });
  console.log('wet after 1 h under a tree', await wet());
  // Catch rain in the empty bottle.
  await sleep(400);
  console.log('inv before', JSON.stringify((await state()).inv));
  await tapLabel('second');
  console.log('inv after catch', JSON.stringify((await state()).inv));
  // Camp in the rain: a match can fizzle.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const R = gdjs.Survive.Run;
    R.add('stick', 30); R.add('dry_grass', 3); R.add('cordage', 3); R.add('matches', 3); p.x = g.area.cx; p.y = g.area.cy + 40; g.openCamp(); });
  await tapLabel('camp:buildfire');
  await evalG(() => { window.__r = Math.random; Math.random = () => 0.1; });
  await tapLabel('camp:light');
  await evalG(() => { Math.random = window.__r; });
  let s = await state();
  console.log('fizzle: lit', s.fire.lit, 'matches', s.inv.matches);
  await evalG(() => { window.__r = Math.random; Math.random = () => 0.9; });
  await tapLabel('camp:light');
  await evalG(() => { Math.random = window.__r; });
  s = await state();
  console.log('second match: lit', s.fire.lit);
  // A storm drowns the unsheltered fire.
  await setWeather('storm', 'rain', 6);
  await evalG(() => { const g = gdjs.Survive.game; g.area.fire.fuel = 8; window.__r = Math.random; Math.random = () => 0.05; g.passTime(0.5); Math.random = window.__r; g.openCamp(); });
  s = await state();
  console.log('storm, no shelter: lit', s.fire.lit, 'fuel', s.fire.fuel.toFixed(2));
  await shot('31_storm');
  // With the lean-to: relight and the storm only burns fuel faster.
  await tapLabel('camp:shelter');
  await evalG(() => { window.__r = Math.random; Math.random = () => 0.9; });
  await tapLabel('camp:light');
  await evalG(() => { Math.random = window.__r; });
  await evalG(() => { const g = gdjs.Survive.game; g.area.fire.fuel = 8; window.__r = Math.random; Math.random = () => 0.05; g.passTime(2); Math.random = window.__r; g.openCamp(); });
  s = await state();
  console.log('storm with lean-to: lit', s.fire.lit, 'fuel after 2 h', s.fire.fuel.toFixed(2), 'wet in camp', s.wet);
  // Drying by the fire once it clears.
  await setWeather('clear', 'cloudy', 6);
  await evalG(() => { const g = gdjs.Survive.game; gdjs.Survive.run.player.wet = 100; g.passTime(1); });
  console.log('wet after 1 h by the fire', await wet());
  // The sky warns an hour before rain.
  await setWeather('cloudy', 'rain', 0.6);
  await sleep(1500);
  console.log('warned', JSON.stringify((await state()).weather));
  await evalG(() => gdjs.Survive.game.passTime(1));
  console.log('an hour later', JSON.stringify((await state()).weather));
  // Fog, and wading in the creek.
  await tapLabel('camp:forage');
  await setWeather('fog', 'clear', 6);
  await sleep(1200);
  await shot('32_fog');
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const c = g.area.creek.pts[Math.floor(g.area.creek.pts.length / 2)];
    p.x = c[0]; p.y = c[1]; p.wet = 0; });
  await sleep(3000);
  console.log('wet after wading a few seconds', await wet());
  await setWeather('storm', 'rain', 6);
  await sleep(1500);
  await shot('33_storm_field');
};
