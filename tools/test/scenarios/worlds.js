// Maps and professions: one run per map, each with a different profession, played through the real
// buttons where it matters (mining, fishing, herbs, the treetop lookout, coconuts, springs, snow).
// Run it fresh each time (it starts four runs in a row from the title screen).
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, waitFor } = t;
  const fail = (m) => { throw new Error(m); };
  // Move the player next to the nearest object of a type (or a spot) and return the action target.
  const goTo = async (type, dx, dy) => {
    await evalG(([type, dx, dy]) => {
      const SV = gdjs.Survive;
      const a = SV.game.area;
      const p = SV.run.player;
      const o = a.objs.filter((x) => x.t === type).sort((u, v) => Math.hypot(u.x - a.cx, u.y - a.cy) - Math.hypot(v.x - a.cx, v.y - a.cy))[0];
      if (!o) throw new Error('no ' + type);
      p.x = o.x + dx;
      p.y = o.y + dy;
      // Loose sticks, stones and grass nearby would take the action button (not what this test is about).
      for (const q of a.objs.slice()) {
        if (['stick', 'stone', 'grass', 'item', 'mushroom'].includes(q.t) && Math.hypot(q.x - p.x, q.y - p.y) < 160) SV.game.removeObj(q);
      }
    }, [type, dx || 0, dy || 40]);
    await sleep(300);
    return (await state()).target;
  };
  const toMenu = async () => {
    if ((await state()).panel !== 'camp') {
      await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; SV.run.player.x = a.cx; SV.run.player.y = a.cy; SV.game.openCamp(); });
      await sleep(300);
    }
    await tapLabel('camp:menu');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 10000);
    await sleep(800);
  };

  // ---- Mountain Pass, miner: snow, mining rocks for stone and flint, flint and steel ----
  await start(t, 'miner', 'normal', 'mountain');
  let s = await state();
  console.log('mountain: inv', JSON.stringify(s.inv), 'fish', s.fish);
  if (!s.inv.pickaxe || !s.inv.fire_steel) fail('miner kit missing');
  await tapLabel('camp:forage');
  let tg = await goTo('rock', 0, 50);
  if (tg !== 'obj:Mine') fail('rock target ' + tg);
  for (let i = 0; i < 8 && (await state()).target === 'obj:Mine'; i++) await tapLabel('action');
  s = await state();
  console.log('after mining', JSON.stringify(s.inv));
  if (!(s.inv.stone >= 3)) fail('no stones from mining');
  await shot('60_mountain');
  // Light the fire with flint and steel (no matches packed? the menu packs matches: remove them).
  await evalG(() => {
    const SV = gdjs.Survive;
    SV.Run.remove('matches', SV.Run.count('matches'));
    SV.Run.add('stick', 6);
    SV.Run.add('stone', 4);
    SV.Run.add('dry_grass', 4);
    SV.run.weather.kind = 'clear';
    const a = SV.game.area;
    SV.run.player.x = a.cx;
    SV.run.player.y = a.cy;
    SV.game.openCamp();
  });
  await sleep(400);
  if ((await state()).fire.built === false) await tapLabel('camp:buildfire');
  await tapLabel('camp:light');
  // Flint and steel and matches: the game asks which.
  if ((await state()).panel === 'light') await tapLabel('light:steel');
  s = await state();
  if (!s.fire.lit) fail('flint and steel did not light the fire');
  console.log('fire lit with flint and steel');
  await tapLabel('camp:forage');
  // Snow: rain on the mountain falls as snow and fills a bottle with snow.
  await evalG(() => { const SV = gdjs.Survive; SV.run.weather.kind = 'rain'; SV.Run.add('bottle_empty', 1); SV.run.player.y += 300; });
  await sleep(1200);
  await shot('61_snow');
  const name = await evalG(() => gdjs.Survive.Weather.name());
  if (name !== 'Snow') fail('weather name ' + name);
  await tapLabel('second');
  s = await state();
  if (!s.inv.bottle_snow) fail('no snow bottle: ' + JSON.stringify(s.inv));
  console.log('snow caught');
  await toMenu();

  // ---- Island, fisher: salt sea, fishing, a spring, coconuts ----
  await start(t, 'fisher', 'normal', 'island');
  await tapLabel('camp:forage');
  await shot('62_island');
  // The sea: the action button fishes; drinking it is refused.
  await evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    const p = SV.run.player;
    // Stand on the shore, just out of the water.
    let best = null;
    for (let x = 40; x < a.size; x += 20) for (let y = 40; y < a.size; y += 20) {
      const d = SV.World.creekDist(a, x, y) - a.creek.w / 2;
      if (d > 30 && d < 50 && !a.objs.some((o) => Math.hypot(o.x - x, o.y - y) < 130) && (!best || Math.hypot(x - a.cx, y - a.cy) < Math.hypot(best[0] - a.cx, best[1] - a.cy))) best = [x, y];
    }
    p.x = best[0];
    p.y = best[1];
  });
  await sleep(400);
  tg = (await state()).target;
  if (tg !== 'fish:Fish') fail('shore target ' + tg);
  await shot('63_shore');
  await tapLabel('action');
  if ((await state()).panel !== 'fish') fail('no fishing panel');
  let caught = 0;
  for (let cast = 0; cast < 6 && !caught; cast++) {
    await tapLabel('fish:tap'); // Cast
    await waitFor(() => { const f = gdjs.Survive.game.debugState().fishing; return f && f.state !== 'wait'; }, 30000); // a bite can take 12 game seconds; the test browser runs slow
    s = await state();
    if (s.fishing.state !== 'bite') { console.log('cast', cast, s.fishing.state); continue; }
    if (cast === 0) await shot('64_bite');
    await tapLabel('fish:tap'); // Strike!
    s = await state();
    console.log('cast', cast, 'after strike', JSON.stringify(s.fishing));
    // Reel, easing off when the line gets tight.
    for (let i = 0; i < 200; i++) {
      s = await state();
      if (!s.fishing || s.fishing.state !== 'reel') break;
      if (i === 6) await shot('65_reel');
      if (s.fishing.tension < 55) await tapLabel('fish:tap');
      else await sleep(120);
    }
    s = await state();
    caught = s.inv.raw_fish || 0;
    console.log('cast', cast, 'fish', caught, 'fishing', JSON.stringify(s.fishing));
  }
  if (!caught) fail('no fish caught');
  await tapLabel('fish:stop');
  // A spring to drink from, a palm to shake.
  tg = await goTo('spring', 0, 40);
  if (tg !== 'water:Drink') fail('spring target ' + tg);
  await tapLabel('action');
  tg = await goTo('tree', 0, 30);
  if (tg !== 'obj:Shake palm') fail('palm target ' + tg);
  await tapLabel('action');
  s = await state();
  if (!s.inv.coconut) fail('no coconut');
  await shot('66_palm');
  console.log('island ok', JSON.stringify(s.inv));
  await toMenu();

  // ---- Swamp, medic: herbs, tea, bandages; murky water ----
  await start(t, 'medic', 'normal', 'swamp');
  await tapLabel('camp:forage');
  tg = await goTo('herb', 0, 30);
  if (tg !== 'obj:Pick herbs') fail('herb target ' + tg);
  await tapLabel('action');
  s = await state();
  if (s.inv.herbs !== 2) fail('medic should pick 2 herbs: ' + s.inv.herbs);
  await shot('67_swamp');
  // Hurt and sick: a bandage and herbal tea from the bag.
  await evalG(() => { const SV = gdjs.Survive; SV.run.player.health = 60; SV.run.player.sick = 5; SV.Run.add('bottle_safe', 1); });
  await tapLabel('bag');
  await sleep(300);
  await tapLabel('bag:use:bandage');
  await tapLabel('bag:close');
  await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; SV.run.player.x = a.cx; SV.run.player.y = a.cy; SV.game.openCamp(); });
  await sleep(300);
  await tapLabel('camp:craft');
  for (let i = 0; i < 4 && !(await evalG(() => gdjs.Survive.game.ui.findHit('craft:herbal_tea'))); i++) await tapLabel('craft:next');
  await tapLabel('craft:herbal_tea');
  await evalG(() => gdjs.Survive.game.closePanel());
  await tapLabel('bag');
  await sleep(300);
  let p = 0;
  while (!(await evalG(() => gdjs.Survive.game.ui.findHit('bag:drink:herbal_tea'))) && p++ < 4) await tapLabel('bag:next');
  await tapLabel('bag:drink:herbal_tea');
  s = await state();
  console.log('medic: health', Math.round(s.player.health), 'sick', s.player.sick);
  if (s.player.health < 95 || s.player.sick > 0) fail('bandage or tea did not work');
  await tapLabel('bag:close');
  await toMenu();

  // ---- Pine Lake, scout: climb a tree to see the way, compass ----
  await start(t, 'scout', 'hard', 'pinelake');
  await tapLabel('camp:forage');
  await evalG(() => { gdjs.Survive.run.hour = 11; gdjs.Survive.run.weather.kind = 'clear'; });
  tg = null;
  // A big enough tree.
  await evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    const tr = a.objs.filter((o) => o.t === 'tree' && (o.size || 1) >= 0.95)[0];
    SV.run.player.x = tr.x;
    SV.run.player.y = tr.y + 30;
  });
  await sleep(300);
  tg = (await state()).target;
  if (tg !== 'obj:Climb tree') fail('scout tree target ' + tg);
  await tapLabel('action');
  s = await state();
  if (s.panel !== 'lookout' || !s.scouted) fail('treetop lookout did not open');
  await shot('68_treetop');
  console.log('scout: known', JSON.stringify(s.known));
  await tapLabel('lookout:down');
  await toMenu();

  // ---- The profession and map pickers ----
  await tapLabel('new');
  await tapLabel('difficulty:normal');
  await shot('69_maps');
  await tapLabel('map:pinelake');
  await shot('70_professions');
};
