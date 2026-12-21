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
    const tw = (T.Toward || []).slice().sort(() => Math.random() - 0.5);
    const sd = (T.Side || []).slice().sort(() => Math.random() - 0.5);
    const lo = T.MinHours || 2;
    const hi = T.MaxHours || 4;
    // Navigation shortens every walk a little.
    const nav = Math.max(0.6, 1 - SV.Run.level('navigation') * 0.01);
    return dirs.map((dir, i) => ({
      dir,
      kind: i === toward ? 'toward' : 'side',
      hint: (i === toward ? tw.pop() : sd.pop()) || '',
      hours: Math.round((lo + Math.random() * (hi - lo)) * nav * 2) / 2,
    }));
  },
  canTravel() {
    const B = SV.B();
    return SV.Run.weight() <= SV.Run.carryLimit() * (B.CarryTravelMax || 1.5);
  },
  // Walk to a new area. Returns messages for the scene to show.
  go(opt) {
    const run = SV.run;
    const msgs = [];
    const over = SV.Run.weight() > SV.Run.carryLimit();
    const steps = Math.max(1, Math.round(opt.hours * 4));
    const h = opt.hours / steps;
    for (let i = 0; i < steps; i++) {
      SV.Run.advance(h);
      SV.Weather.wetTick(h, null, run.player);
      const w = SV.Body.tick(h, { kcal: 100 * h * (over ? 1.6 : 1), water: 1.5 * h, energy: 3 * h }, SV.Run.airTemp() - SV.Weather.chill(run.player));
      for (const m of w) if (!msgs.includes(m)) msgs.push(m);
      if (SV.Body.dead()) break;
    }
    const lvl = SV.Run.addXp('navigation', Math.round(10 * opt.hours));
    if (lvl) msgs.push('Navigation is now level ' + lvl + '.');
    run.cameFrom = this.DIRS[(this.DIRS.indexOf(opt.dir) + 2) % 4];
    if (opt.kind === 'toward') run.remaining = Math.max(0, run.remaining - 1);
    run.areaNo += 1;
    run.area = SV.World.generate(run.areaNo, opt.kind, opt.hint);
    run.player.x = run.area.cx;
    run.player.y = run.area.cy + 40;
    if (run.player.wet > 50) msgs.push('You arrive soaked. Dry off by a fire.');
    if (run.remaining <= 0) {
      run.over = 'rescued';
      msgs.push('You step out of the trees onto a gravel road. A truck slows down...');
    } else {
      msgs.unshift('After ' + opt.hours + ' h walking ' + opt.dir.toLowerCase() + ' you make a new camp.');
    }
    return msgs;
  },
};
