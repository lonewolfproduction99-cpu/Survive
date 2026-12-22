// The intro: offered on the first New run, then every step played through (moving, gathering,
// berries, eating, drinking, camp, fire, spear, the rabbit, the spear back, dusk) and the bear.
// Checks the hint advances, nothing is saved, and the end panel leads to the run setup.
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, waitFor, stick, hold } = t;
  const fail = (m) => { throw new Error(m); };
  const step = () => evalG(() => { const T = gdjs.Survive.run && gdjs.Survive.run.tutorial; return T ? gdjs.Survive.Intro.steps[T.step].id : null; });
  const ids = ['move', 'gather', 'berries', 'eat', 'drink', 'camp', 'fire', 'spear', 'hunt', 'fetch', 'hill', 'lookout', 'logs', 'heavy', 'travel', 'dusk', 'bear'];
  // Wait for step id (or a later one: a step already done is passed over). True when at exactly id.
  const expect = async (id, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 4000)) {
      const cur = await step();
      if (ids.indexOf(cur) >= ids.indexOf(id)) return cur === id;
      await sleep(150);
    }
    fail('expected step ' + id + ', at ' + (await step()));
  };
  // Stand next to whatever the arrow points at.
  const goArrow = async (dx) => {
    const ok = await evalG((d) => {
      const SV = gdjs.Survive; const g = SV.game; const s = SV.Intro.steps[SV.run.tutorial.step];
      const w = s.arrow && s.arrow(g); if (!w) return false;
      SV.run.player.x = w.x + (d || 22); SV.run.player.y = w.y; return true;
    }, dx);
    await sleep(350);
    return ok;
  };
  await tapLabel('new');
  if ((await state()).screen !== 'intro') fail('no intro offer on the first New run');
  await shot('80_intro_offer');
  await tapLabel('intro:play');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
  await sleep(1200);
  await shot('81_intro_move');
  await expect('move');
  await stick(1, 0.2, 1200);
  await expect('gather');
  await goArrow();
  await shot('82_intro_gather');
  for (let i = 0; i < 14 && (await step()) === 'gather'; i++) {
    await goArrow();
    await tapLabel('action');
  }
  console.log('inv after gather', JSON.stringify((await state()).inv));
  if (await expect('berries')) {
    await goArrow(30);
    await shot('83_intro_berries');
    await tapLabel('action');
  } else console.log('berries picked while gathering: step passed over');
  await expect('eat');
  await tapLabel('bag');
  await sleep(300);
  await shot('84_intro_eat');
  await tapLabel('bag:eat:berries');
  await expect('drink');
  await tapLabel('bag:close');
  await sleep(500);
  await shot('85_intro_drink_far');
  await goArrow(0);
  console.log('at the creek, target', (await state()).target);
  await shot('86_intro_drink');
  // Something on the bank may take the action button: then the small Drink button shows.
  const second = await evalG(() => gdjs.Survive.game.hud.secondKey || '');
  console.log('second buttons:', second);
  await tapLabel(second.startsWith('Drink') ? 'second' : 'action');
  await expect('camp');
  await evalG(() => { const SV = gdjs.Survive; SV.run.player.x = SV.game.area.cx; SV.run.player.y = SV.game.area.cy + 60; });
  await sleep(400);
  await shot('87_intro_camp');
  await tapLabel('action');
  await expect('fire');
  await shot('88_intro_fire');
  await tapLabel('camp:buildfire');
  await tapLabel('camp:light');
  await expect('spear');
  await tapLabel('camp:craft');
  await sleep(300);
  await shot('89_intro_craft');
  await tapLabel('craft:spear');
  await expect('hunt');
  await sleep(300);
  await shot('90_intro_hunt_panel');
  if ((await state()).panel === 'craft') await tapLabel('craft:back');
  await tapLabel('camp:forage');
  await sleep(500);
  await shot('91_intro_rabbit');
  // Close in and throw.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const r = g.area.rabbits.find((x) => x.id === SV.run.tutorial.rabbit);
    r.state = 'graze'; r.wait = 9; SV.run.player.x = r.x - 120; SV.run.player.y = r.y; SV.run.player.facing = 0;
  });
  await sleep(300);
  await hold('action', 700);
  await expect('fetch', 5000);
  console.log('rabbits caught', await evalG(() => gdjs.Survive.run.stats.caught));
  await goArrow(10);
  await shot('92_intro_fetch');
  for (let i = 0; i < 3 && (await step()) === 'fetch'; i++) await tapLabel('action');
  // The hill: the way home.
  await expect('hill');
  await sleep(300);
  await shot('92a_intro_hill');
  await evalG(() => { const SV = gdjs.Survive; const h = SV.game.area.objs.find((o) => o.t === 'hill'); SV.run.player.x = h.x; SV.run.player.y = h.y + 150; });
  await sleep(400);
  for (let i = 0; i < 5 && (await step()) === 'hill'; i++) {
    console.log('by the hill:', (await state()).target);
    await tapLabel('action');
  }
  await expect('lookout');
  await sleep(300);
  await shot('92b_intro_lookout');
  await tapLabel('lookout:down');
  // Logs: too heavy to travel, drop one.
  await expect('logs');
  for (let i = 0; i < 8 && (await step()) === 'logs'; i++) { await goArrow(10); await tapLabel('action'); }
  await expect('heavy');
  await shot('92c_intro_heavy');
  await tapLabel('bag');
  await sleep(300);
  await shot('92d_intro_drop');
  await tapLabel('bag:drop:log');
  await expect('travel');
  await tapLabel('bag:close');
  await evalG(() => { const SV = gdjs.Survive; SV.run.player.x = SV.game.area.cx; SV.run.player.y = SV.game.area.cy + 60; });
  await sleep(400);
  await tapLabel('action');
  await sleep(300);
  await shot('92e_intro_camp_travel');
  await tapLabel('camp:travel');
  await sleep(300);
  await shot('92f_intro_travel');
  const tr = await evalG(() => { const SV = gdjs.Survive; return { load: SV.Travel.loadText(), mul: SV.Travel.loadMul(), paths: SV.Travel.paths(SV.game.area).map((o) => [o.dir, o.kind, o.hours, SV.Travel.hours(o)]) }; });
  console.log('travel', JSON.stringify(tr));
  const road = tr.paths.findIndex((o) => o[1] === 'toward');
  await tapLabel('travel:' + road);
  await waitFor(() => gdjs.Survive.run.areaNo === 2 && gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.Intro.g === gdjs.Survive.game, 20000);
  await sleep(800);
  await expect('dusk');
  await sleep(2500);
  await shot('93_intro_dusk');
  await expect('bear', 15000);
  await sleep(600);
  await shot('94_intro_bear');
  console.log('bear', JSON.stringify((await state()).beasts));
  const probe = async (tag) => console.log(tag, JSON.stringify(await evalG(() => { const SV = gdjs.Survive; const g = SV.game; const b = g.area.beasts.find((x) => x.scripted);
    return { b: b && [Math.round(b.x), Math.round(b.y), b.state, Math.round(b.t * 10) / 10], p: [Math.round(SV.run.player.x), Math.round(SV.run.player.y), Math.round(SV.run.player.health)], over: SV.run.over, panel: g.panel }; })));
  // Run from it: it is faster.
  for (let i = 0; i < 6 && !(await state()).over; i++) { await stick(-1, 1, 900); await probe('run'); }
  for (let i = 0; i < 6 && !(await state()).over; i++) { await sleep(800); await probe('stand'); }
  await waitFor(() => !!gdjs.Survive.run.over, 15000);
  await sleep(300);
  await shot('95a_intro_mauled');
  await waitFor(() => !!gdjs.Survive.game.ui.findHit('end:start'), 5000);
  await sleep(500);
  await shot('95_intro_eaten');
  const end = await evalG(() => ({ over: gdjs.Survive.run.over, cause: gdjs.Survive.game.deathCause(), saved: localStorage.getItem('survive.run'),
    seen: gdjs.Survive.Intro.seen(), start: !!gdjs.Survive.game.ui.findHit('end:start') }));
  console.log('end', JSON.stringify(end));
  if (end.over !== 'dead' || !/bear/.test(end.cause)) fail('not eaten by the bear');
  if (end.saved) fail('the intro saved a run');
  if (!end.seen || !end.start) fail('end panel / seen flag');
  await tapLabel('end:start');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 20000);
  await sleep(800);
  const s = await state();
  console.log('menu screen', s.screen);
  if (s.screen !== 'difficulty') fail('end did not lead to the setup');
  await shot('96_after_intro');
};
