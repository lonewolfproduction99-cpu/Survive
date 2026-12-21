// The core loop: forage, pick things up, build and light a fire, craft a spear, throw it at a
// rabbit, set a snare on a trail, sleep, check the snare, travel on.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, stick, hold, state, evalG, waitFor } = t;
  await start(t, 'hunter');
  await tapLabel('camp:forage');
  await stick(0, -1, 900); // walk north
  await shot('10_walk');
  let s = await state();
  console.log('after walk', Math.round(s.player.x), Math.round(s.player.y), s.target);
  // Stand next to the nearest stick and pick it up with the action button.
  const pick = async (type) => {
    const ok = await evalG((type) => {
      const g = gdjs.Survive.game; const p = gdjs.Survive.run.player;
      const o = g.area.objs.filter((o) => o.t === type).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!o) return false; p.x = o.x + 30; p.y = o.y; return true;
    }, type);
    if (!ok) return null;
    await sleep(300);
    const before = await state();
    await tapLabel('action');
    const after = await state();
    return [before.target, JSON.stringify(after.inv)];
  };
  for (const type of ['stick', 'stick', 'stick', 'stone', 'grass', 'grass', 'bush', 'mushroom']) console.log('pick', type, JSON.stringify(await pick(type)));
  await shot('11_picked');
  // Back to camp: the action button says Camp.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; p.x = g.area.cx + 60; p.y = g.area.cy + 60; });
  await sleep(400);
  console.log('in camp target', (await state()).target);
  await tapLabel('action');
  await tapLabel('camp:buildfire');
  await tapLabel('camp:light');
  s = await state();
  console.log('fire', JSON.stringify(s.fire), 'inv', JSON.stringify(s.inv));
  await tapLabel('camp:craft');
  await shot('12_craft');
  await tapLabel('craft:spear');
  await tapLabel('craft:back');
  await shot('13_camp_fire');
  await tapLabel('camp:forage');
  // Find a rabbit and throw the spear at it from 150 units.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player;
    const r = g.area.rabbits.find((r) => r.state !== 'hidden') || g.area.rabbits[0];
    r.state = 'graze'; r.wait = 30; g.view.showRabbit(r, true); p.x = r.x; p.y = r.y + 150; if (p.y > g.area.size - 30) p.y = r.y - 150;
    p.facing = Math.atan2(r.y - p.y, r.x - p.x); });
  await sleep(300);
  console.log('throw target', (await state()).target);
  await hold('action', 1600);
  await sleep(900);
  await shot('14_after_throw');
  s = await state();
  console.log('caught', JSON.stringify(s.inv), 'rabbits', s.rabbits.length);
  // Snare on the busiest trail spot.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const ks = g.area.tracks;
    let best = null; let bn = -1; for (const k of ks) { const n = ks.filter((q) => Math.hypot(q.x - k.x, q.y - k.y) < 60).length; if (n > bn) { bn = n; best = k; } }
    p.x = best.x; p.y = best.y + 30; p.facing = -Math.PI / 2; });
  await sleep(400);
  await shot('15_tracks');
  await tapLabel('bag');
  await shot('16_bag');
  await tapLabel('bag:sethere:snare');
  s = await state();
  console.log('traps', JSON.stringify(s.traps));
  // Night falls: go to camp and sleep.
  await evalG(() => { const run = gdjs.Survive.run; run.hour = 21; const g = gdjs.Survive.game; run.player.x = g.area.cx; run.player.y = g.area.cy + 40; });
  await sleep(800);
  await shot('17_night');
  await tapLabel('action');
  await tapLabel('camp:sleep');
  await sleep(500);
  s = await state();
  console.log('after sleep day', s.day, 'hour', s.hour.toFixed(2), 'player', JSON.stringify(s.player), 'traps', JSON.stringify(s.traps));
  await shot('18_morning');
  await tapLabel('camp:travel');
  await shot('19_travel');
  await tapLabel('travel:0');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.game.debugState().areaNo === 2, 20000);
  await sleep(800);
  await shot('20_new_area');
  s = await state();
  console.log('area', s.areaNo, 'remaining', s.remaining, 'day', s.day, 'skills', JSON.stringify(s.skills));
};
