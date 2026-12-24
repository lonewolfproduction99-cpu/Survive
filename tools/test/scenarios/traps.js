// Traps for deer: set a deer snare from the bag, a deer walks into it, finish it with the knife and
// butcher it; a snared deer can tear free; dig a spike pit and chase a deer across it.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, state, evalG, stick } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'hunter');
  await evalG(() => {
    const SV = gdjs.Survive;
    SV.Run.add('deer_snare', 1);
    SV.Run.add('stakes', 1);
    SV.Run.add('stick', 6);
    SV.run.hour = 10;
    SV.run.weather.kind = 'clear';
  });
  await tapLabel('camp:forage');
  // Out in the open, away from camp and water.
  const spot = async (dx, dy) => evalG(([dx, dy]) => {
    const SV = gdjs.Survive;
    const a = SV.game.area;
    let best = null;
    for (let x = 150; x < a.size - 150; x += 40) {
      for (let y = 150; y < a.size - 150; y += 40) {
        if (Math.hypot(x - a.cx, y - a.cy) < 380 || SV.World.creekDist(a, x, y) < a.creek.w / 2 + 150) continue;
        if (a.objs.some((o) => Math.hypot(o.x - x, o.y - y) < 80) || a.traps.some((o) => Math.hypot(o.x - x, o.y - y) < 300)) continue;
        // Room to run 500 px to the left and 200 to the right.
        let clear = true;
        for (let k = -500; k <= 200 && clear; k += 40) if (a.objs.some((o) => o.solid && Math.hypot(o.x - (x + k), o.y - y) < 60) || x + k < 40) clear = false;
        if (!clear) continue;
        const d = Math.hypot(x - (a.cx + dx), y - (a.cy + dy));
        if (!best || d < best[2]) best = [x, y, d];
      }
    }
    if (best) {
      SV.run.player.x = best[0];
      SV.run.player.y = best[1];
      SV.run.player.facing = 0;
      return best;
    }
    return null;
  }, [dx, dy]);
  const openBagAt = async (tag) => {
    await tapLabel('bag');
    await sleep(300);
    let n = 0;
    while (!(await evalG((g) => gdjs.Survive.game.ui.findHit(g), tag)) && n++ < 5) await tapLabel('bag:next');
    await tapLabel(tag);
  };
  if (!(await spot(-500, -500))) fail('no open spot');
  await sleep(200);
  await openBagAt('bag:sethere:deer_snare');
  let s = await state();
  const snare = s.traps.find((x) => x.kind === 'deer');
  if (!snare) fail('deer snare not set');
  console.log('deer snare at', snare.x, snare.y);
  // A grazing deer walks through it (a missed catch springs it: reset and try again).
  let caught = false;
  for (let i = 0; i < 8 && !caught; i++) {
    await evalG((tr) => {
      const SV = gdjs.Survive;
      const a = SV.game.area;
      let d = a.deer[0];
      if (!d) { d = SV.Deer.newDeer(a); a.deer.push(d); SV.game.view.addDeer(d); }
      d.x = tr.x - 60; d.y = tr.y; d.tx = tr.x + 80; d.ty = tr.y; d.state = 'graze'; d.wait = 0; d.tried = null;
      SV.run.player.x = tr.x - 500; // out of its sight
    }, snare);
    await sleep(3500);
    s = await state();
    const tr = s.traps.find((x) => x.kind === 'deer');
    console.log('try', i, 'snare', tr.state);
    if (tr.state === 'caught') caught = true;
    else if (tr.state === 'sprung') await evalG(() => { gdjs.Survive.game.area.traps.find((x) => x.kind === 'deer').state = 'set'; gdjs.Survive.game.view.drawTraps(); });
  }
  if (!caught) fail('deer snare never caught');
  await evalG((tr) => { gdjs.Survive.run.player.x = tr.x - 40; gdjs.Survive.run.player.y = tr.y + 30; }, snare);
  await sleep(500);
  await shot('80_snared');
  s = await state();
  if (s.target !== 'trap:Finish the deer') fail('target ' + s.target);
  await tapLabel('action');
  await sleep(300);
  s = await state();
  console.log('after finishing: target', s.target);
  if (s.target !== 'obj:Butcher') fail('no carcass to butcher: ' + s.target);
  await tapLabel('action');
  s = await state();
  console.log('venison', s.inv.raw_venison, 'trapping', s.skills.trapping);
  if (!s.inv.raw_venison) fail('butchering gave no meat');
  // A snared deer left too long tears free.
  await evalG(() => {
    const SV = gdjs.Survive;
    const tr = SV.game.area.traps.find((x) => x.kind === 'deer');
    tr.state = 'caught';
    SV.data.balance.DeerEscapePerHour = 1;
    SV.game.view.drawTraps();
  });
  await sleep(4000);
  s = await state();
  const after = s.traps.find((x) => x.kind === 'deer').state;
  console.log('left alone:', after);
  if (after !== 'sprung') fail('snared deer never escaped');
  await evalG(() => { gdjs.Survive.data.balance.DeerEscapePerHour = 0.12; });

  // The spike pit: dig it, then drive a deer across.
  if (!(await spot(500, -500))) fail('no spot for the pit');
  await sleep(200);
  const h0 = (await state()).hour;
  await openBagAt('bag:digpit:stakes');
  s = await state();
  const pit = s.traps.find((x) => x.kind === 'pit');
  if (!pit) fail('pit not dug');
  console.log('pit dug in', Math.round(((s.hour - h0 + 24) % 24) * 10) / 10, 'h at', pit.x, pit.y);
  await sleep(300);
  await shot('81_pit');
  let fell = false;
  for (let i = 0; i < 4 && !fell; i++) {
    await evalG((p) => {
      const SV = gdjs.Survive;
      const a = SV.game.area;
      let d = a.deer[0];
      if (!d) { d = SV.Deer.newDeer(a); a.deer.push(d); SV.game.view.addDeer(d); }
      d.x = p.x - 110; d.y = p.y; d.state = 'graze'; d.wait = 5; d.angle = 0; d.tried = null;
      SV.run.player.x = p.x - 420; SV.run.player.y = p.y;
    }, pit);
    await sleep(300);
    await stick(1.6, 0, 900); // run at it: it bolts away, over the pit
    await sleep(800);
    s = await state();
    fell = s.traps.find((x) => x.kind === 'pit').state === 'sprung';
    console.log('drive', i, 'pit', s.traps.find((x) => x.kind === 'pit').state, 'deer', JSON.stringify(s.deer.slice(0, 1)));
  }
  if (!fell) fail('the deer never fell in the pit');
  // Nothing else lying by the pit to take the action button (sticks, stones, mushrooms are random).
  await evalG((p) => {
    const g = gdjs.Survive.game;
    for (const o of g.area.objs.slice()) if (['stick', 'stone', 'grass', 'mushroom', 'herb', 'item', 'bush'].includes(o.t) && Math.hypot(o.x - p.x, o.y - p.y) < 220) g.removeObj(o);
    gdjs.Survive.run.player.x = p.x - 50; gdjs.Survive.run.player.y = p.y + 40;
  }, pit);
  await sleep(500);
  await shot('82_pit_catch');
  s = await state();
  if (s.target !== 'obj:Butcher') fail('pit target ' + s.target);
  await tapLabel('action');
  await sleep(200);
  s = await state();
  console.log('after butchering the pit deer: target', s.target, 'sticks', s.inv.stick);
  if (s.target !== 'trap:Reset pit') fail('reset target ' + s.target);
  await tapLabel('action');
  s = await state();
  if (s.traps.find((x) => x.kind === 'pit').state !== 'set') fail('pit not reset');
  console.log('pit reset, trapping', s.skills.trapping);
};
