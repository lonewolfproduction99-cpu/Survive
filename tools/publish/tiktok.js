// The TikTok trailer's shots (not a test): node tools/publish/tiktok.js <buildDir> <outDir> [shots...]
// Records frames + timeline.json with rec_lib.js; tools/publish/make_video.py turns them into the mp4.
// Everything on screen is the game itself; the script only stages scenes (moves the player, sets the hour).
const L = require('./rec_lib.js');
const [buildDir, outDir, ...only] = process.argv.slice(2);
const want = (s) => !only.length || only.includes(s);
(async () => {
  const R = await L.open({ buildDir, outDir });
  const { G } = R;
  const until = async (fn, sec = 20) => { for (let i = 0; i < sec * 30; i++) { if (await G(fn)) return true; await R.frame(); } throw new Error('timeout ' + fn); };
  const tapW = async (tag) => { await until((t) => !!gdjs.Survive.game.ui.findHit(t), 10).catch(() => {}); await R.tap(tag); await R.wait(0.35); };
  const target = () => G(() => gdjs.Survive.game.debugState().target);
  const act = async () => { const t = await target(); await R.tap('action'); await R.wait(0.25); return t; };
  const to = (re) => () => target().then((t) => re.test(t || ''));
  const clearToasts = () => G(() => { const ui = gdjs.Survive.game.ui; ui.toasts = []; ui.drawToasts(); });
  // ---- 1. the menus at normal speed: a new run, a Hunter on Pine Lake, the crash
  await R.skip(1.0);
  R.recording = true;
  R.mark('Survive the wild|Find your way home');
  await R.wait(1.2);
  // Tap a menu button; a button that isn't there is skipped (and logged), not waited for on camera.
  const pick = async (tag, after) => {
    for (let k = 0; k < 4 && !(await G((t) => !!gdjs.Survive.game.ui.findHit(t), tag)); k++) await R.frame();
    if (!(await G((t) => !!gdjs.Survive.game.ui.findHit(t), tag))) { console.log('skip', tag, 'on', await G(() => gdjs.Survive.game.debugState().screen), await G(() => gdjs.Survive.game.ui.hits.filter((h) => !h.hidden).map((h) => h.tag).join(','))); return; }
    await R.tap(tag); await R.wait(after);
  };
  await pick('new', 0.7);
  await pick('difficulty:normal', 0.6);
  await pick('map:pinelake', 0.6);
  R.mark('Pick a survivor|and what to carry');
  await R.wait(0.4);
  await pick('profession:hunter', 0.8);
  await pick('profession:go', 0.6);
  await pick('extra:matches', 0.35);
  await pick('extra:bottle_empty', 0.6);
  await pick('start', 0.2);
  R.mark('Your plane went down.|Help is days away.');
  await R.wait(2.0);
  await pick('search', 1.4);
  await pick('headout', 1.0);
  const dir = await G(() => { const o = gdjs.Survive.game.options || []; const i = o.findIndex((x) => !(gdjs.Survive.Travel.land(x.land) || {}).Barren); if (i < 0) o[0].land = 'forest'; return Math.max(0, i); });
  await pick('dir:' + dir, 0);
  R.recording = false;
  await until(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.game.area, 30);
  await R.wait(0.5);
  // Staging: a clear morning; a little extra in the bag so the fire pit can be built.
  await G(() => { const SV = gdjs.Survive; const run = SV.run; run.hour = 9; run.weather.kind = 'clear'; run.weather.until = 1e9; SV.Run.add('dry_grass', 1); SV.Run.add('stick', 3); });
  await clearToasts();
  await R.wait(0.3);
  // The roomiest direction from camp, for shots that walk.
  const lane = await G(() => {
    const a = gdjs.Survive.game.area; const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const room = (d) => (d[0] > 0 ? a.size - a.cx : d[0] < 0 ? a.cx : d[1] > 0 ? a.size - a.cy : a.cy);
    return dirs.sort((p, q) => room(q) - room(p))[0];
  });
  // Clear a corridor from the player's spot and put things on it: [type, distance from the start, fields].
  const stage = (spec, from) => G(([lane, spec, from]) => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    const [dx, dy] = lane;
    p.x = a.cx + dx * from; p.y = a.cy + dy * from; p.facing = Math.atan2(dy, dx);
    for (const o of a.objs.slice()) {
      if (o.t === 'camp') continue;
      const along = (o.x - p.x) * dx + (o.y - p.y) * dy; const side = Math.abs((o.x - p.x) * dy - (o.y - p.y) * dx);
      if (along > -60 && along < 700 && side < 150) g.removeObj(o);
    }
    const used = [];
    for (const [t, dist, extra] of spec) {
      const o = a.objs.find((q) => q.t === t && !used.includes(q) && !q.got) || a.objs.find((q) => q.t === t && !used.includes(q));
      if (!o) continue;
      used.push(o); Object.assign(o, extra || {}); o.got = false;
      o.x = p.x + dx * dist + dy * 10; o.y = p.y + dy * dist + dx * 10;
      g.view.addObj(o);
    }
    return used.map((o) => o.t).join(',');
  }, [lane, spec, from]);
  // ---- 2. sped up: gather, walk back, craft a spear, build and light the fire
  if (want('gather')) {
    R.setSpeed(2);
    R.recording = true;
    R.mark('Gather|everything you can');
    await R.tap('camp:forage'); await R.wait(0.3);
    console.log('placed', await stage([['stick', 110], ['stone', 210], ['stick', 300], ['bush', 420, { bk: 'red', berries: 6, max: 6 }]], 70));
    const out = [lane[0], lane[1]];
    await R.hold(out[0], out[1], 2, 3, to(/stick/)); console.log('1', await act());
    await R.hold(out[0], out[1], 2, 3, to(/stone/)); console.log('2', await act());
    await R.hold(out[0], out[1], 2, 3, to(/stick/)); console.log('3', await act());
    await R.hold(out[0], out[1], 2, 3, to(/berr/i)); console.log('4', await act()); console.log('5', await act());
    // and back to camp
    await R.hold(-out[0], -out[1], 3, 6, to(/[Cc]amp/)); console.log('6', await target());
    await R.tap('action'); await R.wait(0.4);
    R.mark('Craft tools|and light a fire');
    await R.tap('camp:craft'); await R.wait(0.6);
    await R.tap('craft:spear'); await R.wait(0.8);
    await R.tap('craft:back'); await R.wait(0.4);
    await R.tap('camp:buildfire'); await R.wait(0.6);
    await R.tap('camp:light'); await R.wait(0.6);
    if (await G(() => !!gdjs.Survive.game.ui.findHit('light:match'))) { await R.tap('light:match'); await R.wait(0.6); }
    await R.tap('camp:forage'); await R.wait(0.8);
    R.recording = false;
    R.setSpeed(1);
    console.log('fire', await G(() => JSON.stringify(gdjs.Survive.game.area.fire)), 'spear', await G(() => gdjs.Survive.Run.count('spear')));
  }
  // ---- 3. normal speed: spear a rabbit, then pick it up
  if (want('hunt')) {
    if (await G(() => !!gdjs.Survive.game.ui.findHit('camp:forage'))) { await R.tap('camp:forage'); await R.wait(0.3); }
    await G(() => {
      const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
      if (!SV.Run.count('spear')) SV.Run.add('spear', 1);
      SV.run.weapon = 'spear'; SV.run.hour = 10;
      p.x = a.cx + 40; p.y = Math.min(a.size - 260, a.cy + 480);
      const r = a.rabbits[0];
      a.rabbits.slice(1).forEach((o) => { o.x = 80; o.y = 80; });
      r.x = p.x + 30; r.y = p.y - 170; r.state = 'graze'; r.wait = 60; r.tx = r.x; r.ty = r.y; r.dead = false;
      p.facing = Math.atan2(r.y - p.y, r.x - p.x);
      for (const o of a.objs.slice()) if (o.t !== 'camp' && Math.abs(o.x - p.x) < 110 && o.y < p.y + 40 && o.y > r.y - 80) g.removeObj(o);
      a.beasts = []; a.deer.forEach((d) => { d.x = 80; d.y = a.size - 80; });
    });
    await clearToasts();
    await R.wait(0.3);
    R.recording = true;
    R.mark('Hunt|to eat');
    await R.wait(0.5);
    // Hold to aim, then let go (a steady hand: the throw goes down the middle of the aim).
    const [hx, hy] = await G(() => { const h = gdjs.Survive.game.ui.findHit('action'); return [h.x + h.w / 2, h.y + h.h / 2]; });
    const [x, y] = await R.toPage(hx, hy);
    await R.touch('touchStart', [{ x, y, id: 1 }]);
    await R.wait(1.0);
    // Point the throw at the rabbit (the aim follows the facing, which drifts) and steady the hand.
    console.log('aim', await G(() => { const g = gdjs.Survive.game; const p = gdjs.Survive.run.player; const r = g.area.rabbits[0]; if (g.aim) g.aim.angle = Math.atan2(r.y - p.y, r.x - p.x); window.__mr = Math.random; Math.random = () => 0.5; return [!!g.aim, Math.round(r.x - p.x), Math.round(r.y - p.y), r.state]; }));
    await R.touch('touchEnd', []);
    await R.frame();
    await G(() => { Math.random = window.__mr; });
    await R.wait(0.4);
    await R.wait(1.0);
    console.log('caught', await G(() => gdjs.Survive.run.stats.caught), await target());
    // walk up and take it
    for (let k = 0; k < 3; k++) {
      if (!/rabbit|spear/i.test((await target()) || '')) await R.hold(0, -1, 2, 2, to(/rabbit|spear/i));
      if (!/rabbit|spear/i.test((await target()) || '')) break;
      console.log('take', await act());
    }
    await R.wait(0.8);
    R.recording = false;
    console.log('inv', await G(() => JSON.stringify(gdjs.Survive.run.inv)));
  }
  // ---- 6. night: wolves circle outside the firelight (this night's roll is forced: the pack comes)
  if (want('night')) {
    await G(() => {
      const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
      p.x = a.cx + 30; p.y = a.cy + 70; p.health = 100; a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8; g.view.drawCamp();
      SV.run.hour = 22.5; a.wolfNight = null;
      SV.data.maps.find((m) => m.Id === SV.run.map).Wolves = 5;
      window.__mr = Math.random; Math.random = () => 0.01;
    });
    R.recording = true;
    R.mark('Keep the fire|burning');
    await R.frame(); // the pack arrives (and howls)
    await G(() => {
      const SV = gdjs.Survive; Math.random = window.__mr;
      const ui = SV.game.ui; ui.toasts = []; ui.drawToasts();
      const a = SV.game.area; const p = SV.run.player;
      a.beasts.filter((b) => b.type === 'wolf').forEach((w, i) => { const ang = -2.3 + i * 0.75; w.x = p.x + Math.cos(ang) * 340; w.y = p.y + Math.sin(ang) * 340; });
    });
    await R.wait(5.0);
    R.recording = false;
    console.log('wolves', await G(() => gdjs.Survive.game.area.beasts.filter((b) => b.type === 'wolf').length));
  }
  // ---- 7. the title, for the end card
  if (want('title')) {
    await G(() => { const g = gdjs.Survive.game; gdjs.Survive.run.hour = 12; g.area.beasts = []; g.openCamp(); });
    await R.wait(0.3);
    await R.tap('camp:menu');
    await until(() => gdjs.Survive.game.debugState().scene === 'Menu', 30);
    // The title as a new player sees it (no Continue from this recording's save).
    await G(() => { gdjs.Survive.Run.clear(); gdjs.Survive.game.go('title'); });
    await R.wait(1.5);
    R.recording = true;
    R.mark('END');
    await R.wait(3.5);
    R.recording = false;
  }
  await R.close();
  console.log('frames', R.n);
})().catch((e) => { console.error(e); process.exit(1); });
