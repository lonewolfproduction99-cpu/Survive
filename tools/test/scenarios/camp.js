// The camp's newer parts: with matches and a bow drill the game asks how to light the fire (and lights it
// the way picked); Rest lets you pick 0.5-4 h with - and +; Craft / Bag has tabs to switch between making
// things and the bag (eat a berry bar from the Bag tab: +energy); three kinds of berry bush; the Cook knows
// berry bars from the start and sees a yellow "perfect" spot on the cooking bar: food taken off there is the
// perfect version, worth more.
const start = require('./_start');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, state, shot } = t;
  const fail = (m) => { throw new Error(m); };
  await start(t, 'cook');
  const camp = async () => { await evalG(() => { const g = gdjs.Survive.game; const a = g.area; gdjs.Survive.run.player.x = a.cx; gdjs.Survive.run.player.y = a.cy; g.openCamp(); }); await sleep(300); };
  // Fire: matches and a bow drill -> choose.
  await evalG(() => { const R = gdjs.Survive.Run; R.add('bow_drill', 1); R.add('stick', 6); R.add('dry_grass', 2); gdjs.Survive.run.weather.kind = 'clear'; gdjs.Survive.run.hour = 11; });
  await camp();
  if ((await state()).fire.built === false) await tapLabel('camp:buildfire');
  await tapLabel('camp:light');
  if ((await state()).panel !== 'light') fail('no choice of how to light it');
  const ways = await evalG(() => gdjs.Survive.game.ui.hits.filter((h) => h.tag.startsWith('light:')).map((h) => h.tag));
  console.log('ways', JSON.stringify(ways));
  if (!ways.includes('light:match') || !ways.includes('light:drill')) fail('ways ' + ways);
  await shot('70_light_choice');
  const m0 = (await state()).inv.matches;
  await tapLabel('light:match');
  let s = await state();
  if (!s.fire.lit || s.inv.matches !== m0 - 1) fail('the match did not light it');
  // Rest: - and +.
  await camp();
  await tapLabel('camp:rest');
  if ((await state()).panel !== 'rest') fail('no rest panel');
  await tapLabel('rest:plus');
  await tapLabel('rest:plus');
  const h = await evalG(() => gdjs.Survive.game.restHours);
  await shot('71_rest');
  if (h !== 2) fail('rest hours ' + h);
  await tapLabel('rest:minus');
  await evalG(() => { gdjs.Survive.run.player.energy = 40; gdjs.Survive.game.openRest(); });
  const t0 = await evalG(() => gdjs.Survive.run.hour);
  await tapLabel('rest:go');
  const t1 = await evalG(() => gdjs.Survive.run.hour);
  console.log('rested', t0, '->', t1);
  if (Math.abs(t1 - t0 - 1.5) > 0.05) fail('rested ' + (t1 - t0) + ' h, not 1.5');
  // Craft / Bag tabs; the Cook can make a berry bar; eat it from the Bag tab.
  await evalG(() => { const R = gdjs.Survive.Run; R.add('berries', 2); R.add('cloudberries', 2); R.add('mushroom', 1); });
  await camp();
  await tapLabel('camp:craft');
  let n = 0;
  while (!(await evalG(() => gdjs.Survive.game.ui.findHit('craft:berry_bar'))) && n++ < 8) await tapLabel('craft:next');
  const bar = await evalG(() => gdjs.Survive.game.ui.findHit('craft:berry_bar'));
  if (!bar || bar.disabled) fail('the cook cannot make a berry bar: ' + JSON.stringify(bar));
  await shot('72_craft_tabs');
  const bars0 = (await state()).inv.berry_bar || 0;
  await tapLabel('craft:berry_bar');
  if (((await state()).inv.berry_bar || 0) !== bars0 + 1) fail('no berry bar made');
  await tapLabel('tab:bag');
  if ((await state()).panel !== 'bag') fail('Bag tab did not open the bag');
  await evalG(() => { gdjs.Survive.run.player.energy = 30; });
  let pg = 0;
  while (!(await evalG(() => gdjs.Survive.game.ui.findHit('bag:eat:berry_bar'))) && pg++ < 8) await tapLabel('bag:next');
  await shot('73_bag_tab');
  await tapLabel('bag:eat:berry_bar');
  const en = await evalG(() => gdjs.Survive.run.player.energy);
  console.log('energy after the bar', en);
  if (en < 50) fail('the berry bar gave no energy');
  await tapLabel('tab:craft');
  if ((await state()).panel !== 'craft') fail('Craft tab');
  await tapLabel('craft:back');
  // Three kinds of bush on Pine Lake.
  const kinds = await evalG(() => { const k = {}; for (const o of gdjs.Survive.game.area.objs) if (o.t === 'bush') k[o.bk] = (k[o.bk] || 0) + 1; return k; });
  console.log('bush kinds', JSON.stringify(kinds));
  if (!kinds.red || !kinds.orange || !kinds.white) fail('bush kinds ' + JSON.stringify(kinds));
  const pick = await evalG(() => { const SV = gdjs.Survive; const g = SV.game; const o = g.area.objs.find((x) => x.t === 'bush' && x.bk === 'orange' && x.berries > 0);
    SV.run.player.x = o.x; SV.run.player.y = o.y + 34; g.closePanel(); return o.id; });
  await sleep(400);
  const tg = (await state()).target;
  if (tg !== 'obj:Pick cloudberries') fail('target ' + tg);
  const cb0 = (await state()).inv.cloudberries || 0;
  await tapLabel('action');
  if (((await state()).inv.cloudberries || 0) <= cb0) fail('no cloudberries picked');
  // The perfect spot: a raw rabbit on the fire, taken off inside the yellow spot.
  await evalG(() => { const SV = gdjs.Survive; SV.Run.add('raw_rabbit', 2); });
  await camp();
  await tapLabel('camp:cook');
  await tapLabel('cook:put:raw_rabbit');
  const spot = await evalG(() => { const g = gdjs.Survive.game; const s = g.area.fire.cook[0]; const sp = g.perfectSpot(g.cookInfo(s)); s.t = (sp[0] + sp[1]) / 2; g.openCook(); return sp; });
  await sleep(500);
  await shot('74_perfect_spot');
  const status = await evalG(() => gdjs.Survive.game.cookRows[0].status.getText());
  if (!spot || status !== 'Perfect!') fail('no perfect spot: ' + JSON.stringify(spot) + ' ' + status);
  await tapLabel('cook:take:0');
  s = await state();
  const kc = await evalG(() => [gdjs.Survive.item('cooked_rabbit').Kcal, gdjs.Survive.item('cooked_rabbit+').Kcal, gdjs.Survive.item('cooked_rabbit+').Name]);
  console.log('perfect', JSON.stringify(s.inv['cooked_rabbit+']), JSON.stringify(kc));
  if (!s.inv['cooked_rabbit+'] || kc[1] <= kc[0]) fail('no perfect rabbit');
  // On every map, each berry a recipe needs grows there (Recipes[].MapNeeds swaps them where not).
  const missing = await evalG(() => {
    const SV = gdjs.Survive; const keep = SV.run.map; const out = [];
    const berryOf = {}; for (const [k, id] of Object.entries(SV.B().BerryKinds)) if (!k.startsWith('_')) berryOf[id] = k;
    for (const m of SV.data.maps) {
      SV.run.map = m.Id;
      const grows = m.BerryKinds || { red: 3, orange: 1, white: 1 };
      for (const r of SV.data.recipes) for (const id of Object.keys(SV.Run.needs(r))) if (berryOf[id] && !(grows[berryOf[id]] > 0)) out.push(m.Id + ':' + r.Id + ':' + id);
    }
    const isl = (SV.run.map = 'island', JSON.stringify(SV.Run.needs(SV.data.recipes.find((r) => r.Id === 'berry_bar'))));
    SV.run.map = keep;
    return { out, isl };
  });
  console.log('island berry bar', missing.isl, 'missing', JSON.stringify(missing.out));
  if (missing.out.length) fail('needs a berry the map does not grow: ' + missing.out);
  // A hunter (no perk, low Cooking) sees no spot.
  const hunter = await evalG(() => { const SV = gdjs.Survive; const keep = SV.run.profession; const sk = SV.run.skills.cooking;
    SV.run.profession = 'hunter'; SV.run.skills.cooking = 0; const g = SV.game; const r = g.perfectSpot(g.cookInfo({ id: 'raw_rabbit', t: 0 }));
    SV.run.skills.cooking = SV.Run.xpFor(45); const r2 = g.perfectSpot(g.cookInfo({ id: 'raw_rabbit', t: 0 }));
    SV.run.profession = keep; SV.run.skills.cooking = sk; return [r, !!r2]; });
  if (hunter[0] || !hunter[1]) fail('spot for others: ' + JSON.stringify(hunter));
};
