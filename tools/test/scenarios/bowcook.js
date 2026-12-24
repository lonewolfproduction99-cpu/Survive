// Bows and cooking: craft a stave, a bow and arrows (Hunter skips the level), cook on the fire with
// its window (take off in time, let one burn), smoke meat on the rack, then hunt deer with the bow:
// a full draw kills, a weak shot wounds (blood trail, it beds down), butcher with the knife.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, hold, state, evalG } = t;
  await start(t, 'hunter');
  let s = await state();
  console.log('panel at start', s.panel);
  await evalG(() => {
    const R = gdjs.Survive.Run;
    R.add('log', 1); R.add('cordage', 5); R.add('stick', 12); R.add('stone', 3); R.add('dry_grass', 2);
    R.add('raw_rabbit', 2); R.add('mushroom', 1); R.add('bottle_raw', 1);
    gdjs.Survive.game.openCamp();
  });
  await tapLabel('camp:buildfire');
  await tapLabel('camp:light');
  // Crafting: bow stave, bow, arrows.
  await tapLabel('camp:craft');
  // Turn to the page that has each recipe.
  const craftTap = async (tag) => {
    let n = 0;
    while (!(await evalG((g) => gdjs.Survive.game.ui.findHit(g), tag)) && n++ < 6) await tapLabel('craft:next');
    await tapLabel(tag);
  };
  await craftTap('craft:bow_stave');
  await shot('20_craft_bow');
  await craftTap('craft:bow');
  await craftTap('craft:arrow');
  await craftTap('craft:arrow');
  s = await state();
  console.log('after craft', JSON.stringify(s.inv), 'hour', s.hour.toFixed(2));
  await tapLabel('craft:back');
  // Cooking: rabbit, mushroom, water.
  await evalG(() => { const g = gdjs.Survive.game; g.area.fire.fuel = 0.4; g.area.fire.lit = true; g.view.drawCamp(); });
  await tapLabel('camp:cook');
  await tapLabel('cook:fuel');
  await tapLabel('cook:fuel');
  console.log('fuel', await evalG(() => gdjs.Survive.game.area.fire.fuel.toFixed(2)));
  await tapLabel('cook:put:raw_rabbit');
  await tapLabel('cook:put:mushroom');
  await tapLabel('cook:put:bottle_raw');
  await shot('21_cook_start');
  for (let i = 0; i < 3; i++) await tapLabel('cook:wait');
  s = await state();
  console.log('cook after 45 min', JSON.stringify(s.cook));
  await shot('22_cook_ready');
  const takeWhen = async (id, want) => {
    const i = await evalG((a) => {
      const g = gdjs.Survive.game;
      return g.area.fire.cook.findIndex((sl) => sl.id === a[0] && g.cookInfo(sl).state === a[1]);
    }, [id, want]);
    if (i < 0) return 'not ' + want;
    await tapLabel('cook:take:' + i);
    return 'took ' + id;
  };
  console.log(await takeWhen('raw_rabbit', 'done'), await takeWhen('bottle_raw', 'done'));
  // The mushroom stays on: it burns.
  for (let i = 0; i < 2; i++) await tapLabel('cook:wait');
  console.log(await takeWhen('mushroom', 'burnt'));
  s = await state();
  console.log('inv after cooking', JSON.stringify(s.inv), 'cook', JSON.stringify(s.cook));
  await tapLabel('cook:back');
  // Smoking rack.
  await tapLabel('camp:rack');
  await tapLabel('rack:build');
  await tapLabel('rack:put:raw_rabbit');
  await shot('23_rack');
  await evalG(() => { const g = gdjs.Survive.game; g.area.fire.fuel = 9; g.area.fire.lit = true; g.passTime(4.1, { rest: true }); g.openRack(); });
  await tapLabel('rack:take:0');
  s = await state();
  console.log('after smoking', JSON.stringify(s.inv), 'rack', JSON.stringify(s.rack));
  await shot('24_rack_done');
  await tapLabel('rack:back');
  await tapLabel('camp:forage');
  // Hunt: stand 380 units from a grazing deer and take a full draw.
  const aimAt = async (i, dist) => evalG((a) => {
    const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const d = g.area.deer[a[0]];
    d.state = 'graze'; d.wait = 60; d.tx = d.x; d.ty = d.y;
    p.x = d.x; p.y = d.y + a[1]; if (p.y > g.area.size - 40) p.y = d.y - a[1];
    p.facing = Math.atan2(d.y - p.y, d.x - p.x);
    // Clear the line of fire (a tree in the way stops the arrow, which the test is not about).
    for (const o of g.area.objs.slice()) {
      if (!o.solid) continue;
      const t = Math.max(0, Math.min(1, ((o.x - p.x) * (d.x - p.x) + (o.y - p.y) * (d.y - p.y)) / ((d.x - p.x) ** 2 + (d.y - p.y) ** 2)));
      if (Math.hypot(o.x - (p.x + (d.x - p.x) * t), o.y - (p.y + (d.y - p.y) * t)) < 60) g.removeObj(o);
    }
    return { deer: g.area.deer.length, d: [Math.round(d.x), Math.round(d.y)] };
  }, [i, dist]);
  console.log('deer', JSON.stringify(await aimAt(0, 380)));
  await sleep(400);
  s = await state();
  console.log('target', s.target, 'weapon', s.weapon);
  await evalG(() => { window.__r = Math.random; Math.random = () => 0.5; });
  await hold('action', 2000);
  await sleep(700);
  await evalG(() => { Math.random = window.__r; });
  s = await state();
  console.log('after full draw', JSON.stringify(s.deer), 'carcass', await evalG(() => gdjs.Survive.game.area.objs.filter((o) => o.t === 'carcass').length));
  await shot('25_deer_down');
  await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const c = g.area.objs.find((o) => o.t === 'carcass');
    if (c) { p.x = c.x + 40; p.y = c.y; } });
  await sleep(400);
  console.log('carcass target', (await state()).target);
  await tapLabel('action');
  await sleep(300);
  console.log('then', (await state()).target);
  await tapLabel('action');
  s = await state();
  console.log('after butcher', JSON.stringify(s.inv));
  // A weak shot at another deer: it is wounded, bleeds and beds down.
  const n = await evalG(() => gdjs.Survive.game.area.deer.length);
  if (n) {
    await evalG(() => { const R = gdjs.Survive.Run; R.add('arrow', 3); });
    await aimAt(0, 260);
    await sleep(300);
    // The aim's random spread is fixed for this one shot.
    await evalG(() => { window.__r = Math.random; Math.random = () => 0.5; });
    const hp = hold('action', 900);
    for (let k = 0; k < 4; k++) { await sleep(250); const q = await state(); console.log('  hold', JSON.stringify(q.aim), q.shot, q.inv.arrow, q.target); }
    await hp;
    await sleep(800);
    await evalG(() => { Math.random = window.__r; });
    s = await state();
    console.log('after weak shot', JSON.stringify(s.deer));
    await sleep(5000);
    s = await state();
    console.log('later', JSON.stringify(s.deer), 'blood', s.blood);
    await evalG(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const d = g.area.deer[0];
      if (d) { p.x = d.x - 150; p.y = d.y + 60; } });
    await sleep(500);
    await shot('26_blood_trail');
  }
  // Spear and bow: the switch.
  await evalG(() => gdjs.Survive.Run.add('spear', 1));
  await sleep(400);
  s = await state();
  console.log('weapon before switch', s.weapon);
  await tapLabel('weapon');
  s = await state();
  console.log('weapon after switch', s.weapon);
  await evalG(() => { const g = gdjs.Survive.game; g.startAim(); });
  await sleep(900);
  await shot('27_drawing');
  await evalG(() => { gdjs.Survive.game.aim = null; });
};
