// Getting your bearings: the way out is unknown until you climb a hill (not at night or in fog);
// from the top the road's direction and distance show, and the travel panel marks the road.
// Then the difficulty settings: Normal and Hard numbers at the start of a run.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG } = t;
  await start(t, 'hunter');
  const camp = await evalG(() => gdjs.Survive.game.ui.findHit('camp:travel') && gdjs.Survive.Travel.knownText());
  console.log('camp travel note:', camp);
  await tapLabel('camp:travel');
  let s = await state();
  console.log('paths (looks only shown):', JSON.stringify(s.paths.map((p) => [p.dir, p.look, p.kind, !!p.hunch])));
  await shot('40_travel_unknown');
  await tapLabel('travel:back');
  await tapLabel('camp:forage');
  // A hill (added if this area has none), in daylight and clear weather.
  const hill = await evalG(() => {
    const g = gdjs.Survive.game; const a = g.area; const run = gdjs.Survive.run;
    run.hour = 12; run.weather = { kind: 'clear', until: gdjs.Survive.now() + 6, next: 'cloudy', warned: true };
    let h = a.objs.find((o) => o.t === 'hill');
    const had = !!h;
    if (!h) { h = { id: a.nextId++, t: 'hill', x: a.cx + 450, y: a.cy - 450, r: 105, solid: true, size: 1 }; a.objs.push(h); g.view.addObj(h); }
    run.player.x = h.x; run.player.y = h.y + h.r + 30; run.player.facing = -Math.PI / 2;
    return had;
  });
  console.log('area had a hill:', hill);
  await sleep(500);
  await shot('41_hill');
  // Fog first: nothing to see.
  await evalG(() => { gdjs.Survive.run.weather.kind = 'fog'; });
  await sleep(300);
  console.log('target', (await state()).target);
  await tapLabel('action');
  console.log('in fog: panel', (await state()).panel);
  await evalG(() => { gdjs.Survive.run.weather.kind = 'clear'; });
  await sleep(300);
  await tapLabel('action');
  s = await state();
  console.log('climbed: panel', s.panel, 'known', JSON.stringify(s.known), 'remaining', s.remaining, 'scouted', s.scouted);
  await shot('42_hilltop');
  await tapLabel('lookout:down');
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; p.x = g.area.cx; p.y = g.area.cy + 40; });
  await sleep(400);
  await tapLabel('action');
  console.log('camp travel note now:', await evalG(() => gdjs.Survive.Travel.knownText()));
  await tapLabel('camp:travel');
  await shot('43_travel_known');
  await tapLabel('travel:back');
  // Difficulty numbers: back to the menu and start a Hard run.
  const numbers = () => evalG(() => {
    const R = gdjs.Survive.Run; const g = gdjs.Survive.game; const run = gdjs.Survive.run;
    const w = {}; for (let i = 0; i < 400; i++) { const k = gdjs.Survive.Weather.pickNext('cloudy'); w[k] = (w[k] || 0) + 1; }
    return { dif: run.difficulty, kcal: Math.round(run.player.kcal), remaining: run.remaining, cookWindow: g.cookWindow().toFixed(2),
      rabbits: g.area.rabbits.length, deer: g.area.deer.length, afterCloudy: w, regrow: R.dif('RegrowMul'), notice: Math.round(gdjs.Survive.Animals.noticeRange('walk')) };
  });
  console.log('normal', JSON.stringify(await numbers()));
  await tapLabel('camp:menu');
  await sleep(1500);
  await start(t, 'hunter', 'hard');
  console.log('hard', JSON.stringify(await numbers()));
  await shot('44_hard_start');
};
