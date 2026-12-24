const SV = (gdjs.Survive = gdjs.Survive || {});

// ===== Survive: "make a fire before dark" warnings (Balance.DuskWarn) =====
// From a few hours before dusk, while the camp fire is not ready for the night, the game says what is missing
// (a fire pit and the sticks or grass for it, lighting it, or fuel to keep it going into the night) at each of the
// Before hours (and once more at dusk), and tells you to head back when you are far from camp late in the day.
// The HUD keeps a short reminder until the fire is ready. Never in the intro (it has its own dusk step).
SV.Dusk = {
  data() {
    return SV.B().DuskWarn || {};
  },
  // Hours of daylight left (negative after dusk), or null when it is not the evening.
  left() {
    const B = SV.B();
    const h = SV.run.hour;
    const left = B.DuskHour - h;
    const from = Math.max(...(this.data().Before || [3, 1.5]));
    if (left > from || left < -(this.data().After || 0.5)) return null;
    return left;
  },
  // What the fire still needs for the night: null when it is ready.
  problem(area) {
    const f = area.fire;
    if (!f.built) {
      const needs = (SV.data.camp.Fire || {}).Needs || {};
      const miss = Object.entries(needs).filter(([id, n]) => SV.Run.count(id) < n)
        .map(([id, n]) => { const k = n - SV.Run.count(id); const name = SV.item(id).Name.toLowerCase(); return k + ' ' + (k > 1 && !name.endsWith('s') ? name + 's' : name); });
      return { kind: 'pit', miss };
    }
    if (!f.lit) return { kind: 'light', tools: SV.Run.hasFlag('FireSteel') || SV.Run.count('matches') > 0 };
    // Lit: it should burn until some hours into the night.
    const need = SV.B().DuskHour + (this.data().FuelPastDusk || 2) - SV.run.hour;
    if (f.fuel < need) return { kind: 'fuel', outAt: SV.run.hour + f.fuel };
    return null;
  },
  far(area) {
    const p = SV.run.player;
    return SV.util.dist(p.x, p.y, area.cx, area.cy) > (this.data().FarFromCamp || 700);
  },
  // The warning for now, or null.
  message(area, left) {
    const pr = this.problem(area);
    if (!pr) return null;
    const when = left > 0.25 ? 'About ' + this.span(left) + ' of daylight left.' : 'It is getting dark.';
    const far = left < 2 && this.far(area);
    let what;
    if (pr.kind === 'pit') what = pr.miss.length ? 'Build a fire pit at camp: you still need ' + pr.miss.join(' and ') + '.' : 'Build a fire pit at camp: you have what it takes.';
    else if (pr.kind === 'light') what = (far ? 'Head back to camp and light your fire' : 'Light your fire at camp') + (pr.tools ? '.' : SV.Run.hasFlag('FireDrill') ? ': with no matches the bow drill takes a while.' : ': with no matches, craft a bow drill.');
    else what = 'Your fire burns out at about ' + SV.util.fmtHour((Math.round(pr.outAt * 4) / 4) % 24) + ': gather sticks to keep it going into the night.';
    const back = far && pr.kind !== 'light' ? ' Head back to camp.' : '';
    return when + ' ' + what + back;
  },
  span(left) {
    return left >= 1 ? Math.round(left * 2) / 2 + ' h' : Math.round(left * 60 / 5) * 5 + ' min';
  },
  // Short HUD reminder, or null.
  reminder(area) {
    if (!SV.run || SV.run.tutorial || SV.run.over) return null;
    const left = this.left();
    if (left === null) return null;
    const pr = this.problem(area);
    if (!pr) return null;
    const t = left > 0.25 ? 'dark in ' + this.span(left) : 'dark';
    return t + ' · ' + (pr.kind === 'pit' ? 'no fire' : pr.kind === 'light' ? 'fire not lit' : 'fire low');
  },
  // Each frame: the toast at each warning time, once a day.
  update(g) {
    const run = SV.run;
    if (!run || run.tutorial || run.over) return;
    const left = this.left();
    if (left === null) return;
    const stages = (this.data().Before || [3, 1.5]).concat([0]).sort((a, b) => b - a);
    let stage = -1;
    stages.forEach((h, i) => {
      if (left <= h) stage = i;
    });
    if (stage < 0) return;
    const w = run.duskWarned && run.duskWarned.day === run.day ? run.duskWarned : (run.duskWarned = { day: run.day, stage: -1 });
    if (stage <= w.stage) return;
    w.stage = stage; // a skipped stage (sleeping, travel) is not repeated
    const msg = this.message(g.area, left);
    if (!msg) return;
    g.ui.toast(msg, SV.C.accent, this.data().ToastSeconds || 7);
    SV.Audio.play('levelup', 0.25);
  },
};
