// Art tour: screenshots of the Ninja Adventure sprites in place (camp with fire, food, rack and tent; the
// player walking each way; trees, bushes, rocks, the hill; rabbits and deer up close; a snare with a catch;
// a carcass and dropped items; night and rain).
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, stick, state, evalG } = t;
  await start(t, 'hunter');
  // A finished camp: fire with food on it, the rack with meat, the lean-to.
  await evalG(() => {
    const SV = gdjs.Survive;
    const g = SV.game;
    const a = g.area;
    a.fire.built = true;
    a.fire.lit = true;
    a.fire.fuel = 6;
    a.fire.cook = [{ id: 'raw_rabbit', t: 0 }, { id: 'mushroom', t: 0.3 }, { id: 'bottle_raw', t: 0 }];
    a.rack = { items: [{ id: 'raw_venison', t: 0 }, { id: 'raw_rabbit', t: 5 }] };
    a.shelter = true;
    a.traps.push({ x: a.cx + 150, y: a.cy + 170, state: 'set', t: SV.now() });
    a.traps.push({ x: a.cx + 210, y: a.cy + 150, state: 'caught', t: SV.now() });
    g.view.drawTraps();
    a.objs.push({ id: a.nextId++, t: 'carcass', x: a.cx - 180, y: a.cy + 170, r: 30, meat: 3, a: 0 });
    a.objs.push({ id: a.nextId++, t: 'item', item: 'spear', x: a.cx - 120, y: a.cy + 210, r: 12 });
    a.objs.push({ id: a.nextId++, t: 'item', item: 'arrow', x: a.cx - 90, y: a.cy + 190, r: 12 });
    for (const o of a.objs.slice(-2 - 1)) g.view.addObj(o);
    g.view.drawCamp();
    SV.Run.add('bow', 1);
    SV.Run.add('arrow', 4);
    SV.Run.add('spear', 1);
  });
  await tapLabel('camp:forage');
  await sleep(400);
  await shot('50_camp');
  // Walk each way.
  for (const [dx, dy, n] of [[1, 0, 'right'], [0, 1, 'down'], [-1, 0, 'left'], [0, -1, 'up']]) {
    await stick(dx, dy, 600);
  }
  await shot('51_walked');
  // Next to the nearest tree, bush and rock, with rabbits and a deer brought close.
  await evalG(() => {
    const g = gdjs.Survive.game;
    const a = g.area;
    const p = a.player || g.player || gdjs.Survive.run.player;
    const near = (t) => a.objs.filter((o) => o.t === t).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0];
    const b = near('bush');
    if (b) { p.x = b.x + 40; p.y = b.y + 120; }
    a.rabbits.slice(0, 2).forEach((r, i) => { r.x = p.x - 120 + i * 240; r.y = p.y - 60; r.state = 'graze'; g.view.showRabbit(r, true); });
    (a.deer || []).slice(0, 1).forEach((d) => { d.x = p.x + 60; d.y = p.y + 200; });
  });
  await sleep(600);
  await shot('52_forage');
  const hill = await evalG(() => {
    const g = gdjs.Survive.game;
    const h = g.area.objs.find((o) => o.t === 'hill');
    if (!h) return false;
    const p = gdjs.Survive.run.player;
    p.x = h.x; p.y = h.y + 170;
    return true;
  });
  await sleep(500);
  if (hill) await shot('53_hill');
  // Night by the fire, then rain.
  await evalG(() => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    const p = SV.run.player;
    p.x = a.cx + 40; p.y = a.cy + 90;
    SV.run.hour = 22;
  });
  await sleep(600);
  await shot('54_night');
  await evalG(() => {
    const SV = gdjs.Survive;
    SV.run.hour = 13;
    SV.run.weather.kind = 'rain';
  });
  await sleep(600);
  await shot('55_rain');
  const s = await state();
  console.log('weapon', s.weapon, 'player', JSON.stringify(s.player));
};
