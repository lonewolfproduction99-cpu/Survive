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
  await R.wait(0.4);
  await pick('profession:hunter', 0.8);
  await pick('profession:go', 0.6);
  await pick('extra:matches', 0.35);
  await pick('extra:bottle_empty', 0.6);
  await pick('start', 0.2);
  await R.wait(2.0);
  await pick('search', 1.4);
  await pick('headout', 1.0);
  const dir = await G(() => { const o = gdjs.Survive.game.options || []; const i = o.findIndex((x) => !(gdjs.Survive.Travel.land(x.land) || {}).Barren); if (i < 0) o[0].land = 'forest'; return Math.max(0, i); });
  await pick('dir:' + dir, 0);
  R.recording = false;
  await until(() => gdjs.Survive.game.debugState().scene === 'Area' && gdjs.Survive.game.area, 30);
  await R.wait(0.5);
  // Staging: a clear morning; a little extra in the bag so the fire pit can be built.
  await G(() => { const SV = gdjs.Survive; const run = SV.run; run.hour = 9; run.weather.kind = 'clear'; run.weather.until = 1e9; SV.Run.add('dry_grass', 1); SV.Run.add('stick', 3); SV.Run.add('fishing_rod', 1); });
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
    R.mark('Gather|to survive');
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
  // ---- fishing at the creek (normal speed): cast, strike when the float dips, reel without snapping the line
  if (want('fish')) {
    if (await G(() => !!gdjs.Survive.game.ui.findHit('camp:forage'))) { await R.tap('camp:forage'); await R.wait(0.3); }
    const spot = await G(() => {
      const SV = gdjs.Survive; const g = SV.game; const a = g.area; const c = a.creek; const p = SV.run.player;
      if (!c || !c.pts || c.salt) return null;
      // A creek point well inside the area and away from camp; stand on the bank above it.
      let best = null;
      for (let i = 1; i < c.pts.length - 1; i++) {
        const q = c.pts[i]; const qx = q.x !== undefined ? q.x : q[0]; const qy = q.y !== undefined ? q.y : q[1];
        if (qx < 250 || qy < 400 || qx > a.size - 250 || qy > a.size - 400) continue;
        const d = Math.hypot(qx - a.cx, qy - a.cy);
        if (d > 350 && (!best || d < best.d)) best = { x: qx, y: qy, d };
      }
      if (!best) return null;
      for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        for (let k = 0; k < 20; k++) {
          const x = best.x + ox * (c.w / 2 + 25 + k * 8), y = best.y + oy * (c.w / 2 + 25 + k * 8);
          if (!SV.World.inWater(a, x, y) && SV.World.nearWater(a, x, y)) {
            p.x = x; p.y = y; p.facing = Math.atan2(-oy, -ox);
            for (const o of a.objs.slice()) if (o.t !== 'camp' && Math.hypot(o.x - x, o.y - y) < 120) g.removeObj(o);
            return [Math.round(x), Math.round(y), c.w];
          }
        }
      }
      return null;
    });
    await clearToasts();
    await R.wait(0.3);
    console.log('fish spot', spot, await target());
    R.recording = true;
    R.mark('Catch|your dinner');
    await R.wait(0.5);
    await R.tap('action'); await R.wait(0.6);
    await R.tap('fish:tap'); // Cast
    await R.wait(0.3);
    console.log('cast', await G(() => { const g = gdjs.Survive.game; const f = g.fish; return [g.panel, f && f.state, f && f.t, g.area.fish, g.fishBtnLabel]; }));
    await G(() => { const f = gdjs.Survive.game.fish; if (f && f.state === 'wait') f.t = 1.2; }); // a fish bites soon (staging)
    await until(() => (gdjs.Survive.game.fish || {}).state === 'bite', 6).catch(() => {});
    await R.wait(0.15);
    console.log('before strike', await G(() => { const f = gdjs.Survive.game.fish; return f && [f.state, f.t]; }));
    await R.tap('fish:tap', 2); // Strike!
    console.log('after strike', await G(() => { const f = gdjs.Survive.game.fish; return f && [f.state, f.t, f.tension]; }));
    for (let k = 0; k < 600; k++) {
      const f = await G(() => { const f = gdjs.Survive.game.fish; return f && { s: f.state, t: f.tension, p: f.prog }; });
      if (!f || f.s !== 'reel') break;
      await G(() => { const f = gdjs.Survive.game.fish; if (f) f.surge = 5; }); // staging: this fish doesn't jerk the line
      if (f.t < 60) await R.tap('fish:tap', 2); else await R.frame();
    }
    console.log('fish', await G(() => [gdjs.Survive.Run.count('raw_fish'), gdjs.Survive.game.fishMsg && gdjs.Survive.game.fishMsg[0]]));
    await R.wait(1.0);
    R.recording = false;
    try { await R.tap('fish:stop'); } catch (e) {}
    await R.wait(0.3);
  }
  // ---- cooking the catch: into the yellow spot, then off the fire
  if (want('cook')) {
    await G(() => { const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player; p.x = a.cx; p.y = a.cy + 40;
      a.fire.built = true; a.fire.lit = true; a.fire.fuel = Math.max(a.fire.fuel || 0, 6); a.fire.cook = []; if (!SV.Run.count('raw_fish')) SV.Run.add('raw_fish', 1); g.view.drawCamp(); g.openCamp(); });
    await R.wait(0.2);
    await R.tap('camp:cook'); await R.wait(0.3);
    R.recording = true;
    R.mark('Cook|your catch');
    await R.wait(0.3);
    await R.tap('cook:put:raw_fish'); await R.wait(0.4);
    console.log('cook slots', await G(() => JSON.stringify(gdjs.Survive.game.area.fire.cook)), await G(() => gdjs.Survive.game.ui.hits.filter((h) => !h.hidden).map((h) => h.tag).join(',')));
    // Plain cooking (the yellow 'perfect' spot is the Cook's skill): wait until it's done, take it off.
    for (let k = 0; k < 6; k++) {
      const st = await G(() => { const g = gdjs.Survive.game; const s = g.area.fire.cook.find((q) => q); return s && g.cookInfo(s).state; });
      console.log('cook state', st);
      if (!st || /cooked|done|ready/.test(st)) break;
      await R.tap('cook:wait'); await R.wait(0.5);
    }
    await R.tap('cook:take:0'); await R.wait(1.5);
    R.recording = false;
    await G(() => gdjs.Survive.game.openCamp());
    await R.wait(0.2);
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
  // ---- a bear charges: run! (normal speed; it gains slowly, then gives up and backs off)
  if (want('bear')) {
    if (await G(() => !!gdjs.Survive.game.ui.findHit('camp:forage'))) { await R.tap('camp:forage'); await R.wait(0.3); }
    const setup = await G(() => {
      const SV = gdjs.Survive; const g = SV.game; const a = g.area; const p = SV.run.player;
      SV.run.hour = 15; p.health = 100; p.energy = 90; SV.run.weapon = null;
      a.fire.lit = false; g.view.drawCamp();
      // A clear column away from the camp and the creek: the player runs up it, the bear comes from below.
      const cols = [a.cx - 520, a.cx + 520, a.cx - 700, a.cx + 700].filter((x) => x > 200 && x < a.size - 200);
      const clear = (x) => { let m = 1e9; for (let y = 200; y < a.size - 200; y += 40) m = Math.min(m, SV.World.creekDist(a, x, y)); return m; };
      const x = cols.sort((u, v) => clear(v) - clear(u))[0];
      for (const o of a.objs.slice()) if (o.t !== 'camp' && Math.abs(o.x - x) < 140) g.removeObj(o);
      p.x = x; p.y = 300; p.facing = Math.PI / 2; // runs down the screen; the bear comes from above
      a.beasts = [];
      const D = SV.Beasts.def('bear');
      const b = { id: a.nextId++, type: 'bear', x, y: p.y - 230, tx: x, ty: p.y - 230, state: 'alert', wait: 0, angle: Math.PI / 2, hp: D.Hp || 5, t: 0.7, lastTx: x, lastTy: p.y - 230 };
      a.beasts.push(b);
      if (g.view.addBeast) g.view.addBeast(b);
      a.rabbits.forEach((r) => { r.x = 60; r.y = 60; }); a.deer.forEach((d) => { d.x = 60; d.y = 60; });
      return [Math.round(x), Math.round(clear(x))];
    });
    await clearToasts();
    console.log('bear setup', setup);
    R.recording = true;
    R.mark('RUN!|Bears charge fast');
    await R.wait(0.25);
    const bearLog = () => G(() => { const g = gdjs.Survive.game; const b = g.area.beasts.find((q) => q.type === 'bear'); const p = gdjs.Survive.run.player; return b && [b.state, Math.round(b.t * 100) / 100, Math.round(Math.hypot(b.x - p.x, b.y - p.y)), g.stick && g.stick.mode, Math.round(p.y)]; });
    if (process.env.BEARLOG) { for (let k = 0; k < 6; k++) { console.log('bear0', await bearLog()); await R.frame(); } }
    await R.hold(0, 1, 4.5, 3.2, process.env.BEARLOG ? async () => { console.log('bearh', await bearLog()); return false; } : null); // a full push: running (a walking player doesn't set it off)
    console.log('bear', await G(() => { const b = gdjs.Survive.game.area.beasts.find((q) => q.type === 'bear'); const p = gdjs.Survive.run.player; return b && [b.state, Math.round(Math.hypot(b.x - p.x, b.y - p.y)), Math.round(p.health)]; }));
    await R.wait(0.9);
    R.recording = false;
    await G(() => { const g = gdjs.Survive.game; g.area.beasts = []; g.area.fire.lit = true; g.view.drawCamp(); });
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
    R.mark('Survive|the night');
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
  // ---- 7. travel on toward the road, then the walk that ends the run: rescued
  if (want('travel')) {
    // Staging: the next morning, the wolves gone, the way seen from a lookout (so the road's direction is named).
    await G(() => { const SV = gdjs.Survive; const g = SV.game; const run = SV.run; run.hour = 7; run.weather.kind = 'clear'; run.weather.until = 1e9;
      run.player.energy = 85; g.area.beasts = []; g.area.scouted = true; g.area.scoutedFrom = 'rock'; run.remaining = Math.max(3, run.remaining); g.openCamp(); });
    await clearToasts();
    await R.wait(0.3);
    const towardIdx = () => G(() => { const g = gdjs.Survive.game; return (g.travelOptions || []).findIndex((o) => o.kind === 'toward'); });
    R.recording = true;
    R.mark('Find the road|back home');
    await R.wait(0.5);
    await R.tap('camp:travel'); await R.wait(1.3);
    let ti = await towardIdx();
    console.log('travel options', ti, await G(() => JSON.stringify((gdjs.Survive.game.travelOptions || []).map((o) => [o.dir, o.kind]))));
    await R.tap('travel:' + Math.max(0, ti), 4);
    await until(() => { const g = gdjs.Survive.game; return g.debugState().scene === 'Area' && g.area && !g.leaving; }, 30);
    await R.wait(0.5);
    await G(() => gdjs.Survive.game.closePanel()); // out of camp: a look at the new place
    await R.hold(0, -1, 3, 1.8);
    await R.wait(0.8);
    console.log('arrived', await G(() => [gdjs.Survive.run.areaNo, gdjs.Survive.run.miles, gdjs.Survive.run.remaining]));
    R.recording = false;
    // The last walk: the road is one stretch away.
    await G(() => { const SV = gdjs.Survive; const g = SV.game; SV.run.remaining = 1; SV.run.player.energy = 70; SV.run.player.water = 70; g.area.scouted = true; g.area.scoutedFrom = 'rock'; g.area.beasts = []; g.openCamp(); });
    await clearToasts();
    await R.wait(0.3);
    await R.tap('camp:travel'); await R.wait(0.3);
    ti = await towardIdx();
    R.recording = true;
    R.mark('Make it out|alive');
    await R.wait(0.9);
    await R.tap('travel:' + Math.max(0, ti), 4);
    await until(() => { const g = gdjs.Survive.game; return g.debugState().scene === 'Area' && g.panel === 'end'; }, 30);
    await R.wait(4.0);
    console.log('rescued', await G(() => [gdjs.Survive.game.panel, gdjs.Survive.run && gdjs.Survive.run.over]));
    R.recording = false;
    R.mark('END');
  }
  // ---- 8. the title (not in the default take: the trailer's end card is drawn by the editor)
  if (only.includes('title')) {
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
