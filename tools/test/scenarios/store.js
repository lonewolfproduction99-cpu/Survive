// Store screenshots (not a test): run with DSF=2.6667 so 405x720 becomes 1080x1920, then copy the pictures:
//   DSF=2.6667 node tools/test/play.js docs <out> store && cp <out>/[01]*.png art/store/screenshots/
// Everything on screen is the game itself (pack art, see CREDITS.md); the script only sets up scenes.
const start = require('./_start');
module.exports = async (t) => {
  const { shot, sleep, tapLabel, evalG, waitFor } = t;
  const clean = () => evalG(() => { const ui = gdjs.Survive.game.ui; ui.toasts = []; ui.drawToasts(); });
  // The same view without the HUD or buttons, for the covers (clean_*.png).
  const bare = async (name) => {
    await evalG(() => gdjs.Survive.game.scene.getLayer('UI').show(false));
    await sleep(150);
    await shot('clean_' + name);
    await evalG(() => gdjs.Survive.game.scene.getLayer('UI').show(true));
  };
  await sleep(1500);
  await shot('01_title');
  await start(t, 'hunter');
  // A lived-in camp: lean-to, fire, smoking rack, snares; rabbits and a deer close by.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const run = SV.run;
    run.hour = 9.5; run.day = 4; run.weather.kind = 'clear'; run.weather.until = 1e9;
    a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8;
    a.fire.cook = [{ id: 'raw_rabbit', t: 0.5 }, { id: 'raw_fish', t: 0.2 }];
    a.rack = { items: [{ id: 'raw_venison', t: 2 }, { id: 'raw_rabbit', t: 5 }] };
    a.shelter = true;
    a.traps.push({ x: a.cx + 170, y: a.cy + 190, state: 'caught', t: SV.now() });
    g.view.drawTraps(); g.view.drawCamp();
    SV.Run.add('bow', 1); SV.Run.add('arrow', 6); SV.Run.add('spear', 1); SV.Run.add('hunting_knife', 1);
    run.weapon = 'bow';
  });
  await tapLabel('camp:forage');
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    p.x = a.cx + 60; p.y = a.cy + 260; p.facing = -Math.PI / 2;
    a.rabbits.slice(0, 2).forEach((r, i) => { r.x = p.x - 170 + i * 330; r.y = p.y + 90; r.state = 'graze'; g.view.showRabbit(r, true); });
  });
  await sleep(1500);
  await clean();
  await sleep(300);
  await shot('02_camp');
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    p.x = a.cx + 30; p.y = a.cy + 110; p.facing = Math.PI / 2;
    const d = (a.deer || [])[0]; if (d) { d.x = p.x - 230; d.y = p.y + 330; d.state = 'graze'; d.wait = 60; d.tx = d.x; d.ty = d.y; }
  });
  await sleep(900);
  await bare('camp');
  // The hunt: a full draw on a grazing deer.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const p = SV.run.player; const d = g.area.deer[0];
    d.state = 'graze'; d.wait = 60; d.tx = d.x; d.ty = d.y;
    p.x = d.x - 30; p.y = d.y + 240; if (p.y > g.area.size - 60) p.y = d.y - 240;
    p.facing = Math.atan2(d.y - p.y, d.x - p.x);
    for (const o of g.area.objs.slice()) {
      if (!o.solid) continue;
      const k = Math.max(0, Math.min(1, ((o.x - p.x) * (d.x - p.x) + (o.y - p.y) * (d.y - p.y)) / ((d.x - p.x) ** 2 + (d.y - p.y) ** 2)));
      if (Math.hypot(o.x - (p.x + (d.x - p.x) * k), o.y - (p.y + (d.y - p.y) * k)) < 60) g.removeObj(o);
    }
  });
  await sleep(800);
  await evalG(() => gdjs.Survive.game.startAim());
  await sleep(1300);
  await clean();
  await shot('03_hunt');
  await evalG(() => { gdjs.Survive.game.aim = null; });
  // The care package coming down by camp.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    p.x = a.cx; p.y = a.cy + 120;
  });
  await sleep(600);
  await evalG(() => { gdjs.Survive.game.area.fire.cook = []; });
  await clean();
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    g.careSpot = () => [p.x + 150, p.y + 160];
    g.dropCare();
    const o = a.objs.find((x) => x.t === 'crate'); o.fall = 1.3;
  });
  await sleep(300);
  await shot('04_care_package');
  await bare('care');
  await waitFor(() => !gdjs.Survive.game.area.objs.some((o) => o.t === 'crate' && o.fall > 0), 10000);
  // The lookout rock.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const h = g.area.objs.find((o) => o.t === 'hill');
    const p = SV.run.player;
    if (h) { p.x = h.x; p.y = h.y + 40; }
    p.energy = 90;
    g.climb(h || { x: p.x, y: p.y });
  });
  await sleep(800);
  await clean();
  await shot('05_lookout');
  await tapLabel('lookout:down');
  // Night: wolves circle outside the firelight.
  await evalG(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    p.x = a.cx + 30; p.y = a.cy + 70; p.health = 100;
    SV.run.hour = 22.5; a.wolfNight = null;
    SV.data.maps.find((m) => m.Id === SV.run.map).Wolves = 5;
  });
  await sleep(500);
  await evalG(() => {
    const SV = gdjs.Survive; const a = SV.game.area; const p = SV.run.player;
    a.beasts.filter((b) => b.type === 'wolf').forEach((w, i) => { const ang = -2.3 + i * 0.75; w.x = p.x + Math.cos(ang) * 300; w.y = p.y + Math.sin(ang) * 300; });
  });
  await sleep(900);
  await clean();
  await shot('06_wolves_night');
  await bare('night');
  // A snowy mountain run, in the snow.
  await evalG(() => { const g = gdjs.Survive.game; gdjs.Survive.run.hour = 12; g.area.beasts = []; g.openCamp(); });
  await sleep(300);
  await tapLabel('camp:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 20000);
  await sleep(1500);
  await start(t, 'lumberjack', 'normal', 'mountain');
  await evalG(() => {
    const SV = gdjs.Survive; const run = SV.run; const a = SV.game.area;
    run.hour = 14; run.weather.kind = 'rain'; run.weather.until = 1e9;
    a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8; SV.game.view.drawCamp();
  });
  await tapLabel('camp:forage');
  await evalG(() => { const SV = gdjs.Survive; const a = SV.game.area; const p = SV.run.player; p.x = a.cx - 160; p.y = a.cy + 230; });
  await sleep(1800);
  await clean();
  await shot('07_snow');
  await bare('snow');
  // A Cook's run on Pine Lake for the newer features.
  await evalG(() => { gdjs.Survive.game.openCamp(); });
  await sleep(300);
  await tapLabel('camp:menu');
  await waitFor(() => gdjs.Survive.game.debugState().scene === 'Menu', 20000);
  await sleep(1500);
  await start(t, 'cook');
  const camp = (fn) => evalG(fn);
  // Perfect cooking: the yellow spot inside the green, a rabbit right in it.
  await camp(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const run = SV.run; const p = run.player;
    run.hour = 11; run.day = 3; run.weather.kind = 'clear'; run.weather.until = 1e9;
    p.x = a.cx; p.y = a.cy; a.shelter = true;
    a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8;
    SV.Run.add('raw_fish', 2); SV.Run.add('raw_rabbit', 1); SV.Run.add('mushroom', 3);
    const sp = (id, k) => { const s = { id, t: 0 }; const i = g.cookInfo(s); const r = g.perfectSpot(i); s.t = r ? r[0] + (r[1] - r[0]) * k : i.need; return s; };
    a.fire.cook = [sp('raw_rabbit', 0.5), { id: 'raw_fish', t: 0.25 }, sp('mushroom', 0.1)];
    g.view.drawCamp();
    g.openCook();
  });
  await sleep(700);
  await clean();
  await shot('08_perfect_cooking');
  // Three kinds of berry bush, the action button naming the berry.
  await camp(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    a.fire.cook = []; g.closePanel();
    // A clear spot near camp, well away from the creek (no water buttons in the shot).
    let best = null;
    for (const [dx, dy] of [[40, 420], [-300, 380], [320, 380], [40, -420], [-380, 0], [380, 0], [-300, -380], [320, -380]]) {
      const x = a.cx + dx; const y = a.cy + dy;
      const c = SV.World.creekDist(a, x, y);
      if (x > 150 && y > 250 && x < a.size - 150 && y < a.size - 250 && (!best || c > best.c)) best = { x, y, c };
    }
    p.x = best.x; p.y = best.y; p.facing = -Math.PI / 2;
    const spots = { orange: [0, -62], red: [-130, -48], white: [130, -48] };
    const used = [];
    for (const [k, [dx, dy]] of Object.entries(spots)) {
      const b = a.objs.find((o) => o.t === 'bush' && o.bk === k && !used.includes(o)) || a.objs.find((o) => o.t === 'bush' && !used.includes(o));
      used.push(b);
      b.bk = k; b.berries = b.max = 6; b.x = p.x + dx; b.y = p.y + dy;
    }
    // Clear what stands around them (trees, rocks, sticks), then draw the bushes where they are now.
    for (const o of a.objs.slice()) if (!used.includes(o) && o.t !== 'camp' && used.concat([{ x: p.x, y: p.y }]).some((b) => Math.hypot(o.x - b.x, o.y - b.y) < 95)) g.removeObj(o);
    for (const b of used) g.view.addObj(b);
  });
  await sleep(900);
  await clean();
  await shot('09_berries');
  // The bow drill: sawing, the ember nearly there.
  await camp(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    p.x = a.cx; p.y = a.cy; a.fire.lit = false; a.fire.fuel = 0; g.view.drawCamp();
    SV.Run.add('bow_drill', 1); SV.run.wear = SV.run.wear || {}; SV.run.wear.bow_drill = 2;
    g.openFirePlow(); g.plow.heat = 97; g.plow.time = 7.4;
  });
  await sleep(120);
  await clean();
  await shot('10_bow_drill');
  // The camp bag: Craft and Bag tabs, food, berry bars and a perfect rabbit, tool wear.
  await camp(() => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area;
    a.fire.lit = true; a.fire.fuel = 6; g.view.drawCamp();
    SV.run.inv = {}; const R = SV.Run;
    R.add('berry_bar', 3); R.add('cooked_rabbit+', 1); R.add('cloudberries', 4); R.add('berries', 6); R.add('stone_knife', 1); R.add('bow_drill', 1);
    SV.run.wear = { stone_knife: 11, bow_drill: 2 };
    g.openCamp(); g.openBag(0);
  });
  await sleep(500);
  await clean();
  await shot('11_camp_bag');
};
