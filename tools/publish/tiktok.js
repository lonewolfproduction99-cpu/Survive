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
  // ---- set up a Cook's run on Pine Lake (not recorded)
  await R.skip(0.5);
  for (const t of ['new', 'difficulty:normal', 'map:pinelake', 'profession:cook', 'profession:go', 'extra:matches', 'extra:bottle_empty', 'start', 'search', 'headout']) await tapW(t);
  const dir = await G(() => { const o = gdjs.Survive.game.options || []; const i = o.findIndex((x) => !(gdjs.Survive.Travel.land(x.land) || {}).Barren); if (i < 0) o[0].land = 'forest'; return Math.max(0, i); });
  await tapW('dir:' + dir);
  await until(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.game.area, 30);
  await R.wait(1);
  await G(() => {
    const SV = gdjs.Survive; const run = SV.run;
    run.hour = 9; run.weather.kind = 'clear'; run.weather.until = 1e9;
    
    const ui = SV.game.ui; ui.toasts = []; ui.drawToasts();
  });
  await tapW('camp:forage');
  await R.wait(0.5);
  // ---- 1. walking and gathering
  // The roomiest direction from camp, for shots that walk.
  const lane = await G(() => {
    const a = gdjs.Survive.game.area; const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const room = (d) => (d[0] > 0 ? a.size - a.cx : d[0] < 0 ? a.cx : d[1] > 0 ? a.size - a.cy : a.cy);
    return dirs.sort((p, q) => room(q) - room(p))[0];
  });
  // Clear a corridor and put things on it: [type, distance from the start].
  const stage = (spec) => G(([lane, spec]) => {
    const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
    const [dx, dy] = lane;
    p.x = a.cx + dx * 260; p.y = a.cy + dy * 260; p.facing = Math.atan2(dy, dx);
    for (const o of a.objs.slice()) {
      if (o.t === 'camp') continue;
      const along = (o.x - p.x) * dx + (o.y - p.y) * dy; const side = Math.abs((o.x - p.x) * dy - (o.y - p.y) * dx);
      if (along > -120 && along < 900 && side < 150) g.removeObj(o);
    }
    const used = [];
    for (const [t, dist, extra] of spec) {
      const o = a.objs.find((q) => q.t === t && !used.includes(q) && !q.got) || a.objs.find((q) => q.t === t && !used.includes(q));
      if (!o) continue;
      used.push(o); Object.assign(o, extra || {}); o.got = false;
      o.x = p.x + dx * dist + dy * 10; o.y = p.y + dy * dist + dx * 10;
      g.view.addObj(o);
    }
    return used.length;
  }, [lane, spec]);
  const target = () => G(() => gdjs.Survive.game.debugState().target);
  const act = async () => { const t = await target(); await R.tap('action'); await R.wait(0.25); return t; };
  // ---- 1. walking and gathering
  if (want('gather')) {
    console.log('placed', await stage([['stick', 130], ['stick', 260], ['bush', 430, { bk: 'red', berries: 6, max: 6 }]]));
    await G(() => { gdjs.Survive.run.weapon = null; });
    await R.wait(0.3);
    R.recording = true;
    R.mark('Your plane went down.|Help is days away.');
    const to = (re) => () => target().then((t) => re.test(t || ''));
    await R.hold(lane[0], lane[1], 2, 2, to(/stick/)); console.log('1', await act());
    await R.hold(lane[0], lane[1], 2, 2, to(/stick/)); console.log('2', await act());
    await R.hold(lane[0], lane[1], 2, 2, to(/berr/i)); console.log('3', await act()); console.log('4', await act());
    await R.wait(0.5);
    R.recording = false;
  }

  const toCamp = async () => {
    await G(() => { const SV = gdjs.Survive; const g = SV.game; const p = SV.run.player; p.x = g.area.cx; p.y = g.area.cy + 40; SV.run.weather.kind = 'clear'; const ui = g.ui; ui.toasts = []; ui.drawToasts(); });
    await R.wait(0.2);
    if (/camp/i.test((await target()) || '')) await R.tap('action');
    if ((await G(() => gdjs.Survive.game.debugState().panel)) !== 'camp') await G(() => gdjs.Survive.game.openCamp());
    await R.wait(0.3);
  };
  // ---- 2. a fire: build the pit, choose how to light it
  if (want('fire')) {
    await G(() => { const SV = gdjs.Survive; const a = SV.game.area; a.fire.built = false; a.fire.lit = false; SV.Run.add('dry_grass', 2); SV.Run.add('stick', 4); SV.Run.add('bow_drill', 1); SV.run.hour = 17.6; });
    await toCamp();
    R.recording = true;
    R.mark('Light a fire|before dark');
    await R.wait(0.5);
    await R.tap('camp:buildfire'); await R.wait(0.7);
    await R.tap('camp:light'); await R.wait(0.9);
    await R.tap('light:match'); await R.wait(1.0);
    await R.tap('camp:forage'); await R.wait(1.2);
    R.recording = false;
    console.log('fire', await G(() => JSON.stringify(gdjs.Survive.game.area.fire)));
  }
  // ---- 3. cooking: the marker into the yellow spot, take it off
  if (want('cook')) {
    await G(() => { const SV = gdjs.Survive; const a = SV.game.area; a.fire.built = true; a.fire.lit = true; a.fire.fuel = 8; a.fire.cook = []; SV.Run.add('raw_rabbit', 1); SV.Run.add('raw_fish', 1); SV.game.view.drawCamp(); SV.game.openCamp(); });
    await R.wait(0.2);
    await R.tap('camp:cook'); await R.wait(0.3);
    R.recording = true;
    R.mark('Cook it|just right');
    await R.wait(0.3);
    await R.tap('cook:put:raw_rabbit'); await R.wait(0.4);
    await G(() => { const g = gdjs.Survive.game; const s = g.area.fire.cook[0]; const r = g.perfectSpot(g.cookInfo(s)); s.t = r[0] - 0.17; g.openCook(); });
    await R.wait(0.5);
    await R.tap('cook:wait'); await R.wait(0.5);
    console.log('cook', await G(() => { const g = gdjs.Survive.game; const s = g.area.fire.cook[0]; return [s.t, g.perfectSpot(g.cookInfo(s))]; }));
    await R.tap('cook:take:0'); await R.wait(1.6);
    R.recording = false;
    await G(() => gdjs.Survive.game.openCamp());
  }
  // ---- 4. the hunt: draw the bow on a grazing deer
  if (want('hunt')) {
    await G(() => { const SV = gdjs.Survive; SV.Run.add('bow', 1); SV.Run.add('arrow', 6); SV.run.weapon = 'bow'; SV.run.hour = 10; SV.game.area.fire.cook = []; });
    if (await G(() => !!gdjs.Survive.game.ui.findHit('camp:forage'))) { await R.tap('camp:forage'); await R.wait(0.3); }
    await G(() => {
      const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
      p.x = a.cx + 40; p.y = Math.min(a.size - 260, a.cy + 520);
      const d = a.deer[0];
      a.deer.slice(1).forEach((o) => { o.x = 80; o.y = 80; });
      d.x = p.x + 70; d.y = p.y - 250; d.state = 'graze'; d.wait = 60; d.tx = d.x; d.ty = d.y;
      p.facing = Math.atan2(d.y - p.y, d.x - p.x);
      for (const o of a.objs.slice()) if (o.t !== 'camp' && o.solid && Math.abs(o.x - p.x) < 110 && o.y < p.y && o.y > d.y - 60) g.removeObj(o);
      a.beasts = [];
      const ui = g.ui; ui.toasts = []; ui.drawToasts();
    });
    await R.wait(0.3);
    R.recording = true;
    R.mark('Hunt|to eat');
    await R.wait(0.4);
    // Hold to draw (a steady aim: the arrow flies straight down the middle of the cone).
    const [hx, hy] = await G(() => { const h = gdjs.Survive.game.ui.findHit('action'); return [h.x + h.w / 2, h.y + h.h / 2]; });
    const [x, y] = await R.toPage(hx, hy);
    await R.touch('touchStart', [{ x, y, id: 1 }]);
    await R.wait(1.5);
    await G(() => { window.__mr = Math.random; Math.random = () => 0.5; });
    await R.touch('touchEnd', []);
    await R.frame();
    await G(() => { Math.random = window.__mr; });
    await R.wait(2.2);
    R.recording = false;
    console.log('deer', await G(() => JSON.stringify(gdjs.Survive.game.area.deer.slice(0, 1).map((d) => [d.state, d.hp, d.dead]))));
  }
  // ---- 5. the lookout
  if (want('lookout')) {
    await G(() => { const SV = gdjs.Survive; const g = SV.game; const ui = g.ui; ui.toasts = []; ui.drawToasts(); let h = g.area.objs.find((o) => o.t === 'hill'); const p = SV.run.player; const a = g.area; if (!h) { h = { id: a.nextId++, t: 'hill', x: Math.round(a.cx - 220), y: Math.round(Math.max(200, a.cy - 420)), r: 105, solid: true, size: 1 }; for (const o of a.objs.slice()) if (o.t !== 'camp' && Math.hypot(o.x - h.x, o.y - h.y) < 230) g.removeObj(o); a.objs.push(h); g.view.addObj(h); } if (h) { p.x = h.x; p.y = h.y + (h.r || 60) + 30; for (const o of g.area.objs.slice()) if (o !== h && o.t !== 'camp' && o.t !== 'hill' && Math.hypot(o.x - p.x, o.y - p.y) < 230) g.removeObj(o); } p.energy = 90; g.aim = null; });
    await R.wait(0.2);
    // Step closer until the button offers the climb (how close depends on the rock's size).
    for (let k = 0; k < 12 && !/Climb/.test((await target()) || ''); k++) { await G(() => { gdjs.Survive.run.player.y -= 15; }); await R.wait(0.1); }
    R.recording = true;
    R.mark('Climb up|to find the way home');
    await R.wait(0.3);
    console.log('hill target', await target(), await G(() => { const h = gdjs.Survive.game.area.objs.find((o) => o.t === 'hill'); const p = gdjs.Survive.run.player; return h ? [h.x, h.y, h.r, Math.round(p.x), Math.round(p.y)] : 'no hill'; }));
    await R.tap('action'); await R.wait(2.2);
    R.recording = false;
    try { await R.tap('lookout:down'); } catch (e) { console.log('no lookout:down'); }
    await R.wait(0.3);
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
    await R.wait(3.2);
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
