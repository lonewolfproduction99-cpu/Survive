// ===== Survive: the run (one survival attempt): setup, skills, bag, time, saving =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// SV.run is the single source of truth. Everything the Area scene shows is rebuilt from it, so a
// saved run (localStorage key survive.run) restores the whole game.
SV.SAVE_KEY = 'survive.run';
// Two saves: the checkpoint (SAVE_KEY, made by the difficulty's rule and only in fair shape) is where a death
// takes you back; the resume save (RESUME_KEY, written by Save & quit whatever your shape) is where Continue
// picks up, so the fire, the lean-to and everything else are as you left them. A death drops the resume save.
SV.RESUME_KEY = 'survive.resume';
SV.SAVE_VERSION = 1;

SV.Run = {
  // A new run from the menu picks: {difficulty, map, profession, extras: [{Item, Qty}]}
  create(setup) {
    const B = SV.B();
    const prof = SV.byId(SV.data.professions, setup.profession) || {};
    const map = SV.byId(SV.data.maps, setup.map) || {};
    const dif = SV.byId(SV.data.difficulties, setup.difficulty) || {};
    const run = {
      v: SV.SAVE_VERSION,
      seed: Math.floor(Math.random() * 1e9),
      difficulty: setup.difficulty,
      map: setup.map,
      profession: setup.profession,
      day: 1,
      hour: B.StartHour || 9,
      remaining: (map.Areas || 6) + (dif.ExtraAreas || 0), // hidden: only a lookout shows how far
      known: null, // {areaNo, remaining} seen from a hilltop in this area
      areaNo: 0,
      skills: {},
      inv: {},
      player: { x: 0, y: 0, facing: -Math.PI / 2, kcal: dif.StartKcal || B.StartKcal, water: 80, heat: 80, energy: 85, health: 100, sick: 0, wet: 0 },
      area: null,
      stats: { caught: 0, speared: 0, trapped: 0, crafted: 0, eaten: 0 },
      over: null, // 'dead' or 'rescued'
    };
    SV.run = run;
    for (const s of SV.data.skills) run.skills[s.Id] = 0;
    for (const [id, lvl] of Object.entries(prof.Skills || {})) run.skills[id] = this.xpFor(lvl);
    for (const k of prof.Kit || []) this.add(k.Item, k.Qty);
    for (const e of setup.extras || []) this.add(e.Item, e.Qty);
    return run;
  },
  difficulty() {
    return SV.byId(SV.data.difficulties, SV.run.difficulty) || SV.data.difficulties[0];
  },
  map() {
    return SV.byId(SV.data.maps, SV.run.map) || SV.data.maps[0];
  },
  // Released maps can be picked; the rest show as Coming soon (Maps[].Released). Tests may open them all.
  mapOpen(m) {
    return m.Released !== false || (typeof window !== 'undefined' && !!window.SV_TEST_ALL_MAPS);
  },
  // What a recipe takes on this map: Recipes[].MapNeeds[map] where some of Needs does not grow there.
  needs(r) {
    return ((r.MapNeeds || {})[SV.run && SV.run.map]) || r.Needs;
  },
  profession() {
    return SV.byId(SV.data.professions, SV.run.profession) || {};
  },
  // A difficulty setting (multipliers default to 1).
  dif(key, def) {
    const v = this.difficulty()[key];
    return v === undefined ? (def === undefined ? 1 : def) : v;
  },
  // Which look the map has (Ground_/Forest_ objects): grass, snow, swamp or sand.
  theme() {
    return this.map().Theme || 'grass';
  },
  perk(name, def) {
    const p = (this.profession().Perks || {})[name];
    return p === undefined ? def : p;
  },

  // ----- Skills: levels from experience, RuneScape style -----
  xpFor(level) {
    const B = SV.B();
    const g = B.XpGrowth || 1.1;
    return Math.round((B.XpBase || 40) * ((Math.pow(g, level - 1) - 1) / (g - 1)));
  },
  level(id) {
    const xp = SV.run.skills[id] || 0;
    const max = SV.B().MaxSkillLevel || 50;
    let l = 1;
    while (l < max && xp >= this.xpFor(l + 1)) l++;
    return l;
  },
  // Adds experience; returns the new level when the skill levelled up.
  addXp(id, n) {
    const before = this.level(id);
    SV.run.skills[id] = (SV.run.skills[id] || 0) + n;
    const after = this.level(id);
    return after > before ? after : 0;
  },

  // ----- The bag -----
  count(id) {
    return SV.run.inv[id] || 0;
  },
  has(needs) {
    return Object.entries(needs || {}).every(([id, n]) => this.count(id) >= n);
  },
  add(id, n) {
    SV.run.inv[id] = (SV.run.inv[id] || 0) + (n === undefined ? 1 : n);
  },
  remove(id, n) {
    n = n === undefined ? 1 : n;
    SV.run.inv[id] = Math.max(0, (SV.run.inv[id] || 0) - n);
    if (!SV.run.inv[id]) delete SV.run.inv[id];
  },
  spend(needs) {
    for (const [id, n] of Object.entries(needs || {})) this.remove(id, n);
  },
  weight() {
    let w = 0;
    for (const [id, n] of Object.entries(SV.run.inv)) w += (SV.item(id).Kg || 0) * n;
    return w;
  },
  carryLimit() {
    let c = SV.B().CarryBase || 15;
    for (const id of Object.keys(SV.run.inv)) c += SV.item(id).Carry || 0;
    return c;
  },
  hasFlag(flag) {
    return Object.keys(SV.run.inv).some((id) => SV.item(id)[flag]);
  },

  // ----- Tool wear: an item with Uses breaks after that many (run.wear[id]: spent on the one in use) -----
  // The tool used for a job: the sturdiest one you carry with that flag.
  toolFor(flag) {
    const ids = Object.keys(SV.run.inv).filter((id) => SV.run.inv[id] > 0 && SV.item(id)[flag]);
    ids.sort((a, b) => (SV.item(b).Uses || 1e9) - (SV.item(a).Uses || 1e9));
    return ids[0] || null;
  },
  // Share of the worn one's uses left (null for things that never wear out).
  wearLeft(id) {
    const u = SV.item(id).Uses;
    if (!u) return null;
    return Math.max(0, 1 - ((SV.run.wear || {})[id] || 0) / u);
  },
  // Spend n uses of an item. Returns true when it broke: it leaves the bag (unless keep) and you are told.
  use(id, n, keep) {
    const it = SV.item(id);
    if (!it.Uses || !id) return false;
    const w = (SV.run.wear = SV.run.wear || {});
    const W = SV.B().Wear || {};
    const before = (w[id] || 0) / it.Uses;
    w[id] = (w[id] || 0) + (n || 1);
    const ui = SV.game && SV.game.ui;
    if (w[id] >= it.Uses) {
      w[id] = 0;
      if (!keep) {
        this.remove(id, 1);
        if (ui) ui.toast('Your ' + it.Name.toLowerCase() + ' broke!' + (this.count(id) ? ' You have another.' : ''), SV.C.bad);
        if (SV.Audio) SV.Audio.play('mine', 0.8);
      }
      return true;
    }
    const at = W.WarnAt || 0.8;
    if (before < at && w[id] / it.Uses >= at && ui) ui.toast('Your ' + it.Name.toLowerCase() + ' is wearing out.', SV.C.accent);
    return false;
  },
  useFlag(flag, n) {
    const id = this.toolFor(flag);
    return id ? this.use(id, n) : false;
  },

  // ----- Time -----
  // Real seconds -> in-game hours (a whole day lasts Balance.DayMinutes real minutes).
  hoursFor(seconds) {
    return ((seconds * 24) / ((SV.B().DayMinutes || 10) * 60)) * (SV.Intro ? SV.Intro.timeMul() : 1);
  },
  advance(hours) {
    const r = SV.run;
    r.hour += hours;
    while (r.hour >= 24) {
      r.hour -= 24;
      r.day += 1;
    }
    if (SV.Weather) SV.Weather.advance(hours);
  },
  isNight() {
    const B = SV.B();
    const h = SV.run.hour;
    return h >= B.DuskHour || h < B.DawnHour;
  },
  // 0 at full day, 1 at deep night, with an hour of dusk and dawn
  darkness() {
    const B = SV.B();
    const h = SV.run.hour;
    if (h >= B.DawnHour + 1 && h < B.DuskHour - 1) return 0;
    if (h >= B.DuskHour - 1 && h < B.DuskHour + 1) return (h - (B.DuskHour - 1)) / 2;
    if (h >= B.DawnHour - 1 && h < B.DawnHour + 1) return 1 - (h - (B.DawnHour - 1)) / 2;
    return 1;
  },
  // The air temperature now (°C), from the map's day and night temperatures.
  airTemp() {
    const m = this.map();
    const d = this.darkness();
    const day = m.TempDay === undefined ? 18 : m.TempDay;
    const night = m.TempNight === undefined ? 6 : m.TempNight;
    return SV.util.lerp(day, night, d) + (this.difficulty().ColdOffset || 0) + (SV.Weather ? SV.Weather.tempOffset() : 0);
  },

  // ----- Saving -----
  // Why the player is in no shape for a save, or null. A save made while freezing, parched, starving, badly hurt or
  // just attacked would send "Load last save" back into a run that is already lost (Balance.SaveSafe).
  // Iron Man always saves: the run is deleted on death anyway, and skipping would let a quit rewind it.
  unsafe() {
    const run = SV.run;
    if (!run || this.difficulty().Permadeath) return null;
    const S = SV.B().SaveSafe || {};
    const p = run.player;
    if (p.hurtAt !== undefined && SV.now() - p.hurtAt < (S.HurtHours || 0.5) && p.hurtBy) return 'just attacked';
    if (p.health < (S.Health || 30)) return 'badly hurt';
    if (p.heat < (S.Warmth || 30)) return 'too cold';
    if (p.water < (S.Water || 15)) return 'too thirsty';
    if (p.kcal < (S.Kcal || 300)) return 'starving';
    return null;
  },
  // Returns true when saved. In poor shape the last good save is kept and the player is told why (once per reason).
  save() {
    if (!SV.run || SV.run.over || SV.run.tutorial) return false; // the intro is never saved
    const why = this.unsafe();
    if (why) {
      if (this.skipped !== why && SV.game && SV.game.ui && SV.game.ui.toast) {
        SV.game.ui.toast('No safe save while you are ' + why + ': if you die, you go back to your last one.', SV.C.bad);
      }
      this.skipped = why;
      return false;
    }
    this.skipped = null;
    SV.run.savedAt = SV.run.day * 24 + SV.run.hour;
    const json = JSON.stringify(SV.run);
    SV.Store.set(SV.SAVE_KEY, json);
    SV.Store.set(SV.RESUME_KEY, json);
    return true;
  },
  // Save & quit: where you are now, always (Continue loads it).
  saveResume() {
    if (!SV.run || SV.run.over || SV.run.tutorial) return;
    SV.Store.set(SV.RESUME_KEY, JSON.stringify(SV.run));
  },
  dropResume() {
    SV.Store.remove(SV.RESUME_KEY);
  },
  // Continue: the resume save, else the checkpoint. checkpoint: only the checkpoint (after a death).
  load(checkpoint) {
    const read = (key) => {
      try {
        const r = JSON.parse(SV.Store.get(key) || 'null');
        if (r && r.v === SV.SAVE_VERSION && !r.over) return r;
      } catch (e) {
        // a broken save is ignored
      }
      return null;
    };
    return (!checkpoint && read(SV.RESUME_KEY)) || read(SV.SAVE_KEY);
  },
  clear() {
    SV.Store.remove(SV.SAVE_KEY);
    SV.Store.remove(SV.RESUME_KEY);
  },
};
