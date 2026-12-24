// Lumberjack: chop a tree, make cordage, build the lean-to, light a fire with the fire plow,
// chase a rabbit until it tires, die, load the last save, quit and continue from the title.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, tapGame, rawTap, stick, state, evalG, waitFor } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'lumberjack');
  await tapLabel('camp:forage');
  // Chop the nearest tree (the Lumberjack's hatchet: 3 chops).
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player;
    const o = g.area.objs.filter((o) => o.t === 'tree').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    p.x = o.x + 50; p.y = o.y; });
  await sleep(300);
  for (let i = 0; i < 3; i++) { console.log('target', (await state()).target); await tapLabel('action'); }
  let s = await state();
  console.log('after chopping', JSON.stringify(s.inv), 'woodcutting', s.skills.woodcutting);
  await shot('30_stump');
  // Give materials for the lean-to the quick way, then craft cordage and build it.
  await evalG(() => { const R = gdjs.Survive.Run; R.add('dry_grass', 6); R.add('stick', 8); });
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; p.x = g.area.cx; p.y = g.area.cy + 50; });
  await sleep(300);
  await tapLabel('action');
  await tapLabel('camp:craft');
  await tapLabel('craft:cordage');
  await tapLabel('craft:cordage');
  await tapLabel('craft:back');
  await tapLabel('camp:shelter');
  await tapLabel('camp:buildfire');
  s = await state();
  console.log('shelter', s.shelter, 'fire', JSON.stringify(s.fire), 'inv', JSON.stringify(s.inv));
  // No matches: Light fire needs a bow drill first. Craft one (2 sticks, 1 cordage).
  await evalG(() => { gdjs.Survive.Run.remove('matches', 99); gdjs.Survive.Run.add('dry_grass', 3); gdjs.Survive.Run.add('stick', 2); gdjs.Survive.game.openCamp(); });
  await sleep(300);
  const lightOff = await evalG(() => gdjs.Survive.game.ui.findHit('camp:light'));
  if (!lightOff || !lightOff.disabled) fail('Light fire should wait for a bow drill');
  await tapLabel('camp:craft');
  await tapLabel('craft:cordage');
  await evalG(() => gdjs.Survive.game.openCraft(1));
  await sleep(300);
  if (!(await evalG(() => gdjs.Survive.game.ui.findHit('craft:bow_drill')))) await evalG(() => gdjs.Survive.game.openCraft(0));
  await tapLabel('craft:bow_drill');
  if (!(await state()).inv.bow_drill) fail('no bow drill crafted');
  await tapLabel('craft:back');
  // A glowing ember that does not catch (forced): no fire, the drill wears.
  await evalG(() => { gdjs.Survive.testDrill = 1; const g = gdjs.Survive.game; g.openFirePlow(); for (let i = 0; i < 20; i++) g.rub(); });
  await sleep(600);
  s = await state();
  const t1 = await evalG(() => gdjs.Survive.game.ui.toasts.map((x) => x.msg));
  console.log('failed ember', JSON.stringify(s.fire), JSON.stringify(t1), 'drill wear', await evalG(() => gdjs.Survive.run.wear.bow_drill));
  if (s.fire.lit || !t1.some((m) => m.includes('died in the tinder'))) fail('the ember should have failed');
  await evalG(() => { gdjs.Survive.testDrill = 0; gdjs.Survive.game.openCamp(); });
  await sleep(300);
  await tapLabel('camp:light');
  await shot('31_fireplow');
  const h = await evalG(() => gdjs.Survive.game.ui.findHit('plow:rub'));
  const t0 = Date.now();
  for (let i = 0; i < 200 && (await state()).panel === 'fireplow'; i++) {
    await rawTap(h.x + h.w / 2 + (i % 2) * 30, h.y + h.h / 2);
    if (i % 10 === 0) console.log('  plow', i, ((Date.now() - t0) / 1000).toFixed(1) + 's', await evalG(() => { const p = gdjs.Survive.game.plow; return p && Math.round(p.heat) + ' ' + p.time.toFixed(1); }), await evalG(() => gdjs.Survive.tapCount));
  }
  // Software rendering here is too slow for real rapid taps: rub through the game's own handler.
  if ((await state()).panel === 'fireplow') console.log('  (slow taps did not light it; rubbing quickly in code)');
  console.log('  state now', JSON.stringify(await evalG(() => { const g = gdjs.Survive.game; return [Object.getOwnPropertyNames(Object.getPrototypeOf(g)).join(','), g.panel, gdjs.Survive.run && gdjs.Survive.run.areaNo, g.debugState().scene]; })));
  if ((await state()).panel !== 'fireplow' && !(await state()).fire.lit) { await evalG(() => gdjs.Survive.game.openFirePlow()); }
  for (let i = 0; i < 16; i++) { await evalG(() => gdjs.Survive.game.rub()); await sleep(120); }
  await sleep(400);
  s = await state();
  console.log('after plow panel', s.panel, 'fire', JSON.stringify(s.fire), 'firecraft', s.skills.firecraft);
  // Leftover rapid taps from the plow may have opened another camp panel: back to the camp.
  if ((await state()).panel !== 'camp') await evalG(() => gdjs.Survive.game.openCamp());
  await sleep(300);
  await shot('32_camp_built');
  await tapLabel('camp:forage');
  // Chase: stand behind a grazing rabbit and run at it.
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player;
    const r = g.area.rabbits[0]; r.state = 'graze'; r.wait = 99; g.view.showRabbit(r, true);
    p.x = r.x - 260; p.y = r.y; if (p.x < 40) p.x = r.x + 260; });
  const chase = async () => {
    for (let i = 0; i < 40; i++) {
      const d = await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const r = g.area.rabbits[0];
        if (!r) return null; return { dx: r.x - p.x, dy: r.y - p.y, st: r.state, ft: r.fleeT }; });
      if (!d) return 'gone';
      console.log('  chase', i, Math.round(Math.hypot(d.dx, d.dy)), d.st, d.ft && d.ft.toFixed(1));
      const len = Math.hypot(d.dx, d.dy);
      if (len < 50) { await tapLabel('action'); const inv = (await state()).inv; if (inv.raw_rabbit) return 'caught after ' + i; }
      await stick((d.dx / len) * 1.6, (d.dy / len) * 1.6, len < 220 ? 220 : 500);
    }
    return 'not caught';
  };
  console.log('chase:', await chase(), 'kcal', Math.round((await state()).player.kcal));
  await shot('33_chase');
  // Death on Normal: the last save loads.
  await evalG(() => { gdjs.Survive.run.player.health = 0.01; gdjs.Survive.run.player.water = 0; });
  await waitFor(() => gdjs.Survive.game.debugState().panel === 'end');
  await shot('34_dead');
  await tapLabel('end:load');
  await waitFor(() => { const s = gdjs.Survive.game.debugState(); return s.scene === 'Area' && !s.over; });
  s = await state();
  console.log('loaded: health', s.player.health, 'day', s.day, 'shelter', s.shelter);
  await sleep(500);
  await tapLabel('camp:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu');
  await sleep(500);
  await shot('35_title_continue');
  await tapLabel('continue');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area');
  console.log('continued day', (await state()).day);
};
