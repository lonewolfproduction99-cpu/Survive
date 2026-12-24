// Every profession's texts fit: the menu screens of a new run (profession picker with each one picked, extras,
// the crash, "Which way?"), then in the first area the HUD, the camp menu, every craft and bag page (with
// one of every item, so all names and the profession's own notes show), skills, travel before and after a
// look from the rock, the treetop view, cooking, the smoking rack, fishing, the fire plow and the end screen.
// Problems (see _textfit.js) are listed and fail the run. Run at the default size and at VW=340 VH=760.
const fit = require('./_textfit');
module.exports = async (t) => {
  const { sleep, evalG, tapLabel, waitFor, shot } = t;
  const all = [];
  const shotKinds = new Set();
  const check = async (where) => {
    await sleep(250);
    const b = await fit(evalG, where);
    const fresh = b.filter((m) => !all.includes(m));
    for (const m of fresh) all.push(m);
    // A picture of the first screen of each kind that has a problem.
    const kind = where.replace(/^[a-z]+ /, '');
    if (fresh.length && !shotKinds.has(kind)) {
      shotKinds.add(kind);
      await shot('bad_' + where.replace(/[^a-z0-9]+/gi, '_'));
    }
  };
  const profs = await evalG(() => gdjs.Survive.data.professions.filter((p) => p.Playable !== false).map((p) => p.Id));
  for (const prof of profs) {
    // The first tap after the title appears is sometimes lost on the big desktop canvas: tap until it opens.
    for (let i = 0; i < 4 && !(await evalG(() => gdjs.Survive.game.ui.findHit('difficulty:normal'))); i++) {
      await tapLabel('new');
      await sleep(400);
    }
    await tapLabel('difficulty:normal');
    await tapLabel('map:pinelake');
    await check('difficulty+map');
    for (const p of profs) {
      await tapLabel('profession:' + p);
      await check('picker ' + p);
    }
    await tapLabel('profession:' + prof);
    await tapLabel('profession:go');
    await check(prof + ' extras');
    await tapLabel('extra:matches');
    await tapLabel('extra:bottle_empty');
    await tapLabel('start');
    await check(prof + ' crash');
    await tapLabel('search');
    await check(prof + ' crash searched');
    await tapLabel('headout');
    await check(prof + ' which way');
    await tapLabel('dir:0');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Area', 20000);
    await sleep(1200);
    await evalG(() => { const SV = gdjs.Survive; SV.run.hour = 11; SV.run.weather.kind = 'clear'; SV.run.player.energy = 95; SV.game.ui.toasts = []; SV.game.ui.drawToasts(); });
    await check(prof + ' camp');
    const run = async (name, js) => {
      const err = await evalG((js) => { try { (new Function('SV', 'g', js))(gdjs.Survive, gdjs.Survive.game); return null; } catch (e) { return String(e); } }, js);
      if (err) all.push(prof + ' ' + name + ' · could not open: ' + err);
      await check(prof + ' ' + name);
    };
    // Craft pages as they are (the profession's levels decide what shows as known).
    const craftPages = await evalG(() => Math.ceil(gdjs.Survive.data.recipes.length / 6));
    for (let i = 0; i < craftPages; i++) await run('craft ' + (i + 1), 'g.openCraft(' + i + ')');
    await run('skills', 'g.openSkills()');
    await run('travel', 'g.openTravel()');
    await run('lookout rock', 'g.climb(null, false)');
    await run('travel scouted', 'g.openTravel()');
    await run('treetop', 'g.lookoutTree = true; g.openLookout()');
    // One of every item (some ×3), then every bag page.
    await evalG(() => { const SV = gdjs.Survive; Object.keys(SV.data.items).forEach((id, i) => { SV.run.inv[id] = i % 3 ? 1 : 3; }); });
    const bagPages = await evalG(() => Math.ceil(Object.keys(gdjs.Survive.run.inv).length / 6));
    for (let i = 0; i < bagPages; i++) {
      await run('bag ' + (i + 1), 'g.openBag(' + i + ')');
      if (prof === 'herbologist' && i === 7) await shot('92_bag8');
    }
    await run('camp full', 'g.area.fire.built = true; g.area.fire.lit = true; g.area.fire.fuel = 5; g.area.shelter = true; g.openCamp()');
    if (prof === 'herbologist') await shot('92_camp_full');
    await run('craft full', 'g.openCraft(0)');
    // The camp menu's other wordings: food on the fire, night with rain and no shelter, a crate waiting, a road
    // seen from an area back, a skipped save.
    await run('camp cooking', "g.area.fire.cook = [{ id: Object.keys(SV.run.inv).find((id) => SV.item(id).CookHours), t: 0 }]; g.openCamp()");
    await run('camp night rain', "g.area.fire.cook = []; g.area.shelter = false; SV.run.hour = 22; SV.run.weather.kind = 'rain'; SV.run.player.energy = 20; g.openCamp()");
    await run('camp crate', "SV.run.hour = 12; SV.run.weather.kind = 'clear'; g.area.objs.push({ t: 'crate', x: -9999, y: -9999, id: 'tfcrate' }); g.openCamp()");
    await run('camp road back', "g.area.objs = g.area.objs.filter((o) => o.id !== 'tfcrate'); SV.run.known.areaNo = SV.run.areaNo - 2; SV.run.player.heat = 10; g.openCamp()");
    await evalG(() => { gdjs.Survive.run.player.heat = 90; });
    await run('cook', 'g.openCook()');
    if (prof === 'herbologist') await shot('92_cook');
    await run('rack', "g.area.rack = { items: [] }; g.openRack()");
    await run('fish', 'g.openFish()');
    if (prof === 'herbologist') await shot('92_fish');
    await run('fire plow', 'g.openFirePlow()');
    await run('end', "g.openEnd('dead')");
    await check(prof + ' hud');
    // The top line at its longest: rain, the before-dark reminder.
    await run('hud long', "g.closePanel(); SV.run.weather.kind = 'rain'; SV.run.hour = 18.4; g.area.fire.lit = false; g.hud.update(true)");
    if (prof === 'scout') await shot('91_hud_long');
    if (prof === profs[0] || prof === 'scout') await shot('90_' + prof + '_bag');
    // Back to the menu through the camp menu.
    await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; SV.run.over = null; SV.run.player.x = a.cx; SV.run.player.y = a.cy; SV.game.openCamp(); });
    await sleep(300);
    await tapLabel('camp:menu');
    await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 10000);
    await sleep(800);
  }
  console.log('PROBLEMS ' + all.length);
  for (const m of all) console.log('  ' + m);
  if (all.length) throw new Error(all.length + ' text problems');
};
