// ===== Survive: travel between areas =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Each choice shows a direction, a hint, a distance (miles) and a walk time. One of the paths leads
// towards rescue; the others are detours that may hold what you need. Walking costs time, calories,
// water and energy. Without a look from a hill in the area you leave, it is easy to stray: even the right
// way may bring you no closer (StrayChance), and a detour may turn you around (LostChance, +1 area).
// A compass halves both. A heavy bag makes the walk longer, not the distance.
SV.Travel = {
  DIRS: ['North', 'East', 'South', 'West'],
  options() {
    const T = SV.data.travel || {};
    const n = T.Paths || 3;
    const came = SV.run.cameFrom;
    const dirs = this.DIRS.filter((d) => d !== came).sort(() => Math.random() - 0.5).slice(0, n);
    const toward = Math.floor(Math.random() * dirs.length);
    // Each map can have its own signs of the road, detours and looks (Maps[].Toward/Side/Vague).
    const m = SV.Run.map();
    const tw = (m.Toward || T.Toward || []).slice().sort(() => Math.random() - 0.5);
    const sd = (m.Side || T.Side || []).slice().sort(() => Math.random() - 0.5);
    const vague = (m.Vague || T.Vague || []).slice().sort(() => Math.random() - 0.5);
    const lo = T.MinHours || 2;
    const hi = T.MaxHours || 4;
    // Navigation shortens every walk a little.
    const nav = Math.max(0.5, (1 - SV.Run.level('navigation') * 0.01) * SV.Run.perk('TravelMul', 1));
    const mph = T.MilesPerHour || 2;
    const opts = dirs.map((dir, i) => {
      const hours = Math.round((lo + Math.random() * (hi - lo)) * nav * 2) / 2;
      // The land it leads to. The road's way: any land. A detour: half the time the map's own hint (and the
      // land it describes), half the time a land seen for what it is.
      let land;
      let hint;
      if (i === toward) {
        land = this.pickLand();
        hint = tw.pop() || '';
      } else if (Math.random() < 0.5 && sd.length) {
        hint = sd.pop();
        land = this.landForHint(hint);
      } else {
        land = this.pickLand();
        const seen = this.themed(land.Seen);
        hint = SV.util.pick(seen) || sd.pop() || '';
        if (!seen.length) land = this.landForHint(hint);
      }
      return {
        dir,
        kind: i === toward ? 'toward' : 'side',
        land: land.Id,
        hint, // what a lookout shows
        look: this.lookFor(land, vague), // all you can tell from the ground
        hours,
        miles: Math.round(hours * mph * (0.85 + Math.random() * 0.3) * 2) / 2, // rough ground: not quite steady
      };
    });
    // With some Navigation you get a hunch about one way. It is often right, not always.
    const lvl = SV.Run.level('navigation');
    if (lvl >= (T.HunchLevel || 5)) {
      const right = Math.random() < Math.min(0.9, (T.HunchBase || 0.4) + lvl * (T.HunchPerLevel || 0.03));
      const others = opts.map((o, i) => i).filter((i) => i !== toward);
      opts[right || !others.length ? toward : others[Math.floor(Math.random() * others.length)]].hunch = true;
    }
    return opts;
  },
  // ----- Lands (Travel.Lands): meadows, rocky ground, silent woods, empty plains... -----
  lands() {
    return (SV.data.travel || {}).Lands || [{ Id: 'forest', Weight: 1, Mul: {} }];
  },
  land(id) {
    return this.lands().find((l) => l.Id === id) || this.lands()[0];
  },
  // A random land; barren ones only where the map and difficulty allow (BarrenMul).
  pickLand() {
    const barren = (SV.Run.map().BarrenMul === undefined ? 1 : SV.Run.map().BarrenMul) * SV.Run.dif('BarrenMul', 1);
    const ws = this.lands().map((l) => (l.Weight || 1) * (l.Barren ? barren : 1));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) <= 0) return this.lands()[i];
    return this.lands()[0];
  },
  landForHint(hint) {
    const h = (hint || '').toLowerCase();
    return this.lands().find((l) => (l.Signs || []).some((s) => h.includes(s))) || this.lands()[0];
  },
  // The walking description: the land's own look for the map's theme; plain forest uses the map's looks.
  // A land's texts for the map's theme ({default, snow, sand, swamp}).
  themed(t) {
    if (!t || Array.isArray(t)) return t || [];
    return t[SV.Run.theme()] || t.default || [];
  },
  lookFor(land, vague) {
    const list = this.themed(land.Looks);
    if (list.length) return SV.util.pick(list);
    return vague.pop() || 'Through the forest';
  },
  // The ways out of an area, fixed once looked at (saved with the area).
  paths(area) {
    if (!area.paths) area.paths = this.options();
    return area.paths;
  },
  // What the player can tell about a way: the real hint once seen from a hill, else only its look.
  // (The road itself is named in the button's label, so it is not repeated here.)
  describe(o, scouted) {
    if (scouted) return o.hint;
    return o.look + (o.hunch ? '. You have a hunch about this way' : '');
  },
  // How far the road is, as far as the player knows.
  knownText() {
    const k = SV.run.known;
    if (!k) return 'Way unknown';
    if (k.areaNo !== SV.run.areaNo) {
      // Miles walked since that look (older saves: no miles kept, so just "a while back").
      const mi = k.miles === undefined ? null : Math.round((SV.run.miles || 0) - k.miles);
      return mi === null ? 'Last look: a while back' : 'Last look: ' + mi + ' mi back';
    }
    return k.short || k.text;
  },
  // A way's distance in miles (older saves: from its hours).
  miles(o) {
    return o.miles || Math.round(o.hours * ((SV.data.travel || {}).MilesPerHour || 2) * 2) / 2;
  },
  // "6 mi · 3 h" with the bag as it is now.
  wayText(o) {
    return this.miles(o) + ' mi · ' + this.hours(o) + ' h';
  },
  // A rough idea of the miles left, for the hilltop: areas x an average walk.
  milesFor(areas) {
    const T = SV.data.travel || {};
    return Math.round((areas * ((T.MinHours || 2) + (T.MaxHours || 4)) / 2 * (T.MilesPerHour || 2)) / 5) * 5;
  },
  // Over the carry limit (times CarryTravelMax) you cannot set off at all.
  canTravel() {
    const B = SV.B();
    return SV.Run.weight() <= SV.Run.carryLimit() * (B.CarryTravelMax || 1) + 1e-9;
  },
  // A heavy bag slows every walk: hours x (1 + TravelLoadSlow x load²), load = weight / carry limit.
  // So half full adds 15%, full adds 60% (with the default 0.6).
  loadMul() {
    const B = SV.B();
    const load = SV.Run.weight() / SV.Run.carryLimit();
    return 1 + (B.TravelLoadSlow === undefined ? 0.6 : B.TravelLoadSlow) * load * load;
  },
  // A way's walk time with the bag as it is now (half hours).
  hours(o) {
    return Math.max(o.hours, Math.round(o.hours * this.loadMul() * 2) / 2);
  },
  // One line about the load for the travel panel.
  loadText() {
    const w = SV.util.kg(SV.Run.weight()) + ' / ' + SV.Run.carryLimit() + ' kg';
    if (!this.canTravel()) return 'Your bag is too heavy to travel (' + w + '). Drop something first.';
    const pct = Math.round((this.loadMul() - 1) * 100);
    return 'Bag ' + w + (pct >= 5 ? ': the load makes every walk ' + pct + '% longer.' : ': a light load, you walk at full pace.');
  },
  // Walk to a new area. Returns messages for the scene to show.
  go(opt) {
    const run = SV.run;
    const msgs = [];
    const over = SV.Run.weight() > SV.Run.carryLimit();
    const hours = this.hours(opt);
    const steps = Math.max(1, Math.round(hours * 4));
    const h = hours / steps;
    for (let i = 0; i < steps; i++) {
      SV.Run.advance(h);
      SV.Weather.wetTick(h, null, run.player);
      const w = SV.Body.tick(h, { kcal: 100 * h * (over ? 1.6 : 1), water: 1.5 * h, energy: 3 * h }, SV.Run.airTemp() - SV.Weather.chill(run.player));
      for (const m of w) if (!msgs.includes(m)) msgs.push(m);
      if (SV.Body.dead()) break;
    }
    const lvl = SV.Run.addXp('navigation', Math.round(10 * hours));
    if (lvl) msgs.push('Navigation is now level ' + lvl + '.');
    const miles = this.miles(opt);
    run.miles = Math.round(((run.miles || 0) + miles) * 10) / 10;
    run.hoursWalked = Math.round(((run.hoursWalked || 0) + hours) * 10) / 10;
    run.cameFrom = this.DIRS[(this.DIRS.indexOf(opt.dir) + 2) % 4];
    // Did the walk bring you closer? You will not know unless you climb a hill. Seen from a hill here,
    // the road's way is sure; otherwise you may stray off it. A detour can turn you around.
    const scouted = !!(run.area && run.area.scouted);
    const lostMul = SV.Run.hasFlag('Compass') ? 0.5 : 1;
    const nav = Math.max(0.4, 1 - SV.Run.level('navigation') * 0.015);
    if (run.tutorial) {
      if (opt.kind === 'toward') run.remaining = Math.max(1, run.remaining - 1);
    } else if (opt.kind === 'toward') {
      if (!scouted && Math.random() < SV.Run.dif('StrayChance', 0) * lostMul * nav) run.strays = (run.strays || 0) + 1;
      else run.remaining = Math.max(0, run.remaining - 1);
    } else if (Math.random() < SV.Run.dif('LostChance', 0) * lostMul * nav * (scouted ? 0.5 : 1)) run.remaining += 1;
    run.areaNo += 1;
    run.area = SV.World.generate(run.areaNo, opt.kind, opt.hint, opt.land);
    run.player.x = run.area.cx;
    run.player.y = run.area.cy + 40;
    if (run.player.wet > 50) msgs.push('You arrive soaked. Dry off by a fire.');
    if (run.remaining <= 0) {
      run.over = 'rescued';
      msgs.push(SV.Run.map().Rescue || 'You step out of the trees onto a gravel road. A truck slows down...');
    } else {
      msgs.unshift('After ' + miles + ' miles (' + hours + ' h) walking ' + opt.dir.toLowerCase() + ' you make a new camp.');
    }
    return msgs;
  },
};
