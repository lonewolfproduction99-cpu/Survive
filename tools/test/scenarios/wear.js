// Tools wear out (Items[].Uses): an axe per blow, a pick per blow, a knife per craft and per carcass, a rod per
// cast, flint and steel per strike, a bow per shot, a spear per throw (a snapped spear is not left on the
// ground). A warning at 80%, then "broke!", the item leaves the bag; with two, the second one carries on.
// The bag shows "% left".
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, shot } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'lumberjack');
  await evalG(() => gdjs.Survive.game.closePanel());
  const toasts = () => evalG(() => gdjs.Survive.game.ui.toasts.map((x) => x.msg));
  // The axe: chop trees until it breaks.
  const axe = await evalG(() => { const SV = gdjs.Survive; return SV.Run.toolFor('Axe'); });
  const uses = await evalG((id) => gdjs.Survive.item(id).Uses, axe);
  console.log('axe', axe, 'uses', uses);
  if (!uses) fail('the axe has no Uses');
  const warned = [];
  for (let i = 0; i < uses; i++) {
    const r = await evalG(() => { const SV = gdjs.Survive; const g = SV.game; g.ui.toasts = [];
      SV.Run.useFlag('Axe'); return { msgs: g.ui.toasts.map((x) => x.msg), have: SV.Run.toolFor('Axe') }; });
    for (const m of r.msgs) if (!warned.includes(m)) warned.push(m);
    if (i === uses - 2) {
      await evalG(() => gdjs.Survive.game.openBag(0));
      await sleep(300);
      await shot('95_bag_worn');
      const left = await evalG((id) => gdjs.Survive.Run.wearLeft(id), axe);
      if (!(left > 0 && left < 0.1)) fail('wear left ' + left);
      await evalG(() => gdjs.Survive.game.closePanel());
    }
  }
  console.log('axe messages', JSON.stringify(warned));
  if (!warned.some((m) => m.includes('wearing out'))) fail('no wearing-out warning');
  if (!warned.some((m) => m.includes('broke!'))) fail('no "broke!"');
  if (await evalG(() => gdjs.Survive.Run.toolFor('Axe'))) fail('axe still in the bag');
  // Two knives: the sturdier is used first; when it breaks the other one is used.
  const k = await evalG(() => { const SV = gdjs.Survive; SV.Run.add('stone_knife', 1); SV.Run.add('hunting_knife', 1);
    const first = SV.Run.toolFor('Knife'); for (let i = 0; i < SV.item(first).Uses; i++) SV.Run.useFlag('Knife'); return { first, then: SV.Run.toolFor('Knife') }; });
  console.log('knives', JSON.stringify(k));
  if (k.first !== 'hunting_knife' || k.then !== 'stone_knife') fail('knife order ' + JSON.stringify(k));
  // A spear about to snap: thrown, it is not left on the ground.
  const sp = await evalG(async () => { const SV = gdjs.Survive; const g = SV.game; SV.Run.remove('spear', 99); SV.Run.add('spear', 1);
    SV.run.wear = SV.run.wear || {}; SV.run.wear.spear = SV.item('spear').Uses - 1; SV.run.weapon = 'spear';
    const p = SV.run.player; g.aim = { t: 2, angle: 0, w: 'spear' }; g.release && g.release();
    if (!g.shot) g.throwNow && g.throwNow();
    await new Promise((r) => setTimeout(r, 2500));
    return { have: SV.Run.count('spear'), onGround: g.area.objs.filter((o) => o.item === 'spear').length, shot: !!g.shot, toasts: g.ui.toasts.map((x) => x.msg) };
  });
  console.log('spear', JSON.stringify(sp));
  if (sp.have || sp.onGround || !sp.toasts.some((m) => m.includes('spear snapped'))) fail('spear did not snap');
};
