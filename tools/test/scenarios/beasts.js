// Boar, fox, wolves and bear: a boar charges and gores you, a bow shot drops it, butcher it (boar meat
// and a hide); a fox bolts; at night a wolf pack circles and bites you away from the fire but keeps
// off it at camp; a charging bear falls into a spike pit; sleeping with no fire lets wolves in; a fur
// cloak keeps you warm.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, hold, state, evalG } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'hunter');
  await evalG(() => {
    const SV = gdjs.Survive;
    SV.Run.add('bow', 1); SV.Run.add('arrow', 12); SV.Run.add('stakes', 1); SV.Run.add('cordage', 4); SV.Run.add('wolf_pelt', 2);
    SV.run.hour = 10;
    SV.run.weather.kind = 'clear';
    SV.run.weapon = 'bow';
  });
  await tapLabel('camp:forage');
  // An open spot far from camp, with a clear line to the east.
  const spot = () => evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    let x = a.cx + 600;
    const y = a.cy;
    if (SV.World.inWater(a, x, y) || SV.World.creekDist(a, x, y) < a.creek.w / 2 + 120) x = a.cx - 600;
    for (const o of a.objs.slice()) if (o.solid && Math.hypot(o.x - (x + 150), o.y - y) < 550) SV.game.removeObj(o);
    SV.run.player.x = x; SV.run.player.y = y; SV.run.player.facing = 0;
    return [x, y];
  });
  const place = (type, dx, dy, st) => evalG(([type, dx, dy, st]) => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    const p = SV.run.player;
    const b = SV.Beasts.make(a, type);
    b.x = p.x + dx; b.y = p.y + dy; b.tx = b.x; b.ty = b.y; b.wait = 99; b.state = st || 'graze'; b.angle = Math.atan2(-dy, -dx);
    a.beasts.push(b);
    SV.game.view.addBeast(b);
    return b.id;
  }, [type, dx, dy, st]);
  const clearBeasts = () => evalG(() => { const g = gdjs.Survive.game; for (const b of g.area.beasts) g.view.removeBeast(b); g.area.beasts = []; });
  await clearBeasts();
  const [px, py] = await spot();
  // The boar: walk at it until it charges.
  await place('boar', 330, 0);
  const h0 = (await state()).player.health;
  let charged = false;
  for (let i = 0; i < 30 && !charged; i++) {
    await evalG(() => { gdjs.Survive.run.player.x += 12; });
    await sleep(150);
    const st = await state(); const b = st.beasts.find((x) => x.type === 'boar'); if (i % 5 === 0) console.log('  step', i, JSON.stringify(b), st.player.x, st.panel);
    if (b && (b.state === 'charge' || b.state === 'back')) charged = true;
  }
  if (!charged) fail('the boar never charged');
  await shot('90_boar_charge');
  await sleep(2000);
  let s = await state();
  console.log('boar charge: health', h0, '->', s.player.health, 'boar', JSON.stringify(s.beasts));
  if (s.player.health >= h0) fail('the boar charge did no harm');
  // Bow: full draw at the boar (fixed spread).
  const aim = (type) => evalG((type) => {
    const SV = gdjs.Survive;
    const p = SV.run.player;
    const b = SV.game.area.beasts.find((x) => x.type === type);
    b.state = 'graze'; b.wait = 99; b.tx = b.x; b.ty = b.y; b.t = 0;
    p.x = b.x - 300; p.y = b.y; p.facing = 0;
    return !!b;
  }, type);
  const shoot = async () => {
    await evalG(() => { window.__r = Math.random; Math.random = () => 0.5; });
    await hold('action', 1600);
    await sleep(500);
    await evalG(() => { Math.random = window.__r; });
  };
  for (let i = 0; i < 3 && (await state()).beasts.some((b) => b.type === 'boar'); i++) {
    await aim('boar');
    await sleep(200);
    await shoot();
    s = await state();
    console.log('shot', i, JSON.stringify(s.beasts), 'health', s.player.health);
    await evalG(() => { gdjs.Survive.run.player.health = 100; });
  }
  if (s.beasts.some((b) => b.type === 'boar')) fail('the boar did not go down');
  await evalG(() => { const g = gdjs.Survive.game; const c = g.area.objs.find((o) => o.t === 'carcass' && o.beast === 'boar'); const p = gdjs.Survive.run.player; p.x = c.x - 40; p.y = c.y; });
  await sleep(400);
  await shot('91_boar_down');
  s = await state();
  // An arrow lying by it comes first.
  for (let i = 0; i < 4 && s.target !== 'obj:Butcher'; i++) {
    await tapLabel('action');
    await sleep(200);
    s = await state();
  }
  if (s.target !== 'obj:Butcher') fail('boar target ' + s.target);
  await tapLabel('action');
  s = await state();
  console.log('boar butchered: pork', s.inv.raw_pork, 'hide', s.inv.boar_hide);
  if (!s.inv.raw_pork || !s.inv.boar_hide) fail('no boar meat or hide');
  // The fox runs.
  await place('fox', 110, 0);
  await sleep(1500);
  s = await state();
  const fox = s.beasts.find((b) => b.type === 'fox');
  console.log('fox', JSON.stringify(fox));
  if (!fox || fox.state !== 'flee') fail('the fox did not run');
  await clearBeasts();

  // Night: wolves come, circle and bite out in the open.
  await evalG(() => {
    const SV = gdjs.Survive;
    SV.run.hour = 22;
    SV.game.area.wolfNight = null;
    SV.run.player.health = 100;
    SV.data.maps.find((m) => m.Id === SV.run.map).Wolves = 1;
  });
  await sleep(400);
  s = await state();
  // The pack comes on a 95% roll per night: let another night roll if this one missed.
  for (let i = 0; i < 2 && s.beasts.filter((b) => b.type === 'wolf').length < 2; i++) {
    await evalG(() => { gdjs.Survive.game.area.wolfNight = null; });
    await sleep(400);
    s = await state();
  }
  const wolves = s.beasts.filter((b) => b.type === 'wolf');
  console.log('wolves arrive', wolves.length);
  if (wolves.length < 2) fail('no wolf pack at night');
  await evalG(() => { for (const b of gdjs.Survive.game.area.beasts) { const p = gdjs.Survive.run.player; b.x = p.x + (Math.random() - 0.5) * 500; b.y = p.y + 300; b.lunge = 1; } });
  await sleep(6000);
  s = await state();
  console.log('in the dark: health', s.player.health, JSON.stringify(s.beasts.map((b) => b.state)));
  await shot('92_wolves');
  if (s.player.health >= 100) fail('the wolves never bit');
  // At the lit fire they keep off.
  await evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8;
    SV.game.view.drawCamp();
    SV.run.player.x = a.cx; SV.run.player.y = a.cy + 40; SV.run.player.health = 100;
    for (const b of a.beasts) { b.state = 'prowl'; b.x = a.cx + 500; b.y = a.cy; }
  });
  await sleep(7000);
  s = await state();
  const minD = Math.min(...s.beasts.map((b) => Math.hypot(b.x - s.player.x, b.y - s.player.y)));
  console.log('at the fire: health', s.player.health, 'nearest wolf', Math.round(minD));
  await shot('93_wolves_fire');
  if (s.player.health < 100) fail('wolves bit at the fire');
  if (minD < 260) fail('a wolf came into the firelight');
  // Shoot one: the pack runs.
  await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; const w = a.beasts[0]; SV.run.player.x = w.x - 250; SV.run.player.y = w.y; w.x = SV.run.player.x + 250; for (const b of a.beasts) b.lunge = 99; });
  await evalG(() => { const SV = gdjs.Survive; for (const b of SV.game.area.beasts) { b.state = 'prowl'; b.slot = 0; } });
  // The hit itself (aiming at a circling wolf is not what this checks).
  const res = await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; return SV.Beasts.hit(a, a.beasts[0], 1); });
  s = await state();
  console.log('wolf hit:', res, JSON.stringify(s.beasts.map((b) => b.state)));
  if (s.beasts.some((b) => b.state !== 'flee')) fail('the pack did not run');
  await clearBeasts();
  // A bear charging across a pit.
  await evalG(() => { const SV = gdjs.Survive; SV.run.hour = 12; SV.game.area.fire.lit = false; SV.game.view.drawCamp(); SV.run.player.health = 100; });
  await spot();
  await evalG(() => { gdjs.Survive.run.player.energy = 100; });
  await tapLabel('bag');
  let n = 0;
  while (!(await evalG((g) => gdjs.Survive.game.ui.findHit(g), 'bag:digpit:stakes')) && n++ < 5) await tapLabel('bag:next');
  await tapLabel('bag:digpit:stakes');
  s = await state();
  const pit = s.traps.find((x) => x.kind === 'pit');
  if (!pit) fail('no pit');
  await evalG((p) => { const SV = gdjs.Survive; SV.run.hour = 12; SV.run.player.x = p.x - 140; SV.run.player.y = p.y; SV.run.player.health = 100; SV.data.balance.PitRunCatch = 1; }, pit);
  await place('bear', 340, 0, 'charge');
  await sleep(2500);
  s = await state();
  console.log('bear:', JSON.stringify(s.beasts), 'pit', s.traps.find((x) => x.kind === 'pit').state, 'health', s.player.health);
  await shot('94_bear_pit');
  await evalG(() => { gdjs.Survive.data.balance.PitRunCatch = 0.9; });
  if (s.traps.find((x) => x.kind === 'pit').state !== 'sprung') fail('the bear did not fall in the pit');
  // Sleep with no fire in wolf country: they come in (fixed roll).
  await evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    SV.run.player.x = a.cx; SV.run.player.y = a.cy; SV.run.hour = 20; SV.run.player.health = 100;
    a.fire.lit = false;
    SV.run.player.kcal = 2500; SV.run.player.water = 100; SV.run.player.heat = 100; SV.run.player.sick = 0;
    SV.data.balance.WolfCampChance = 50;
    SV.game.openCamp();
  });
  await tapLabel('camp:sleep');
  await evalG(() => { gdjs.Survive.data.balance.WolfCampChance = 0.35; });
  s = await state();
  console.log('slept without a fire: health', s.player.health);
  if (s.player.health >= 100) fail('no wolves in the dark camp');
  await shot('95_wolves_night');
  // Fur cloak: warmer.
  const t0 = await evalG(() => gdjs.Survive.Body.furWarmth());
  await evalG(() => { gdjs.Survive.run.skills.building = gdjs.Survive.Run.xpFor(3); gdjs.Survive.game.openCamp(); });
  await tapLabel('camp:craft');
  n = 0;
  while (!(await evalG((g) => gdjs.Survive.game.ui.findHit(g), 'craft:fur_cloak')) && n++ < 6) await tapLabel('craft:next');
  await shot('96_craft_cloak');
  await tapLabel('craft:fur_cloak');
  const t1 = await evalG(() => gdjs.Survive.Body.furWarmth());
  console.log('fur warmth', t0, '->', t1, 'cloak', (await state()).inv.fur_cloak);
  if (t1 - t0 < 5) fail('the cloak is not warm');
};
