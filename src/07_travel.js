// ===== Survive: travel between areas =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Each choice shows a direction, a hint and a walk time. One of the paths leads towards rescue; the
// others are detours that may hold what you need. Walking costs time, calories, water and energy.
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
    const opts = dirs.map((dir, i) => ({
      dir,
      kind: i === toward ? 'toward' : 'side',
      hint: (i === toward ? tw.pop() : sd.pop()) || '', // what a lookout shows
      look: vague.pop() || 'Forest', // all you can tell from the ground
      hours: Math.round((lo + Math.random() * (hi - lo)) * nav * 2) / 2,
    }));
    // With some Navigation you get a hunch about one way. It is often right, not always.
    const lvl = SV.Run.level('navigation');
    if (lvl >= (T.HunchLevel || 5)) {
      const right = Math.random() < Math.min(0.9, (T.HunchBase || 0.4) + lvl * (T.HunchPerLevel || 0.03));
      const others = opts.map((o, i) => i).filter((i) => i !== toward);
      opts[right || !others.length ? toward : others[Math.floor(Math.random() * others.length)]].hunch = true;
    }
    return opts;
  },
  // The ways out of an area, fixed once looked at (saved with the area).
  paths(area) {
    if (!area.paths) area.paths = this.options();
    return area.paths;
  },
  // What the player can tell about a way: the real hint once seen from a hill, else only its look.
  describe(o, scouted) {
    if (scouted) return (o.kind === 'toward' ? 'The road lies this way. ' : '') + o.hint;
    return o.look + (o.hunch ? ' · you have a hunch about this way' : '');
  },
  // How far the road is, as far as the player knows.
  knownText() {
    const k = SV.run.known;
    if (!k || k.areaNo !== SV.run.areaNo) return 'You do not know the way';
    return k.text;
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
    run.cameFrom = this.DIRS[(this.DIRS.indexOf(opt.dir) + 2) % 4];
    if (opt.kind === 'toward') run.remaining = Math.max(0, run.remaining - 1);
    // On the harder difficulties a wrong turn can take you further from the road (you will not know).
    // A compass keeps you heading straight.
    else if (!SV.Run.hasFlag('Compass') && Math.random() < SV.Run.dif('LostChance', 0)) run.remaining += 1;
    run.areaNo += 1;
    run.area = SV.World.generate(run.areaNo, opt.kind, opt.hint);
    run.player.x = run.area.cx;
    run.player.y = run.area.cy + 40;
    if (run.player.wet > 50) msgs.push('You arrive soaked. Dry off by a fire.');
    if (run.remaining <= 0) {
      run.over = 'rescued';
      msgs.push(SV.Run.map().Rescue || 'You step out of the trees onto a gravel road. A truck slows down...');
    } else {
      msgs.unshift('After ' + hours + ' h walking ' + opt.dir.toLowerCase() + ' you make a new camp.');
    }
    return msgs;
  },
};
