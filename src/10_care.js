// ===== Survive: the care package (watch a rewarded ad: a mystery crate drops in by parachute) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// From the camp menu, once per in-game day (CarePackage.PerDay): the player chooses to watch an ad
// (SV.Platform.rewarded). A plane drones over, and a crate floats down on a parachute a short walk from camp
// (MinDist..MaxDist px), somewhere open. Walk to it and open it: CarePackage.Rolls picks from Table, maybe one
// item from Rare, and one of the Notes (nobody knows who sends them). Not in the intro, nor in a build without
// ads (Platform.RewardedAds false or tools/build_project.py --no-ads).
// Mixed into SV.Area (src/11_area.js).
SV.Care = {
  careData() {
    return (SV.data && SV.data.care) || {};
  },
  // null: no button at all; else {can, sub}.
  careState() {
    const run = SV.run;
    if (run.tutorial || SV.Platform.rewardedMode() === 'none') return null;
    const C = this.careData();
    const used = run.careDay === run.day ? run.careCount || 0 : 0;
    if (this.area.objs.some((o) => o.t === 'crate')) return { can: false, sub: 'A crate is waiting for you out there' };
    if (used >= (C.PerDay || 1)) return { can: false, sub: 'Another one tomorrow' };
    if (SV.Run.darkness() > 0.6) return { can: false, sub: 'Nobody flies at night' };
    const test = SV.Platform.rewardedMode() === 'test';
    return { can: SV.Platform.canReward(), sub: test ? 'Supplies drop in (TEST: no ad here)' : 'Watch an ad: supplies drop in' };
  },
  callCare() {
    const st = this.careState();
    if (!st || !st.can) return;
    SV.Platform.rewarded('care_package', () => this.dropCare(), (got) => {
      if (!got) this.ui.toast('No ad, no package. Maybe later.', SV.C.quiet);
    });
  },
  // An open spot a short walk from camp.
  careSpot() {
    const C = this.careData();
    const a = this.area;
    for (let i = 0; i < 60; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = (C.MinDist || 260) + Math.random() * ((C.MaxDist || 460) - (C.MinDist || 260));
      const x = a.cx + Math.cos(ang) * d;
      const y = a.cy + Math.sin(ang) * d;
      if (x < 150 || y < 150 || x > a.size - 150 || y > a.size - 150) continue;
      if (SV.World.inWater(a, x, y) || (a.creek && SV.World.creekDist(a, x, y) < a.creek.w / 2 + 40)) continue;
      if (a.objs.some((o) => (o.solid || o.t === 'tree' || o.t === 'rock' || o.t === 'hill') && SV.util.dist(o.x, o.y, x, y) < (o.r || 20) + 50)) continue;
      return [x, y];
    }
    return [a.cx + 200, a.cy + 220];
  },
  // The ad was watched: roll the contents, and the crate comes down.
  dropCare() {
    const C = this.careData();
    const run = SV.run;
    if (run.careDay !== run.day) {
      run.careDay = run.day;
      run.careCount = 0;
    }
    run.careCount++;
    const pick = (list) => {
      const tot = list.reduce((s, e) => s + (e.Weight || 1), 0);
      let r = Math.random() * tot;
      for (const e of list) {
        r -= e.Weight || 1;
        if (r <= 0) return e;
      }
      return list[list.length - 1];
    };
    const got = {};
    for (let i = 0; i < (C.Rolls || 3); i++) {
      const e = pick(C.Table || [{ Item: 'energy_bar', Qty: 1 }]);
      got[e.Item] = (got[e.Item] || 0) + (e.Qty || 1);
    }
    let rare = null;
    if ((C.Rare || []).length && Math.random() < (C.RareChance || 0.3)) {
      rare = pick(C.Rare).Item;
      got[rare] = (got[rare] || 0) + 1;
    }
    const notes = C.Notes || [];
    const [x, y] = this.careSpot();
    const o = { id: this.area.nextId++, t: 'crate', x: Math.round(x), y: Math.round(y), r: 18, got, rare,
      note: notes.length ? notes[Math.floor(Math.random() * notes.length)] : '', fall: C.FallSeconds || 2.4 };
    this.area.objs.push(o);
    this.view.addObj(o);
    if (this.panel === 'camp') this.closePanel();
    const p = SV.run.player;
    const ang = Math.atan2(o.y - p.y, o.x - p.x);
    const dirs = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    const dir = dirs[(Math.round(ang / (Math.PI / 4)) + 8) % 8];
    SV.Audio.play('levelup', 0.6);
    this.ui.toast('An engine drones overhead...', SV.C.accent);
    this.ui.toast('A crate floats down on a parachute to the ' + dir + '!', SV.C.good);
    run.stats.packages = (run.stats.packages || 0) + 1;
    SV.Run.save();
  },
  // Each frame: a falling crate comes down (the view draws it and its parachute).
  updateCare(dt) {
    for (const o of this.area.objs) {
      if (o.t !== 'crate' || !(o.fall > 0)) continue;
      o.fall = Math.max(0, o.fall - dt);
      if (!o.fall) {
        this.shake = 0.12;
        SV.Audio.play('hit', 0.7);
      }
    }
    this.view.drawCrates(this.area, this.careData().FallSeconds || 2.4);
  },
  openCrate(o) {
    const lines = [];
    for (const [id, n] of Object.entries(o.got || {})) {
      SV.Run.add(id, n);
      lines.push([SV.item(id).Name + (n > 1 ? ' ×' + n : ''), id === o.rare]);
    }
    this.removeObj(o);
    SV.Audio.play('craft');
    const box = this.openPanel('care', 'Care package', 760);
    let y = box.y;
    for (const [l, rare] of lines) {
      this.ui.text((rare ? '★ ' : '+ ') + l + (rare ? '  (rare)' : ''), box.x, y, 30, rare ? SV.C.accent : SV.C.good, 'panel', 110, { w: box.w });
      y += 50;
    }
    y += 16;
    if (o.note) this.ui.text(o.note, box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    this.ui.button('care:take', 'Take it all', box.x, box.bottom - 96, box.w, 90, () => this.closePanel(), 'panel', 110, { size: 30, color: '70;88;46' });
    if (SV.Run.weight() > SV.Run.carryLimit()) this.ui.toast('Heavy! Over the limit you cannot travel. Eat or drop something.', SV.C.bad);
  },
};
