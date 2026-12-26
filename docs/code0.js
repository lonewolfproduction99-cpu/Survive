gdjs.MenuCode = {};
gdjs.MenuCode.localVariables = [];
gdjs.MenuCode.idToCallbackMap = new Map();
gdjs.MenuCode.GDShapeObjects1= [];
gdjs.MenuCode.GDShapeObjects2= [];
gdjs.MenuCode.GDUiTextObjects1= [];
gdjs.MenuCode.GDUiTextObjects2= [];
gdjs.MenuCode.GDArtObjects1= [];
gdjs.MenuCode.GDArtObjects2= [];
gdjs.MenuCode.GDGround_9595grassObjects1= [];
gdjs.MenuCode.GDGround_9595grassObjects2= [];
gdjs.MenuCode.GDForest_9595grassObjects1= [];
gdjs.MenuCode.GDForest_9595grassObjects2= [];
gdjs.MenuCode.GDGround_9595snowObjects1= [];
gdjs.MenuCode.GDGround_9595snowObjects2= [];
gdjs.MenuCode.GDForest_9595snowObjects1= [];
gdjs.MenuCode.GDForest_9595snowObjects2= [];
gdjs.MenuCode.GDGround_9595swampObjects1= [];
gdjs.MenuCode.GDGround_9595swampObjects2= [];
gdjs.MenuCode.GDForest_9595swampObjects1= [];
gdjs.MenuCode.GDForest_9595swampObjects2= [];
gdjs.MenuCode.GDGround_9595sandObjects1= [];
gdjs.MenuCode.GDGround_9595sandObjects2= [];
gdjs.MenuCode.GDForest_9595sandObjects1= [];
gdjs.MenuCode.GDForest_9595sandObjects2= [];


gdjs.MenuCode.userFunc0x14c0f58 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: core (namespace, data, utilities, storage, viewport, touch input) =====
// Every file in src/ becomes one JavaScript event of the "Systems" external events sheet
// (tools/build_project.py), linked from every scene. They share the gdjs.Survive namespace.
const SV = (gdjs.Survive = gdjs.Survive || {});

// ----- Game data: the project's global variables (editable in GDevelop) -----
SV.loadData = function (scene) {
  const gv = scene.getGame().getVariables();
  const read = (name, def) => (gv.has(name) ? gv.get(name).toJSObject() : def);
  SV.data = {
    balance: read('Balance', {}),
    difficulties: read('Difficulties', []),
    maps: read('Maps', []),
    professions: read('Professions', []),
    skills: read('Skills', []),
    items: read('Items', {}),
    startChoices: read('StartChoices', { Pick: 0, Items: [] }),
    recipes: read('Recipes', []),
    camp: read('Camp', {}),
    animals: read('Animals', {}),
    travel: read('Travel', {}),
    weather: read('Weather', {}),
    platform: read('Platform', {}),
    score: read('Score', {}),
    care: read('CarePackage', {}),
  };
  return SV.data;
};
SV.B = () => SV.data.balance;
// An id ending in '+' is the perfectly cooked version of a food: more calories (Balance.PerfectSpot).
SV.item = (id) => {
  const it = SV.data.items[id];
  if (it) return it;
  if (id && id.endsWith('+') && SV.data.items[id.slice(0, -1)]) {
    const base = SV.data.items[id.slice(0, -1)];
    const mul = (SV.B().PerfectSpot || {}).KcalMul || 1.35;
    return (SV.data.items[id] = Object.assign({}, base, { Name: 'Perfect ' + base.Name.toLowerCase(), Kcal: Math.round((base.Kcal || 0) * mul), Perfect: true }));
  }
  return { Name: id, Kg: 0, Color: '255;0;255' };
};
SV.byId = (list, id) => (list || []).find((x) => x.Id === id);

SV.util = {
  pick(list) {
    return list && list.length ? list[Math.floor(Math.random() * list.length)] : undefined;
  },
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp: (a, b, t) => a + (b - a) * t,
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  // Seeded random numbers (mulberry32): the same area seed always builds the same area.
  rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (lo, hi) => lo + next() * (hi - lo),
      int: (lo, hi) => Math.floor(lo + next() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
    };
  },
  angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  },
  fmtHour(h) {
    const hh = Math.floor(h) % 24;
    const mm = Math.floor((h % 1) * 60);
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  },
  kg: (v) => (v > 0 && v < 0.1 ? v.toFixed(2) : (Math.round(v * 10) / 10).toFixed(1)),
};

// ----- Saved data (browser storage) -----
SV.Store = {
  // On a real platform the keys live in Bridge storage (SV.Platform.cache, read once at start, written in
  // batches); in local play, in the browser's localStorage.
  get(key) {
    const P = SV.Platform;
    if (P && P.cache) return Object.prototype.hasOwnProperty.call(P.cache, key) ? P.cache[key] : null;
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  },
  set(key, value) {
    const P = SV.Platform;
    if (P && P.cache) {
      if (P.cache[key] === value) return;
      P.cache[key] = value;
      P.dirty[key] = true;
      P.scheduleFlush();
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // private mode / storage full: the game keeps running without saving
    }
  },
  remove(key) {
    const P = SV.Platform;
    if (P && P.cache) {
      if (!(key in P.cache)) return;
      delete P.cache[key];
      P.dirty[key] = true;
      P.scheduleFlush();
      return;
    }
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  },
};

// ----- Boot: each scene starts once the platform is ready (Bridge up, the save loaded) -----
SV.Boot = class {
  constructor(scene, cls) {
    this.scene = scene;
    this.cls = cls;
    this.game = null;
    this.label = null;
  }
  update() {
    if (this.game) {
      this.game.update();
      return;
    }
    if (!SV.Platform.ready()) {
      if (!this.label && Date.now() - SV.Platform.t0 > 300) {
        try {
          const g = this.scene.getGame();
          this.label = this.scene.createObject('UiText');
          this.label.setLayer('UI');
          this.label.setText('Loading...');
          this.label.setCharacterSize(36);
          this.label.setPosition(g.getGameResolutionWidth() / 2 - 80, g.getGameResolutionHeight() / 2);
        } catch (e) {
          this.label = null;
        }
      }
      return;
    }
    if (this.label) this.label.deleteFromScene();
    if (!SV.Lang.chosen) {
      SV.Lang.pick();
      SV.Lang.chosen = true;
    }
    this.game = new SV[this.cls](this.scene);
    SV.Platform.tick(this.scene);
    SV.Platform.gameReady();
  }
};

// ----- Viewport: always 1280 tall, width follows the phone (portrait, 560-860 wide) -----
SV.Viewport = {
  H: 1280,
  fit(game) {
    if (typeof window === 'undefined' || !window.innerHeight) return false;
    if (game.getAdaptGameResolutionAtRuntime()) game.setAdaptGameResolutionAtRuntime(false);
    // Height is fixed; the width follows the window (560 on a tall phone, up to 2560 in a wide window), so a
    // square or landscape window (a computer, a tablet, a square embed) is filled with no bars (Playgama 1.6).
    const W = Math.round(SV.util.clamp((this.H * window.innerWidth) / window.innerHeight, 560, 2560));
    if (W === game.getGameResolutionWidth() && game.getGameResolutionHeight() === this.H) return false;
    game.setGameResolutionSize(W, this.H);
    return true;
  },
};

// ----- Touch input: every finger is a pointer with a start and a current position -----
// GDevelop gives real touches ids from 2 up; id 1 is the mouse. Phones also send an imitation mouse
// click after a touch, so the mouse is ignored while (and shortly after) any finger is down.
SV.Input = {
  pointers: {}, // id -> {id, sx, sy, x, y, t0, claim, ended}
  lastTouchAt: 0,
  sceneStarted() {
    this.pointers = {};
    this.blockUntil = Date.now() + 300;
  },
  // Ignore new touches for ms (a panel that changes under a finger that is still tapping).
  hold(ms) {
    this.blockUntil = Math.max(this.blockUntil || 0, Date.now() + ms);
  },
  poll(scene) {
    const im = scene.getGame().getInputManager();
    const ids = im.getAllTouchIdentifiers().slice();
    const now = Date.now();
    const fingers = ids.some((id) => id !== 1);
    if (fingers) {
      this.lastTouchAt = now;
      if (SV.Device) SV.Device.touched = true; // a real finger: touch controls from now on
    }
    const ui = scene.getLayer('UI');
    const seen = {};
    const started = [];
    for (const id of ids) {
      if (id === 1 && (fingers || now - this.lastTouchAt < 800)) continue;
      const [x, y] = ui.convertCoords(im.getTouchX(id), im.getTouchY(id), 0);
      let p = this.pointers[id];
      if (!p) {
        if (this.blockUntil && now < this.blockUntil) continue;
        p = this.pointers[id] = { id, sx: x, sy: y, x, y, t0: now, claim: null, ended: false };
        started.push(p);
      }
      p.x = x;
      p.y = y;
      p.ended = im.hasTouchEnded(id);
      seen[id] = true;
    }
    const ended = [];
    for (const id of Object.keys(this.pointers)) {
      const p = this.pointers[id];
      if (!seen[id]) p.ended = true;
      if (p.ended) {
        ended.push(p);
        delete this.pointers[id];
      }
    }
    // Keyboard (desktop play): WASD / arrows move, Shift runs, Alt sneaks, Space is the action button.
    const key = (c) => im.isKeyPressed(c);
    const kx = (key(68) || key(39) ? 1 : 0) - (key(65) || key(37) ? 1 : 0);
    const ky = (key(83) || key(40) ? 1 : 0) - (key(87) || key(38) ? 1 : 0);
    // Desktop also: E acts like Space, C sneaks, Q switches weapon, B opens the bag, F is the second action.
    // GDevelop gives left and right Shift / Alt their own codes (1016 / 2016, 1018 / 2018).
    const mod = (c) => key(c) || key(1000 + c) || key(2000 + c);
    this.keys = { x: kx, y: ky, run: mod(16), sneak: mod(18) || key(67), action: key(32) || key(69),
      weapon: key(81), bag: key(66), second: key(70) };
    return { started, ended };
  },
};
SV.tapCount = 0; // lets the play-tests confirm a tap was handled

// ----- Drawing: shape painters for effects and the interface; pictures are "Art" sprites -----
SV.paint = function (scene, layer, x, y, z, draw) {
  const o = scene.createObject('Shape');
  o.setLayer(layer || '');
  o.setPosition(x, y);
  if (z !== undefined) o.setZOrder(z);
  if (draw) draw(o);
  return o;
};
// A picture from the Ninja Adventure pack: one "Art" sprite showing the named animation.
SV.sprite = function (scene, layer, anim, x, y, z) {
  const o = scene.createObject('Art');
  o.setLayer(layer || '');
  o.setPosition(x, y);
  if (z !== undefined) o.setZOrder(z);
  if (anim) o.setAnimationName(anim);
  return o;
};
// See-through shapes (the shape painter has no opacity of its own).
SV.alpha = function (o, a) {
  const r = o.getRendererObject && o.getRendererObject();
  if (r) r.alpha = a;
};
// Fill colour helper: c = 'r;g;b', a = 0..1
SV.fill = function (o, c, a) {
  o.setFillColor(c);
  o.setFillOpacity(Math.round(255 * (a === undefined ? 1 : a)));
};
SV.mix = function (c1, c2, t) {
  const a = c1.split(';').map(Number);
  const b = c2.split(';').map(Number);
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(';');
};

};
gdjs.MenuCode.userFunc0x15b1c20 = function GDJSInlineCode(runtimeScene) {
"use strict";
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

};
gdjs.MenuCode.userFunc0x14c1df8 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: areas (generation, objects, creek, regrowth) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// An area is a square map (Balance.AreaSize units) with the camp square in its centre. It is plain
// data in SV.run.area, so it is saved with the run; the Area scene draws it.
SV.now = () => SV.run.day * 24 + SV.run.hour; // absolute in-game hour

SV.World = {
  // kind: 'toward' (closer to rescue) or 'side' (a detour); hint biases what grows there
  generate(no, kind, hint, landId) {
    const B = SV.B();
    const map = SV.Run.map();
    const seed = (SV.run.seed + no * 7919) >>> 0;
    const R = SV.util.rng(seed);
    const S = B.AreaSize || 2000;
    const cx = S / 2;
    const cy = S / 2;
    const half = (B.CampSize || 280) / 2;
    const area = { seed, no, kind, hint: hint || '', size: S, cx, cy, objs: [], rabbits: [], tracks: [], traps: [],
      fire: { built: false, lit: false, fuel: 0 }, shelter: false, nextId: 1, lastHour: SV.now(), drops: [] };
    // Hints change the mix: a "berry" area has more bushes, a "stone" area more rocks...
    const h = (hint || '').toLowerCase();
    const mul = { trees: 1, bushes: 1, rocks: 1, rabbits: 1, mushrooms: 1, fish: 1 };
    if (h.includes('berr')) mul.bushes = 1.8;
    if (h.includes('stone') || h.includes('rock')) mul.rocks = 1.8;
    if (h.includes('rabbit') || h.includes('meadow') || h.includes('hare')) mul.rabbits = 1.8;
    if (h.includes('pine') || h.includes('firewood') || h.includes('coconut') || h.includes('woods')) mul.trees = 1.5;
    if (h.includes('mushroom')) mul.mushrooms = 1.8;
    if (h.includes('fish')) mul.fish = 1.8;
    // The land (Travel.Lands): meadows have hardly a tree, silent woods no animals, an empty plain almost nothing.
    const land = SV.Travel.land(landId || 'forest');
    const lm = Object.assign({}, land.Mul || {});
    area.land = land.Id;
    area.lm = lm;
    const L = (k) => (lm[k] === undefined ? 1 : lm[k]);
    for (const k of Object.keys(mul)) mul[k] *= L(k);

    // The creek: a wandering line across the area, kept away from the camp. On the island it is the
    // sea: a wide band along one edge of the area (salt: no drinking, but good fishing).
    const vertical = R.next() < 0.5;
    const side = R.next() < 0.5 ? -1 : 1;
    const cw = map.CreekWidth || 74;
    const off = map.CreekEdge ? side * (S / 2 - cw * 0.3) : side * R.range(380, 700);
    const pts = [];
    let drift = 0;
    const wander = map.CreekEdge ? 70 : 160;
    for (let t = -100; t <= S + 100; t += 160) {
      drift += R.range(-60, 60);
      drift = SV.util.clamp(drift, -wander, wander);
      pts.push(vertical ? [cx + off + drift, t] : [t, cy + off + drift]);
    }
    area.creek = { pts, w: cw, salt: !!map.Salt };
    area.fish = Math.round((map.Fish || 6) * mul.fish);
    area.fishMax = area.fish;

    const free = (x, y, r) => {
      if (x < 40 || y < 40 || x > S - 40 || y > S - 40) return false;
      if (Math.abs(x - cx) < half + 50 + r && Math.abs(y - cy) < half + 50 + r) return false;
      if (this.creekDist(area, x, y) < area.creek.w / 2 + r + 10) return false;
      for (const o of area.objs) {
        if (o.solid && SV.util.dist(x, y, o.x, o.y) < o.r + r + 18) return false;
      }
      return true;
    };
    const place = (t, n, r, extra, near) => {
      let made = 0;
      for (let tries = 0; tries < n * 30 && made < n; tries++) {
        let x;
        let y;
        if (near && near.length && R.next() < 0.75) {
          const c = R.pick(near);
          const a = R.range(0, Math.PI * 2);
          const d = R.range(c.r + 10, c.r + 90);
          x = c.x + Math.cos(a) * d;
          y = c.y + Math.sin(a) * d;
        } else {
          x = R.range(60, S - 60);
          y = R.range(60, S - 60);
        }
        if (!free(x, y, r)) continue;
        area.objs.push(Object.assign({ id: area.nextId++, t, x: Math.round(x), y: Math.round(y), r }, extra ? extra(R) : {}));
        made++;
      }
    };
    // Trees grow in clumps.
    const clumps = [];
    for (let i = 0; i < 7; i++) clumps.push({ x: R.range(150, S - 150), y: R.range(150, S - 150), r: 0 });
    const kinds = Object.entries(map.TreeKinds || { tree_pine: 2, tree_round: 1 });
    const treeKind = (r) => {
      let w = r.next() * kinds.reduce((t, k) => t + k[1], 0);
      for (const [k, n] of kinds) if ((w -= n) <= 0) return k;
      return kinds[0][0];
    };
    place('tree', Math.round((map.Trees || 50) * mul.trees), 34, (r) => {
      const kind = treeKind(r);
      // Palms carry coconuts: shake them down.
      return Object.assign({ solid: true, size: r.range(0.85, 1.25), chops: 0, kind }, kind === 'tree_palm' ? { nuts: B.PalmNuts || 2, nutsAt: 0 } : {});
    }, clumps);
    const trees = area.objs.filter((o) => o.t === 'tree');
    place('rock', Math.round((map.Rocks || 20) * mul.rocks * 0.45), 26, (r) => ({ solid: true, size: r.range(0.8, 1.3) }));
    const maxB = 4;
    // Which berries: Maps[].BerryKinds weights (red raspberries, orange cloudberries, white snowberries).
    const bkw = Object.entries(map.BerryKinds || { red: 3, orange: 1, white: 1 }).filter(([, w]) => w > 0);
    const berryKind = (r) => {
      if (SV.run.tutorial) return 'red'; // the intro teaches the red ones
      let w = r.next() * bkw.reduce((t, k) => t + k[1], 0);
      for (const [k, n] of bkw) if ((w -= n) <= 0) return k;
      return bkw[0][0];
    };
    place('bush', Math.round((map.Bushes || 24) * mul.bushes), 24, (r) => ({ berries: maxB, max: maxB, regrowAt: 0, bk: berryKind(r) }));
    place('stick', Math.round((map.Sticks || 30) * L('sticks')), 10, (r) => ({ a: r.range(0, Math.PI) }), trees);
    place('stone', Math.round((map.Rocks || 20) * (mul.rocks / L('rocks')) * L('stones') * 0.7), 9);
    place('grass', Math.round((map.Grass || 24) * L('grass')), 14);
    place('mushroom', Math.round((map.Mushrooms || 10) * mul.mushrooms), 9, (r) => ({ red: r.next() < 0.35 }), trees);
    place('herb', Math.round((map.Herbs || 0) * L('herbs')), 10);
    // Fresh water where the creek is salt (or none): small springs.
    place('spring', map.Springs || 0, 40);
    place('burrow', Math.round((map.Burrows || 3) * L('burrows')), 16);
    // Some areas have a hill: climb it to see where you are and which way the road lies.
    if (R.next() < Math.min(0.95, SV.Run.dif('LookoutChance', 0.5) * (map.LookoutMul || 1))) place('hill', 1, 105, (r) => ({ solid: true, size: 1 }));
    // A few sticks and stones right outside camp, so the first fire is in reach.
    for (let i = 0; i < 4; i++) {
      const a = R.range(0, Math.PI * 2);
      const x = cx + Math.cos(a) * (half + 90);
      const y = cy + Math.sin(a) * (half + 90);
      if (free(x, y, 10)) area.objs.push({ id: area.nextId++, t: i < 3 ? 'stick' : 'grass', x: Math.round(x), y: Math.round(y), r: 10, a: R.range(0, 3) });
    }
    // Rabbits live around the burrows.
    const burrows = area.objs.filter((o) => o.t === 'burrow');
    const nRabbits = mul.rabbits <= 0 ? 0 : Math.max(1, Math.round((map.Rabbits || 5) * mul.rabbits * (SV.Run.difficulty().Animals || 1)));
    for (let i = 0; i < nRabbits && burrows.length; i++) {
      const b = burrows[i % burrows.length];
      area.rabbits.push(SV.Animals.newRabbit(area, b, R));
    }
    // Fresh tracks already on the ground from the morning, so the runs between burrows and bushes show.
    SV.Animals.seedTracks(area, R);
    // Deer graze in the open, away from camp.
    SV.Deer.populate(area, R);
    // Boars, foxes and maybe a bear (wolves come at night).
    SV.Beasts.populate(area, R);
    return area;
  },

  // The berry a bush gives (older saves: raspberries).
  berryOf(o) {
    return ((SV.B().BerryKinds || {})[o.bk || 'red']) || 'berries';
  },
  // Distance from (x, y) to the creek's middle line.
  creekDist(area, x, y) {
    const p = area.creek && area.creek.pts;
    if (!p) return 1e9;
    let best = 1e9;
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = SV.util.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
    return best;
  },
  inWater(area, x, y) {
    return this.creekDist(area, x, y) < area.creek.w / 2;
  },
  // Close enough to the creek (or the sea) to drink or fish.
  nearWater(area, x, y) {
    return this.creekDist(area, x, y) < area.creek.w / 2 + (SV.B().InteractRange || 70);
  },
  // The spring within reach, if any.
  nearSpring(area, x, y) {
    const R = SV.B().InteractRange || 70;
    return area.objs.find((o) => o.t === 'spring' && SV.util.dist(x, y, o.x, o.y) < R + 20) || null;
  },
  // Fresh water to drink here: the creek unless it is the sea, or a spring.
  nearFresh(area, x, y) {
    return (!area.creek.salt && this.nearWater(area, x, y)) || !!this.nearSpring(area, x, y);
  },
  inCamp(area, x, y) {
    const half = (SV.B().CampSize || 280) / 2;
    return Math.abs(x - area.cx) <= half && Math.abs(y - area.cy) <= half;
  },
  remove(area, obj) {
    const i = area.objs.indexOf(obj);
    if (i >= 0) area.objs.splice(i, 1);
  },
  // Solid things the player walks around: tree trunks and rocks.
  collide(area, x, y, r) {
    for (const o of area.objs) {
      if (!o.solid) continue;
      const rr = (o.t === 'tree' ? 14 : o.r * (o.size || 1) * 0.9) + r;
      const d = SV.util.dist(x, y, o.x, o.y);
      if (d < rr && d > 0.001) {
        x = o.x + ((x - o.x) / d) * rr;
        y = o.y + ((y - o.y) / d) * rr;
      }
    }
    const S = area.size;
    return [SV.util.clamp(x, 20, S - 20), SV.util.clamp(y, 20, S - 20)];
  },
  // Time passing in the area: berries regrow, sticks fall under trees, old tracks fade.
  // Returns the objects that changed (so the scene can redraw them).
  regrow(area, now) {
    const B = SV.B();
    const changed = [];
    for (const o of area.objs) {
      if (o.t === 'bush' && o.berries < o.max && now >= o.regrowAt) {
        o.berries++;
        o.regrowAt = now + (B.BerryRegrowHours || 8) * SV.Run.dif('RegrowMul');
        changed.push(o);
      }
      if (o.t === 'tree' && o.nuts !== undefined && o.nuts < (B.PalmNuts || 2) && now >= o.nutsAt) {
        o.nuts++;
        o.nutsAt = now + (B.PalmRegrowHours || 24) * SV.Run.dif('RegrowMul');
      }
    }
    // Fish come back slowly to a fished-out stretch of water.
    if (area.fishMax !== undefined) {
      const every = (B.FishRegrowHours || 5) * SV.Run.dif('RegrowMul');
      if (area.fish >= area.fishMax) area.fishAt = 0;
      else if (!area.fishAt) area.fishAt = now + every;
      else if (now >= area.fishAt) {
        area.fish++;
        area.fishAt = now + every;
      }
    }
    const span = now - (area.lastStickHour || area.lastHour || now);
    if (span >= 1) {
      area.lastStickHour = now;
      const trees = area.objs.filter((o) => o.t === 'tree');
      const chance = Math.min(1, span / ((B.StickDropHours || 10) * SV.Run.dif('RegrowMul')));
      for (const t of trees) {
        if (Math.random() < chance * 0.25) {
          const a = Math.random() * Math.PI * 2;
          const x = t.x + Math.cos(a) * 46;
          const y = t.y + Math.sin(a) * 46;
          if (!this.inWater(area, x, y) && !this.inCamp(area, x, y)) {
            const o = { id: area.nextId++, t: 'stick', x: Math.round(x), y: Math.round(y), r: 10, a: Math.random() * 3 };
            area.objs.push(o);
            changed.push(o);
          }
        }
      }
    }
    const life = B.TrackLifeHours || 10;
    area.tracks = area.tracks.filter((k) => now - k.t < life);
    return changed;
  },
};

};
gdjs.MenuCode.userFunc0x15b25c0 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: animals (rabbits), tracks and snares =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Rabbits run between their burrow and a few favourite bushes, so their tracks wear real trails.
// A snare set on a trail catches rabbits that actually run over it: placement matters, not dice.
SV.Animals = {
  def() {
    return SV.data.animals.rabbit || {};
  },
  newRabbit(area, burrow, R) {
    const rnd = R ? R.next : Math.random;
    const bushes = area.objs.filter((o) => o.t === 'bush' && SV.util.dist(o.x, o.y, burrow.x, burrow.y) < 700);
    const fav = [];
    for (let i = 0; i < 3 && bushes.length; i++) fav.push(bushes[Math.floor(rnd() * bushes.length)].id);
    return { id: area.nextId++, x: burrow.x, y: burrow.y, home: burrow.id, fav, state: 'graze', tx: burrow.x, ty: burrow.y,
      wait: rnd() * 3, fleeT: 0, angle: 0, lastTx: burrow.x, lastTy: burrow.y, hiddenUntil: 0 };
  },
  burrow(area, r) {
    return area.objs.find((o) => o.id === r.home) || { x: area.cx, y: area.cy };
  },
  // A rabbit's next stop: one of its bushes, or home.
  pickTarget(area, r) {
    const b = this.burrow(area, r);
    let tgt = b;
    if (Math.random() < 0.75 && r.fav.length) {
      const bush = area.objs.find((o) => o.id === r.fav[Math.floor(Math.random() * r.fav.length)]);
      if (bush) tgt = bush;
    }
    const a = Math.random() * Math.PI * 2;
    r.tx = tgt.x + Math.cos(a) * 20;
    r.ty = tgt.y + Math.sin(a) * 20;
  },
  addTrack(area, x, y, a, t) {
    area.tracks.push({ x: Math.round(x), y: Math.round(y), a: Math.round(a * 100) / 100, t });
    const max = SV.B().MaxTracks || 400;
    if (area.tracks.length > max) area.tracks.splice(0, area.tracks.length - max);
  },
  // Tracks along the trails, as if the rabbits had run them over the last hours.
  seedTracks(area, R, hours) {
    hours = hours || 8;
    const rnd = R ? R.next : Math.random;
    const now = SV.now();
    const sp = SV.B().TrackSpacing || 46;
    for (const r of area.rabbits) {
      const b = this.burrow(area, r);
      const trips = Math.max(1, Math.round(hours / 4));
      for (let k = 0; k < trips; k++) {
        const bush = area.objs.find((o) => o.id === r.fav[Math.floor(rnd() * r.fav.length)]);
        if (!bush) continue;
        const age = rnd() * hours;
        const d = SV.util.dist(b.x, b.y, bush.x, bush.y);
        const a = Math.atan2(bush.y - b.y, bush.x - b.x);
        const wob = (rnd() - 0.5) * 30;
        for (let s = sp; s < d; s += sp) {
          const t = s / d;
          const sway = Math.sin(t * Math.PI) * wob;
          const x = b.x + (bush.x - b.x) * t - Math.sin(a) * sway;
          const y = b.y + (bush.y - b.y) * t + Math.cos(a) * sway;
          this.addTrack(area, x, y, a, now - age);
        }
      }
    }
  },
  noticeRange(mode) {
    const d = this.def();
    const base = (d.Notice || {})[mode] || 230;
    return Math.max(60, base - SV.Run.level('hunting') * (d.NoticePerHuntLevel || 2.5)) * SV.Weather.noticeMul() * SV.Run.dif('NoticeMul');
  },
  // Real-time update while the player is in the area. events: callbacks for the scene.
  update(area, dt, player, mode, events) {
    const d = this.def();
    const B = SV.B();
    const now = SV.now();
    const sp = B.TrackSpacing || 46;
    for (const r of area.rabbits.slice()) {
      if (r.state === 'hidden') {
        if (now >= r.hiddenUntil) {
          const b = this.burrow(area, r);
          r.x = b.x;
          r.y = b.y;
          r.state = 'graze';
          r.wait = 1;
          events.show(r);
        }
        continue;
      }
      const pd = SV.util.dist(r.x, r.y, player.x, player.y);
      if (r.state === 'graze') {
        if (pd < this.noticeRange(mode)) {
          r.state = 'alert';
          r.alertT = 0.35;
        } else if (r.wait > 0) {
          r.wait -= dt;
        } else {
          const dx = r.tx - r.x;
          const dy = r.ty - r.y;
          const dd = Math.hypot(dx, dy);
          if (dd < 6) {
            r.wait = 1.5 + Math.random() * 4;
            const b = this.burrow(area, r);
            // Rabbits stay in their burrows more when it rains.
            const hide = SV.Weather.raining() ? SV.Weather.W().RabbitHideRain || 0.75 : 0.3;
            if (SV.util.dist(r.x, r.y, b.x, b.y) < 30 && Math.random() < hide) {
              r.state = 'hidden';
              r.hiddenUntil = now + 0.5 + Math.random();
              events.hide(r);
              continue;
            }
            this.pickTarget(area, r);
          } else {
            const step = Math.min(dd, (d.Speed || 70) * dt);
            r.angle = Math.atan2(dy, dx);
            r.x += (dx / dd) * step;
            r.y += (dy / dd) * step;
          }
        }
      } else if (r.state === 'alert') {
        r.alertT -= dt;
        r.angle = Math.atan2(player.y - r.y, player.x - r.x);
        if (r.alertT <= 0) {
          r.state = 'flee';
          r.fleeT = 0;
          r.zig = 0;
          events.flee(r);
        }
      } else if (r.state === 'flee') {
        r.fleeT += dt;
        r.zig -= dt;
        if (r.zig <= 0) {
          r.zig = 0.45 + Math.random() * 0.4;
          r.jink = (Math.random() - 0.5) * 1.4;
        }
        const away = Math.atan2(r.y - player.y, r.x - player.x) + r.jink;
        const tired = r.fleeT > (d.TiredAfter || 3.5);
        const speed = tired ? d.TiredSpeed || 190 : d.FleeSpeed || 390;
        r.angle = away;
        let nx = r.x + Math.cos(away) * speed * dt;
        let ny = r.y + Math.sin(away) * speed * dt;
        // Edges and rocks turn it along the obstacle: a rabbit can be cornered.
        [nx, ny] = SV.World.collide(area, nx, ny, d.Radius || 14);
        r.x = nx;
        r.y = ny;
        if (pd > 560) {
          // Lost you: back home to hide for a while.
          r.state = 'home';
        }
      } else if (r.state === 'home') {
        const b = this.burrow(area, r);
        const dx = b.x - r.x;
        const dy = b.y - r.y;
        const dd = Math.hypot(dx, dy);
        if (pd < this.noticeRange(mode) * 0.8) {
          r.state = 'flee'; // still tired from the last run
        } else if (dd < 10) {
          r.state = 'hidden';
          r.hiddenUntil = now + (d.RestAfterFlee || 1);
          events.hide(r);
          continue;
        } else {
          r.angle = Math.atan2(dy, dx);
          r.x += (dx / dd) * Math.min(dd, 160 * dt);
          r.y += (dy / dd) * Math.min(dd, 160 * dt);
        }
      }
      // Tracks behind it.
      if (SV.util.dist(r.x, r.y, r.lastTx, r.lastTy) >= sp) {
        this.addTrack(area, r.x, r.y, r.angle, now);
        r.lastTx = r.x;
        r.lastTy = r.y;
        events.track();
      }
      // Snares on its way.
      for (const trap of area.traps) {
        if (trap.kind || trap.state !== 'set' || SV.util.dist(r.x, r.y, trap.x, trap.y) > (B.SnareRadius || 20)) continue;
        if (Math.random() < this.snareChance()) {
          trap.state = 'caught';
          trap.t = now;
          this.removeRabbit(area, r);
          events.trapped(trap, r);
        } else {
          trap.state = 'sprung';
          r.state = 'flee';
          r.fleeT = 0;
          events.sprung(trap, r);
        }
        break;
      }
    }
    this.respawn(area, now, events);
  },
  snareChance() {
    const B = SV.B();
    return SV.util.clamp((B.SnareCatchBase || 0.55) + SV.Run.level('trapping') * (B.SnareCatchPerLevel || 0.015) +
      SV.Run.perk('SnareBonus', 0), 0, 0.95);
  },
  // Can the player grab this rabbit? Only one that has not seen you, or one worn out from running.
  catchable(r) {
    const d = this.def();
    return r.state === 'graze' || r.state === 'home' || (r.state === 'flee' && r.fleeT > (d.TiredAfter || 3.5));
  },
  removeRabbit(area, r) {
    const i = area.rabbits.indexOf(r);
    if (i >= 0) area.rabbits.splice(i, 1);
    area.respawns = area.respawns || [];
    area.respawns.push({ home: r.home, at: SV.now() + 12 + Math.random() * 12 });
  },
  respawn(area, now, events) {
    if (!area.respawns || !area.respawns.length) return;
    for (const s of area.respawns.slice()) {
      if (now < s.at) continue;
      area.respawns.splice(area.respawns.indexOf(s), 1);
      const b = area.objs.find((o) => o.id === s.home);
      if (!b) continue;
      const r = this.newRabbit(area, b);
      r.state = 'hidden';
      r.hiddenUntil = now;
      area.rabbits.push(r);
      if (events && events.spawn) events.spawn(r);
    }
  },
  // Time passing while the player sleeps, rests or is away: the rabbits keep running their trails,
  // and a snare catches in proportion to the fresh tracks under it.
  offline(area, hours) {
    const B = SV.B();
    const now = SV.now();
    this.respawn(area, now, null);
    if (hours <= 0) return [];
    this.seedTracks(area, null, hours);
    const caught = [];
    for (const trap of area.traps) {
      if (trap.kind || trap.state !== 'set' || !area.rabbits.length) continue;
      const near = area.tracks.filter((k) => !k.k && SV.util.dist(k.x, k.y, trap.x, trap.y) < 60).length;
      const pHour = Math.min(0.6, near * (B.SnareOfflinePerTrack || 0.045)) * (1 + SV.Run.perk('SnareBonus', 0));
      const p = 1 - Math.pow(1 - pHour, hours);
      if (Math.random() < p) {
        if (Math.random() < this.snareChance()) {
          trap.state = 'caught';
          trap.t = now;
          const r = area.rabbits[Math.floor(Math.random() * area.rabbits.length)];
          this.removeRabbit(area, r);
          caught.push(trap);
        } else {
          trap.state = 'sprung';
        }
      }
    }
    // The rabbits are somewhere on their trails again.
    for (const r of area.rabbits) {
      const b = this.burrow(area, r);
      r.state = 'graze';
      r.x = b.x + (Math.random() - 0.5) * 60;
      r.y = b.y + (Math.random() - 0.5) * 60;
      r.lastTx = r.x;
      r.lastTy = r.y;
      this.pickTarget(area, r);
    }
    return caught;
  },
};

};
gdjs.MenuCode.userFunc0x15b2720 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: wild animals beyond rabbits and deer (boar, fox, wolves, bear) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// area.beasts = [{id, type, x, y, state, hp, t, angle, ...}], each type's numbers in Animals.<type>,
// its Kind deciding how it acts:
// - shy (fox): grazes, bolts far from you like a deer; one hit. Gives a pelt.
// - charger (boar, bear): grazes; come too close (or hurt it) and it charges you. A charge is fast but
//   turns slowly (ChargeTurn), so step aside at the last moment. After a hit it backs off, then may
//   charge again. A badly hurt boar runs instead. Neither comes near a lit camp fire.
// - pack (wolves): come at night (map Wolves = chance per night), circle you at Circle px and lunge one
//   at a time. They keep off a lit fire. Hurt one and the pack runs; at dawn they leave.
// Running animals (charging, fleeing, lunging) fall into a set spike pit like a deer.
// Map counts: Boars, Foxes, Wolves, BearChance. Difficulty Danger scales the damage they do.
SV.Beasts = {
  def(type) {
    return SV.data.animals[type] || {};
  },
  populate(area, R) {
    const rnd = R ? R.next : Math.random;
    const map = SV.Run.map();
    const mul = SV.Run.difficulty().Animals || 1;
    area.beasts = [];
    area.beastRespawns = [];
    if (SV.run.tutorial) return; // the intro has only its own bear
    const lm = area.lm || {};
    const L = (k) => (lm[k] === undefined ? 1 : lm[k]);
    for (let i = 0; i < Math.round((map.Boars || 0) * mul * L('boars')); i++) area.beasts.push(this.make(area, 'boar', rnd));
    for (let i = 0; i < Math.round((map.Foxes || 0) * mul * L('foxes')); i++) area.beasts.push(this.make(area, 'fox', rnd));
    if (rnd() < (map.BearChance || 0) * L('bears')) area.beasts.push(this.make(area, 'bear', rnd));
  },
  make(area, type, rnd) {
    const [x, y] = SV.Deer.openSpot(area, rnd);
    const D = this.def(type);
    return { id: area.nextId++, type, x, y, tx: x, ty: y, state: 'graze', wait: (rnd || Math.random)() * 4,
      angle: (rnd || Math.random)() * 6.28, hp: D.Hp || 1, t: 0, lastTx: x, lastTy: y };
  },
  danger() {
    return SV.Run.difficulty().Danger || 1;
  },
  isNight(hour) {
    const B = SV.B();
    const from = B.WolfNightFrom || 21;
    const to = B.WolfNightTo || 5;
    return hour >= from || hour < to;
  },
  // A lit camp fire keeps animals off: true when (x, y) is inside its reach.
  nearFire(area, x, y, extra) {
    return area.fire.lit && SV.util.dist(x, y, area.cx, area.cy) < (SV.B().FireRadius || 230) + (extra || 0);
  },
  noticeRange(D, mode) {
    const base = (D.Notice || {})[mode] || 300;
    return Math.max(90, base - SV.Run.level('hunting') * 2.5) * SV.Weather.noticeMul() * SV.Run.dif('NoticeMul');
  },
  // Turn towards angle `to` at most `rate` radians.
  turn(b, to, rate) {
    b.angle += SV.util.clamp(to - b.angle - Math.round((to - b.angle) / 6.283) * 6.283, -rate, rate);
  },
  step(area, b, speed, dt) {
    [b.x, b.y] = SV.World.collide(area, b.x + Math.cos(b.angle) * speed * dt, b.y + Math.sin(b.angle) * speed * dt, 20);
  },
  // Steer back in from the edge of the area.
  edge(area, b) {
    const S = area.size;
    if (b.x < 130 || b.x > S - 130 || b.y < 130 || b.y > S - 130) return Math.atan2(S / 2 - b.y, S / 2 - b.x);
    return null;
  },
  // Real-time update. events: {bite(b, dmg), dead(b), pit(trap, b), howl(), leave(b), spawn(b)}
  update(area, dt, player, mode, events) {
    if (!area.beasts) return;
    this.events = events;
    this.night(area, player, events);
    const now = SV.now();
    const sp = (SV.B().TrackSpacing || 58) * 1.3;
    for (const b of area.beasts.slice()) {
      const D = this.def(b.type);
      if (b.scripted) continue; // the intro's bear (src/12_intro.js)
      b.t += dt;
      if (D.Kind === 'pack') this.pack(area, b, D, dt, player, events);
      else if (D.Kind === 'charger') this.charger(area, b, D, dt, player, mode, events);
      else this.shy(area, b, D, dt, player, mode);
      if (b.gone) {
        area.beasts.splice(area.beasts.indexOf(b), 1);
        if (events.leave) events.leave(b);
        continue;
      }
      if (D.Track && SV.util.dist(b.x, b.y, b.lastTx, b.lastTy) >= sp) {
        area.tracks.push({ x: Math.round(b.x), y: Math.round(b.y), a: Math.round(b.angle * 100) / 100, t: now, k: D.Track });
        b.lastTx = b.x;
        b.lastTy = b.y;
      }
      this.pits(area, b, events);
    }
    this.respawn(area, now, events);
  },
  running(b) {
    return b.state === 'flee' || b.state === 'charge' || b.state === 'lunge' || b.state === 'back';
  },
  // A running animal across a set pit falls in (like a deer).
  pits(area, b, events) {
    if (!this.running(b)) return;
    const B = SV.B();
    for (const trap of area.traps) {
      if (trap.kind !== 'pit' || trap.state !== 'set') continue;
      if (SV.util.dist(b.x, b.y, trap.x, trap.y) > (B.PitRadius || 40)) {
        if (b.tried === trap.id) b.tried = null;
        continue;
      }
      if (b.tried === trap.id) continue;
      b.tried = trap.id;
      if (Math.random() >= (B.PitRunCatch || 0.9)) continue;
      this.kill(area, b, trap.x, trap.y);
      trap.state = 'sprung';
      trap.t = SV.now();
      if (events.pit) events.pit(trap, b);
      return;
    }
  },
  shy(area, b, D, dt, player, mode) {
    const pd = SV.util.dist(b.x, b.y, player.x, player.y);
    if (b.state === 'graze') {
      if (pd < this.noticeRange(D, mode)) {
        b.state = 'flee';
        b.t = 0;
        b.angle = Math.atan2(b.y - player.y, b.x - player.x);
        if (this.events && this.events.flee) this.events.flee(b);
      } else SV.Deer.wander(area, b, dt, D.Speed || 50);
    } else if (b.state === 'flee') {
      const away = this.edge(area, b);
      this.turn(b, away === null ? Math.atan2(b.y - player.y, b.x - player.x) : away, 4 * dt);
      this.step(area, b, D.FleeSpeed || 450, dt);
      if (b.t > (D.FleeSeconds || 3) && pd > this.noticeRange(D, mode) * 1.3) {
        b.state = 'graze';
        b.wait = 2;
        b.tx = b.x;
        b.ty = b.y;
      }
    }
  },
  charger(area, b, D, dt, player, mode, events) {
    const pd = SV.util.dist(b.x, b.y, player.x, player.y);
    const notice = this.noticeRange(D, mode);
    const toP = Math.atan2(player.y - b.y, player.x - b.x);
    const safe = this.nearFire(area, player.x, player.y, 40);
    if (b.state === 'graze') {
      if (pd < notice && !safe) {
        b.state = 'alert';
        b.t = 0;
        if (events.alert) events.alert(b);
      } else SV.Deer.wander(area, b, dt, D.Speed || 40);
    } else if (b.state === 'alert') {
      // It stands and watches. Back off (or sneak) and it settles; come closer and it charges.
      b.angle = toP;
      if (safe || pd > notice * 1.1 || (mode === 'sneak' && b.t > 3 && pd > notice * D.Charge)) {
        b.state = 'graze';
        b.wait = 2;
        b.tx = b.x;
        b.ty = b.y;
      } else if (pd < notice * (D.Charge || 0.5) || (mode === 'run' && b.t > 0.6)) {
        this.startCharge(b);
        if (events.charge) events.charge(b);
      }
    } else if (b.state === 'charge') {
      this.turn(b, toP, (SV.B().ChargeTurn || 2.2) * dt);
      this.step(area, b, D.ChargeSpeed || 400, dt);
      if (pd < (D.Radius || 26) + 22) {
        if (events.bite) events.bite(b, Math.round((D.Damage || 15) * this.danger()));
        this.backOff(b, toP + Math.PI);
      } else if (b.t > (D.ChargeSeconds || 2.2) || this.nearFire(area, b.x, b.y, 60)) this.backOff(b, b.angle + Math.PI * (0.7 + Math.random() * 0.6));
    } else if (b.state === 'back') {
      // Trots off a little, then turns to face you again (or calms down if you are gone).
      this.step(area, b, (D.ChargeSpeed || 400) * 0.35, dt);
      if (b.t > 1.6) {
        b.state = pd < notice ? 'alert' : 'graze';
        b.t = 0;
        b.wait = 1;
        b.tx = b.x;
        b.ty = b.y;
      }
    } else if (b.state === 'flee') {
      const away = this.edge(area, b);
      this.turn(b, away === null ? toP + Math.PI : away, 4 * dt);
      this.step(area, b, (D.ChargeSpeed || 400) * 0.8, dt);
      if (b.t > 4 && pd > notice * 1.4) {
        b.state = 'graze';
        b.tx = b.x;
        b.ty = b.y;
      }
    }
  },
  // It lowers its head and comes straight for you.
  startCharge(b) {
    const p = SV.run.player;
    b.state = 'charge';
    b.t = 0;
    b.angle = Math.atan2(p.y - b.y, p.x - b.x);
  },
  backOff(b, angle) {
    b.state = 'back';
    b.t = 0;
    b.angle = angle;
  },
  // Wolves: arrive at night, circle, lunge, leave at dawn.
  night(area, player, events) {
    const map = SV.Run.map();
    if (!map.Wolves || SV.run.tutorial) return;
    const run = SV.run;
    const night = this.isNight(run.hour);
    const key = run.day + (run.hour < 12 ? -1 : 0); // one roll per night (evening and the small hours)
    if (night && area.wolfNight !== key) {
      area.wolfNight = key;
      const lw = (area.lm || {}).wolves;
      if (Math.random() < Math.min(0.95, map.Wolves * this.danger() * (lw === undefined ? 1 : lw))) {
        const [lo, hi] = SV.B().WolfPack || [2, 3];
        const n = lo + Math.floor(Math.random() * (hi - lo + 1));
        const a = Math.random() * 6.28;
        for (let i = 0; i < n; i++) {
          const S = area.size;
          const x = SV.util.clamp(player.x + Math.cos(a + i * 0.3) * 900, 60, S - 60);
          const y = SV.util.clamp(player.y + Math.sin(a + i * 0.3) * 900, 60, S - 60);
          const w = { id: area.nextId++, type: 'wolf', x, y, state: 'prowl', hp: this.def('wolf').Hp || 2, t: 0, angle: a + Math.PI,
            slot: (i / n) * 6.28, lunge: this.lungeDelay(i), lastTx: x, lastTy: y };
          area.beasts.push(w);
          if (events.spawn) events.spawn(w);
        }
        if (events.howl) events.howl();
      }
    }
    if (!night) for (const b of area.beasts) if (b.type === 'wolf' && b.state !== 'flee') this.scatter(b);
  },
  lungeDelay(i) {
    const [lo, hi] = this.def('wolf').LungeAfter || [4, 8];
    return lo + Math.random() * (hi - lo) + (i || 0) * 2;
  },
  scatter(b) {
    b.state = 'flee';
    b.t = 0;
  },
  pack(area, b, D, dt, player, events) {
    const pd = SV.util.dist(b.x, b.y, player.x, player.y);
    const toP = Math.atan2(player.y - b.y, player.x - b.x);
    // In the fire's light the wolves hold back at the edge of it.
    const safe = this.nearFire(area, player.x, player.y, 20);
    if (b.state === 'prowl') {
      b.slot += dt * 0.35;
      let r = D.Circle || 250;
      let cx = player.x;
      let cy = player.y;
      if (safe) {
        cx = area.cx;
        cy = area.cy;
        r = (SV.B().FireRadius || 230) + (D.FireKeepOff || 140);
      }
      const tx = cx + Math.cos(b.slot) * r;
      const ty = cy + Math.sin(b.slot) * r;
      const dd = SV.util.dist(b.x, b.y, tx, ty);
      if (dd > 6) {
        this.turn(b, Math.atan2(ty - b.y, tx - b.x), 6 * dt);
        this.step(area, b, Math.min(dd / dt, dd > 300 ? D.RunSpeed || 380 : D.Speed * 1.6 || 150), dt);
      } else b.angle = toP;
      b.moving = dd > 6;
      b.lunge -= dt;
      if (b.lunge <= 0 && !safe && pd < r * 1.5 && !area.beasts.some((o) => o.type === 'wolf' && o.state === 'lunge')) {
        b.state = 'lunge';
        b.t = 0;
        if (events.lunge) events.lunge(b);
      }
    } else if (b.state === 'lunge') {
      this.turn(b, toP, 5 * dt);
      this.step(area, b, D.RunSpeed || 380, dt);
      if (pd < (D.Radius || 22) + 20) {
        if (events.bite) events.bite(b, Math.round((D.Damage || 10) * this.danger()));
        b.state = 'prowl';
        b.lunge = this.lungeDelay(0);
      } else if (b.t > 2 || safe) {
        b.state = 'prowl';
        b.lunge = this.lungeDelay(0) * 0.5;
      }
    } else if (b.state === 'flee') {
      // Off and away: gone once out of the area.
      const S = area.size;
      const out = Math.atan2(b.y - S / 2, b.x - S / 2);
      this.turn(b, pd < 400 ? Math.atan2(b.y - player.y, b.x - player.x) : out, 4 * dt);
      [b.x, b.y] = [b.x + Math.cos(b.angle) * (D.RunSpeed || 380) * dt, b.y + Math.sin(b.angle) * (D.RunSpeed || 380) * dt];
      if (b.x < -40 || b.y < -40 || b.x > S + 40 || b.y > S + 40 || b.t > 12) b.gone = true;
    }
  },
  // A shot hits for dmg. Returns 'dead' or 'hurt'.
  hit(area, b, dmg) {
    const D = this.def(b.type);
    b.hp -= dmg;
    if (b.hp <= 0) {
      this.kill(area, b, b.x, b.y);
      if (D.Kind === 'pack') {
        for (const o of area.beasts) if (o.type === 'wolf') this.scatter(o);
      }
      return 'dead';
    }
    if (D.Kind === 'pack') {
      for (const o of area.beasts) if (o.type === 'wolf') this.scatter(o);
    } else if (D.Kind === 'charger') {
      if (b.hp <= (D.FleeBelowHp || 0)) this.scatter(b);
      else this.startCharge(b);
    } else this.scatter(b);
    return 'hurt';
  },
  kill(area, b, x, y) {
    const D = this.def(b.type);
    const i = area.beasts.indexOf(b);
    if (i >= 0) area.beasts.splice(i, 1);
    if (D.Kind !== 'pack' && b.type !== 'bear') area.beastRespawns.push({ type: b.type, at: SV.now() + (SV.B().BeastRespawnHours || 40) });
    const ob = { id: area.nextId++, t: 'carcass', beast: b.type, x: Math.round(x), y: Math.round(y), r: 30, a: b.angle, meat: D.DropQty || 0 };
    area.objs.push(ob);
    return ob;
  },
  respawn(area, now, events) {
    if (!area.beastRespawns || !area.beastRespawns.length) return;
    const due = area.beastRespawns.filter((r) => now >= r.at);
    if (!due.length) return;
    area.beastRespawns = area.beastRespawns.filter((r) => now < r.at);
    for (const r of due) {
      const b = this.make(area, r.type);
      area.beasts.push(b);
      if (events && events.spawn) events.spawn(b);
    }
  },
  // Sleeping or resting: the animals wander off to new spots, and wolves may come into a dark camp.
  // Returns {bitten} (health lost).
  offline(area, hours, fireLitAtEnd) {
    const res = { bitten: 0 };
    if (!area.beasts) return res;
    this.respawn(area, SV.now());
    area.beasts = area.beasts.filter((b) => b.type !== 'wolf');
    for (const b of area.beasts) {
      [b.x, b.y] = SV.Deer.openSpot(area);
      b.tx = b.x;
      b.ty = b.y;
      b.state = 'graze';
    }
    const map = SV.Run.map();
    const B = SV.B();
    if (!map.Wolves || fireLitAtEnd) return res;
    // Night hours slept without a fire.
    let nightHours = 0;
    for (let h = 0; h < hours; h++) if (this.isNight((SV.run.hour - hours + h + 48) % 24)) nightHours++;
    if (!nightHours) return res;
    const p = Math.min(0.9, (B.WolfCampChance || 0.35) * map.Wolves * 2 * this.danger() * Math.min(1, nightHours / 6));
    if (Math.random() < p) {
      res.bitten = Math.round((B.WolfCampBite || 18) * this.danger() * (area.shelter ? 0.6 : 1));
      SV.run.player.health = Math.max(1, SV.run.player.health - res.bitten);
      SV.run.player.hurtBy = 'wolf';
    }
    return res;
  },
};

};
gdjs.MenuCode.userFunc0x1bf1398 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: deer (stalking, wounding, blood trails, butchering) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Deer graze in the open and notice you from far away. If one lifts its head (alert), stand still
// or sneak away and it calms down; come closer and it bolts. A deer takes two good hits: a wounded
// deer runs, leaves a blood trail and soon beds down, so you can follow the blood to finish it.
// A dead deer is a carcass to butcher with a knife (meat and a hide).
// Traps for deer (area.traps with kind 'deer' or 'pit'): a deer snare catches a deer that walks or runs
// into it and holds it alive until you finish it with a knife (it may break free, so check it often);
// a spike pit kills, but only a running deer falls in (drive one across it), seldom a grazing one.
SV.Deer = {
  def() {
    return SV.data.animals.deer || {};
  },
  // Deer for an area (also for areas from older saves that had none).
  populate(area, R) {
    area.deer = [];
    area.blood = area.blood || [];
    const map = SV.Run.map();
    const h = (area.hint || '').toLowerCase();
    const lm = area.lm || {};
    let n = (map.Deer || 0) * (SV.Run.difficulty().Animals || 1) * (h.includes('meadow') ? 1.5 : 1) * (lm.deer === undefined ? 1 : lm.deer);
    n = Math.round(n);
    for (let i = 0; i < n; i++) area.deer.push(this.newDeer(area, R));
  },
  newDeer(area, R) {
    const rnd = R ? R.next : Math.random;
    const [x, y] = this.openSpot(area, rnd);
    const D = this.def();
    return { id: area.nextId++, x, y, tx: x, ty: y, state: 'graze', wait: rnd() * 4, angle: rnd() * 6.28, hp: D.Hp || 2,
      t: 0, lastTx: x, lastTy: y, lastBx: x, lastBy: y };
  },
  // A spot in the open, well away from camp.
  openSpot(area, rnd) {
    rnd = rnd || Math.random;
    const S = area.size;
    for (let i = 0; i < 60; i++) {
      const x = 120 + rnd() * (S - 240);
      const y = 120 + rnd() * (S - 240);
      if (SV.util.dist(x, y, area.cx, area.cy) < 520) continue;
      if (SV.World.inWater(area, x, y)) continue;
      if (area.objs.some((o) => o.solid && SV.util.dist(x, y, o.x, o.y) < 70)) continue;
      return [Math.round(x), Math.round(y)];
    }
    return [120, 120];
  },
  noticeRange(mode) {
    const D = this.def();
    const base = (D.Notice || {})[mode] || 390;
    return Math.max(100, base - SV.Run.level('hunting') * (D.NoticePerHuntLevel || 3)) * SV.Weather.noticeMul() * SV.Run.dif('NoticeMul');
  },
  // Real-time update. events: {flee(d), bed(d), blood()}
  update(area, dt, player, mode, events) {
    if (!area.deer) return;
    const D = this.def();
    const sp = SV.B().TrackSpacing || 58;
    const now = SV.now();
    this.struggle(area, SV.Run.hoursFor(dt), events);
    for (const d of area.deer.slice()) {
      const pd = SV.util.dist(d.x, d.y, player.x, player.y);
      const notice = this.noticeRange(mode);
      d.t += dt;
      if (d.state === 'graze') {
        if (pd < notice) {
          d.state = 'alert';
          d.t = 0;
        } else this.wander(area, d, dt, D.Speed || 55);
      } else if (d.state === 'alert') {
        d.angle = Math.atan2(player.y - d.y, player.x - d.x);
        // Too close, or moving fast: it bolts. Standing still or sneaking further off calms it.
        if (pd < notice * 0.6 || mode === 'run') {
          this.bolt(d, events);
          // It spins round and bolts straight away from you (so you can drive it, e.g. over a pit).
          d.angle = Math.atan2(d.y - player.y, d.x - player.x) + (Math.random() - 0.5) * 0.5;
        }
        else if (pd > notice || (mode === 'sneak' && d.t > (D.CalmSeconds || 2.5))) {
          d.state = 'graze';
          d.wait = 2;
          d.t = 0;
        }
      } else if (d.state === 'flee' || d.state === 'wounded') {
        const wounded = d.state === 'wounded';
        const fast = d.t < (wounded ? 2.5 : D.FleeSeconds || 4);
        const speed = fast ? D.FleeSpeed || 520 : wounded ? D.WoundedSpeed || 150 : D.Speed * 2 || 110;
        if (fast || pd < notice * 0.7) {
          let away = Math.atan2(d.y - player.y, d.x - player.x);
          // Keep off the edge: steer along it.
          const S = area.size;
          if (d.x < 150 || d.x > S - 150 || d.y < 150 || d.y > S - 150) away = Math.atan2(S / 2 - d.y, S / 2 - d.x) + (Math.random() - 0.5);
          d.angle += SV.util.clamp(away - d.angle - Math.round((away - d.angle) / 6.283) * 6.283, -4 * dt, 4 * dt);
          [d.x, d.y] = SV.World.collide(area, d.x + Math.cos(d.angle) * speed * dt, d.y + Math.sin(d.angle) * speed * dt, 22);
        } else if (!wounded && pd > notice * 1.4) {
          d.state = 'graze';
          d.wait = 3;
          d.tx = d.x;
          d.ty = d.y;
        } else if (wounded) {
          [d.x, d.y] = SV.World.collide(area, d.x + Math.cos(d.angle) * speed * dt, d.y + Math.sin(d.angle) * speed * dt, 22);
        }
        if (wounded && d.t > (D.BedAfter || 9) && pd > notice * 0.5) {
          d.state = 'bedded';
          d.t = 0;
          if (events.bed) events.bed(d);
        }
      } else if (d.state === 'bedded') {
        // Lying down, weak: it only gets up when you come close without sneaking.
        if (pd < notice * (mode === 'sneak' ? 0.3 : 0.55)) {
          d.state = 'wounded';
          d.t = 1.5;
        }
      }
      if (SV.util.dist(d.x, d.y, d.lastTx, d.lastTy) >= sp * 1.3) {
        area.tracks.push({ x: Math.round(d.x), y: Math.round(d.y), a: Math.round(d.angle * 100) / 100, t: now, k: 'd' });
        d.lastTx = d.x;
        d.lastTy = d.y;
      }
      if (this.checkTraps(area, d, events)) continue;
      if (d.hp < (D.Hp || 2) && SV.util.dist(d.x, d.y, d.lastBx, d.lastBy) >= 34) {
        area.blood.push({ x: Math.round(d.x + (Math.random() - 0.5) * 14), y: Math.round(d.y + (Math.random() - 0.5) * 14), t: now });
        if (area.blood.length > 160) area.blood.shift();
        d.lastBx = d.x;
        d.lastBy = d.y;
      }
    }
    this.respawn(area, now);
  },
  wander(area, d, dt, speed) {
    if (d.wait > 0) {
      d.wait -= dt;
      return;
    }
    const dx = d.tx - d.x;
    const dy = d.ty - d.y;
    const dd = Math.hypot(dx, dy);
    if (dd < 8) {
      d.wait = 3 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      const r = 80 + Math.random() * 160;
      const S = area.size;
      d.tx = SV.util.clamp(d.x + Math.cos(a) * r, 140, S - 140);
      d.ty = SV.util.clamp(d.y + Math.sin(a) * r, 140, S - 140);
      if (SV.util.dist(d.tx, d.ty, area.cx, area.cy) < 450) {
        d.tx = d.x;
        d.ty = d.y;
      }
      return;
    }
    d.angle = Math.atan2(dy, dx);
    [d.x, d.y] = SV.World.collide(area, d.x + (dx / dd) * Math.min(dd, speed * dt), d.y + (dy / dd) * Math.min(dd, speed * dt), 22);
  },
  // Deer trap chances (a snare holds; a pit takes running deer).
  snareChance() {
    const B = SV.B();
    return SV.util.clamp((B.DeerSnareBase || 0.45) + SV.Run.level('trapping') * (B.DeerSnarePerLevel || 0.015) + SV.Run.perk('SnareBonus', 0), 0, 0.92);
  },
  // Each trap is tried once per pass (d.tried holds the trap it is standing in). Returns true when the
  // deer was taken out of the area.
  checkTraps(area, d, events) {
    const B = SV.B();
    if (d.state === 'bedded') return false;
    for (const trap of area.traps) {
      if (!trap.kind || trap.state !== 'set') continue;
      const r = trap.kind === 'pit' ? B.PitRadius || 40 : B.DeerSnareRadius || 34;
      if (SV.util.dist(d.x, d.y, trap.x, trap.y) > r) {
        if (d.tried === trap.id) d.tried = null;
        continue;
      }
      if (d.tried === trap.id) continue;
      d.tried = trap.id;
      const running = d.state === 'flee' || d.state === 'wounded';
      if (trap.kind === 'pit') {
        if (Math.random() >= (running ? B.PitRunCatch || 0.9 : d.state === 'graze' ? B.PitWalkCatch || 0.15 : 0)) continue;
        this.take(area, d);
        this.carcass(area, trap.x, trap.y, d.angle);
        trap.state = 'sprung'; // the stakes are broken: reset with sticks
        trap.t = SV.now();
        if (events && events.pit) events.pit(trap, d);
        return true;
      }
      if (Math.random() < this.snareChance()) {
        this.take(area, d);
        trap.state = 'caught';
        trap.t = SV.now();
        if (events && events.snared) events.snared(trap, d);
        return true;
      }
      trap.state = 'sprung';
      this.bolt(d, events);
      if (events && events.sprung) events.sprung(trap, d);
      return false;
    }
    return false;
  },
  // A deer leaves the area for good (caught): a new one comes after a while.
  take(area, d) {
    const i = area.deer.indexOf(d);
    if (i >= 0) area.deer.splice(i, 1);
    area.deerRespawns = area.deerRespawns || [];
    area.deerRespawns.push(SV.now() + (SV.B().DeerRespawnHours || 30));
  },
  carcass(area, x, y, a) {
    const ob = { id: area.nextId++, t: 'carcass', x: Math.round(x), y: Math.round(y), r: 30, a: a || 0, meat: this.def().DropQty || 3 };
    area.objs.push(ob);
    return ob;
  },
  // A snared deer fights the snare: over the hours it may tear free (it runs off).
  struggle(area, hours, events) {
    if (hours <= 0) return [];
    const p = 1 - Math.pow(1 - (SV.B().DeerEscapePerHour || 0.12), hours);
    const out = [];
    for (const trap of area.traps) {
      if (trap.kind !== 'deer' || trap.state !== 'caught' || Math.random() >= p) continue;
      trap.state = 'sprung';
      trap.escaped = true;
      const d = this.newDeer(area);
      d.x = trap.x;
      d.y = trap.y;
      d.state = 'flee';
      d.t = 0;
      d.tried = trap.id;
      area.deer.push(d);
      area.deerRespawns = (area.deerRespawns || []).slice(1); // it is the same deer
      if (this.onSpawn) this.onSpawn(d);
      out.push(trap);
      if (events && events.escaped) events.escaped(trap, d);
    }
    return out;
  },
  bolt(d, events) {
    d.state = d.hp < (this.def().Hp || 2) ? 'wounded' : 'flee';
    d.t = 0;
    if (events && events.flee) events.flee(d);
  },
  // A hit for dmg points. Returns 'dead', 'wounded' or null.
  hit(area, d, dmg) {
    d.hp -= dmg;
    if (d.hp <= 0) {
      area.deer.splice(area.deer.indexOf(d), 1);
      area.deerRespawns = area.deerRespawns || [];
      area.deerRespawns.push(SV.now() + (SV.B().DeerRespawnHours || 30));
      const D = this.def();
      area.objs.push({ id: area.nextId++, t: 'carcass', x: Math.round(d.x), y: Math.round(d.y), r: 30, a: d.angle, meat: D.DropQty || 3 });
      return 'dead';
    }
    d.state = 'wounded';
    d.t = 0;
    d.lastBx = d.x - 999;
    return 'wounded';
  },
  respawn(area, now) {
    if (!area.deerRespawns || !area.deerRespawns.length) return null;
    const due = area.deerRespawns.filter((t) => now >= t);
    if (!due.length) return null;
    area.deerRespawns = area.deerRespawns.filter((t) => now < t);
    const made = due.map(() => this.newDeer(area));
    area.deer.push(...made);
    if (this.onSpawn) for (const d of made) this.onSpawn(d);
    return made;
  },
  // Time passing away from the area (sleep, rest): deer move on to new grazing spots.
  // Returns what happened in the deer traps: {snared, pits, escaped}.
  offline(area, hours) {
    const res = { snared: 0, pits: 0, escaped: 0 };
    if (!area.deer) return res;
    this.respawn(area, SV.now());
    const B = SV.B();
    res.escaped = this.struggle(area, hours).length;
    for (const trap of area.traps) {
      if (!trap.kind || trap.state !== 'set' || !area.deer.length) continue;
      const near = area.tracks.filter((k) => k.k === 'd' && SV.util.dist(k.x, k.y, trap.x, trap.y) < 90).length;
      const pit = trap.kind === 'pit';
      const pHour = pit ? Math.min(0.12, near * (B.PitOfflinePerTrack || 0.012)) : Math.min(0.35, near * (B.DeerSnareOfflinePerTrack || 0.03));
      if (Math.random() >= 1 - Math.pow(1 - pHour, hours)) continue;
      const d = area.deer[Math.floor(Math.random() * area.deer.length)];
      if (pit) {
        this.take(area, d);
        this.carcass(area, trap.x, trap.y, 0);
        trap.state = 'sprung';
        res.pits++;
      } else if (Math.random() < this.snareChance()) {
        this.take(area, d);
        trap.state = 'caught';
        trap.t = SV.now();
        // It may already have fought free again by the time you wake.
        if (Math.random() < 1 - Math.pow(1 - (B.DeerEscapePerHour || 0.12), hours * Math.random())) {
          trap.state = 'sprung';
          trap.escaped = true;
          res.escaped++;
        } else res.snared++;
      } else trap.state = 'sprung';
    }
    for (const d of area.deer) {
      if (hours < 0.5 && d.state === 'bedded') continue;
      [d.x, d.y] = this.openSpot(area);
      d.tx = d.x;
      d.ty = d.y;
      d.lastTx = d.x;
      d.lastTy = d.y;
      d.state = 'graze';
      if (d.hp < (this.def().Hp || 2) && hours >= 6) d.hp = this.def().Hp || 2; // the wound closed
    }
    const life = SV.B().TrackLifeHours || 10;
    area.blood = (area.blood || []).filter((b) => SV.now() - b.t < life);
    return res;
  },
};

};
gdjs.MenuCode.userFunc0x14c1d70 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: the body (calories, water, body heat, energy, health, sickness) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// tick() moves the stats on by some in-game hours. The Area scene calls it every frame with the
// hours that passed and what the player is doing; sleeping, resting and travel call it in steps.
SV.Body = {
  // How warm it feels here (°C): air, plus a lit fire close by, plus the shelter when in camp, minus
  // wet clothes (rain, wading: see SV.Weather).
  feltTemp(area, x, y) {
    const B = SV.B();
    let t = SV.Run.airTemp();
    if (area && area.fire.lit && SV.util.dist(x, y, area.cx, area.cy) < (B.FireRadius || 230)) t += B.FireWarmth || 14;
    if (area && area.shelter && SV.World.inCamp(area, x, y)) t += B.ShelterWarmth || 7;
    t -= SV.Weather.chill(SV.run.player);
    t += this.furWarmth();
    return t;
  },
  // Fur clothes in the bag are worn: each kind counts once (a hood and a cloak).
  furWarmth() {
    let w = 0;
    for (const id of Object.keys(SV.run.inv)) if (SV.run.inv[id] > 0 && SV.item(id).Warmth) w += SV.item(id).Warmth;
    return w;
  },
  // An animal's bite or charge.
  wound(n, by) {
    const p = SV.run.player;
    p.health = Math.max(0, p.health - n);
    p.hurtBy = by;
    p.hurtAt = SV.now();
  },
  // act: {kcal, water, energy} extra costs already summed for this step; temp: felt temperature
  tick(hours, act, temp) {
    const B = SV.B();
    const p = SV.run.player;
    const drain = SV.Run.difficulty().Drain || 1;
    act = act || {};
    const before = { kcal: p.kcal, water: p.water, heat: p.heat, energy: p.energy };
    p.kcal -= ((B.KcalPerHour || 85) * hours + (act.kcal || 0)) * drain;
    // Hot maps (the island) make you thirsty faster.
    p.water -= ((B.WaterPerHour || 3.2) * hours + (act.water || 0)) * drain * (SV.Run.map().ThirstMul || 1);
    if (p.sick > 0) {
      // A medic shakes sickness off faster (perk SickMul < 1).
      const mild = SV.Run.perk('SickMul', 1);
      p.water -= (B.SickWaterPerHour || 3) * hours * mild;
      p.sick = Math.max(0, p.sick - hours / mild);
    }
    if (act.sleep) p.energy += (B.SleepEnergyPerHour || 11) * hours;
    else if (act.rest) p.energy += (B.RestEnergyPerHour || 8) * hours;
    else p.energy -= ((B.EnergyPerHour || 4.5) * hours + (act.energy || 0)) * drain;
    const comfort = B.ComfortTemp || 16;
    if (temp < comfort) p.heat -= (comfort - temp) * (B.HeatLossPerDegreeHour || 0.9) * hours * drain;
    else p.heat += (B.HeatGainPerHour || 14) * hours * Math.min(1, 0.3 + (temp - comfort) / 6);
    p.kcal = SV.util.clamp(p.kcal, 0, B.MaxKcal || 3000);
    p.water = SV.util.clamp(p.water, 0, 100);
    p.heat = SV.util.clamp(p.heat, 0, 100);
    p.energy = SV.util.clamp(p.energy, 0, 100);
    // Health: hurt by anything at its limit, healed slowly when everything is fine.
    let hurt = 0;
    if (p.kcal <= 0) hurt += 0.5;
    if (p.water <= 0) hurt += 1;
    if (p.heat <= 15) hurt += p.heat <= 5 ? 1.5 : 0.7;
    if (p.energy <= 0) hurt += 0.4;
    let dh = -hurt * (B.HealthLossPerHour || 6) * hours;
    if (p.sick > 0) dh -= (B.SickHealthPerHour || 2) * hours * SV.Run.perk('SickMul', 1);
    if (!hurt && p.sick <= 0 && p.kcal > 300 && p.water > 25 && p.heat > 40) {
      dh += (B.HealthRegenPerHour || 1.5) * hours * (act.sleep ? 2 : 1) * SV.Run.perk('HealMul', 1);
    }
    p.health = SV.util.clamp(p.health + dh, 0, 100);
    // Warnings when a stat crosses a line.
    const warn = [];
    const crossed = (k, line) => before[k] > line && p[k] <= line;
    if (crossed('kcal', 500)) warn.push('You are getting very hungry.');
    if (crossed('kcal', 0)) warn.push('You are starving.');
    if (crossed('water', 25)) warn.push('You are thirsty.');
    if (crossed('water', 0)) warn.push('You are dehydrated!');
    if (crossed('heat', 35)) warn.push('You are getting cold. Find a fire or shelter.');
    if (crossed('heat', 15)) warn.push('Hypothermia is setting in!');
    if (crossed('energy', 20)) warn.push('You are exhausted. Rest or sleep soon.');
    return warn;
  },
  dead() {
    return SV.run.player.health <= 0;
  },
  // Shivering, exhaustion and wounds make the hands shaky: a wider aiming cone.
  shake() {
    const p = SV.run.player;
    let s = 1;
    if (p.heat < 35) s += 0.6;
    if (p.energy < 25) s += 0.4;
    if (p.sick > 0) s += 0.3;
    return s;
  },
  // Walking speed factor: tired and overloaded players are slow.
  speedFactor() {
    const B = SV.B();
    const p = SV.run.player;
    let f = 1;
    if (p.energy < 20) f *= B.SlowWhenTired || 0.7;
    if (SV.Run.weight() > SV.Run.carryLimit()) f *= B.CarryOverSlow || 0.6;
    return f;
  },
  eat(id) {
    const it = SV.item(id);
    const p = SV.run.player;
    const msgs = [];
    if (!it.Kcal || !SV.Run.count(id)) return msgs;
    SV.Run.remove(id);
    p.kcal = Math.min(SV.B().MaxKcal || 3000, p.kcal + it.Kcal);
    SV.run.stats.eaten += it.Kcal;
    msgs.push('+' + it.Kcal + ' kcal');
    if (it.Water) {
      p.water = Math.min(100, p.water + it.Water);
      msgs.push('+' + it.Water + '% water');
    }
    if (it.Energy) {
      p.energy = Math.min(100, p.energy + it.Energy);
      msgs.push('+' + it.Energy + ' energy');
    }
    if (it.Poison) {
      p.sick = Math.max(p.sick, it.Poison);
      p.health = Math.max(1, p.health - (it.Poison >= 5 ? 12 : 6));
      msgs.push('Your stomach cramps. The ' + it.Name.toLowerCase() + ' ' + (it.Name.endsWith('s') ? 'were' : 'was') + ' poisonous!');
    } else if (it.Raw && Math.random() < it.Raw * SV.Run.dif('SickMul') * SV.Run.perk('SickMul', 1)) {
      p.sick = Math.max(p.sick, 4);
      msgs.push('The raw meat makes you sick.');
    }
    return msgs;
  },
  // A bandage (or anything with Heal): health back, more for a medic and with Medicine levels.
  heal(id) {
    const it = SV.item(id);
    const p = SV.run.player;
    if (!it.Heal || !SV.Run.count(id)) return '';
    SV.Run.remove(id);
    const n = Math.round(it.Heal * SV.Run.perk('HealMul', 1) * (1 + SV.Run.level('medicine') * 0.02));
    p.health = Math.min(100, p.health + n);
    return 'You bind your wounds. Health +' + n;
  },
  drink(amount, unsafeChance) {
    const p = SV.run.player;
    p.water = Math.min(100, p.water + amount);
    if (unsafeChance && Math.random() < unsafeChance * SV.Run.dif('SickMul') * SV.Run.perk('SickMul', 1)) {
      p.sick = Math.max(p.sick, 5);
      return 'The water tasted off... you feel sick.';
    }
    return '';
  },
};

};
gdjs.MenuCode.userFunc0x1584a10 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: weather (clear, cloudy, rain, storm, fog), wet clothes, rain on the fire =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// The weather belongs to the run (it follows you between areas) and changes every few hours along
// the chain in Weather.Kinds[].Next. The next kind is chosen in advance, so the sky can warn you an
// hour before rain, a storm or fog. Rain soaks you unless you are under the lean-to (in camp) or a
// tree; wet clothes chill you (Weather.WetChill °C when soaked) and dry slowly, fast by a fire.
// Rain makes the fire burn faster; a storm can put out a fire that has no lean-to beside it.
SV.Weather = {
  W() {
    return SV.data.weather || {};
  },
  state() {
    const run = SV.run;
    if (!run.weather) {
      const start = this.W().Start || 'clear';
      run.weather = { kind: start, until: SV.now() + this.span(start), next: this.pickNext(start), warned: false };
    }
    return run.weather;
  },
  def(kind) {
    return (this.W().Kinds || {})[kind || this.state().kind] || { Name: 'Clear', Temp: 0, Rain: 0 };
  },
  span(kind) {
    const h = this.def(kind).Hours || [3, 6];
    return h[0] + Math.random() * (h[1] - h[0]);
  },
  pickNext(kind) {
    // Harder difficulties bring more rain, storms and fog.
    const bad = SV.run ? SV.Run.dif('WeatherBad') : 1;
    const next = Object.assign({}, this.def(kind).Next || { clear: 1 });
    for (const k of ['rain', 'storm', 'fog']) if (next[k]) next[k] *= bad;
    // Some maps lean one way: the swamp has more rain and fog (Maps[].WeatherMul).
    const mapMul = (SV.run && SV.Run.map().WeatherMul) || {};
    for (const [k, m] of Object.entries(mapMul)) if (next[k]) next[k] *= m;
    const total = Object.values(next).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [k, w] of Object.entries(next)) {
      r -= w;
      if (r <= 0) return k;
    }
    return Object.keys(next)[0];
  },
  kind() {
    return this.state().kind;
  },
  name() {
    if (this.snowing()) return this.rain() >= 2 ? 'Blizzard' : 'Snow';
    return this.def().Name || this.kind();
  },
  // On a snowy map (the mountain) rain falls as snow: it soaks you less, and fills bottles with snow
  // that must be melted at the fire.
  snowing() {
    return this.raining() && !!(SV.run && SV.Run.map().Snow);
  },
  // A weather message, with the snowy version where there is one (Weather.Warn/Begins "snow", "blizzard").
  text(table, kind) {
    const W = this.W();
    if (SV.run && SV.Run.map().Snow) {
      const k = kind === 'rain' ? 'snow' : kind === 'storm' ? 'blizzard' : null;
      if (k && (W[table] || {})[k]) return W[table][k];
    }
    return (W[table] || {})[kind];
  },
  rain() {
    return this.def().Rain || 0; // 0 dry, 1 rain, 2 storm
  },
  raining() {
    return this.rain() > 0;
  },
  fog() {
    return !!this.def().Fog;
  },
  tempOffset() {
    return SV.run ? this.def().Temp || 0 : 0;
  },
  // Rain and fog hide your noise and shape: animals notice you later.
  noticeMul() {
    return (this.W().Notice || {})[this.kind()] || 1;
  },
  // Messages for the scene (warnings and changes), drained by the Area scene.
  pending: [],
  drain() {
    const m = this.pending;
    this.pending = [];
    return m;
  },
  // Game time passes (called from SV.Run.advance).
  advance() {
    if (!SV.run || !SV.data || !SV.data.weather) return;
    const W = this.W();
    const s = this.state();
    const now = SV.now();
    if (!s.warned && s.next !== s.kind && this.text('Warn', s.next) && now >= s.until - (W.WarnHours || 1)) {
      s.warned = true;
      this.pending.push([this.text('Warn', s.next), SV.C.accent]);
    }
    let guard = 0;
    while (now >= s.until && guard++ < 50) {
      const was = s.kind;
      s.kind = s.next;
      s.until += this.span(s.kind);
      s.next = this.pickNext(s.kind);
      s.warned = false;
      if (s.kind !== was && this.text('Begins', s.kind)) this.pending.push([this.text('Begins', s.kind), this.raining() ? SV.C.water : SV.C.text]);
    }
  },
  // How much rain reaches you here: 0 under the lean-to in camp, less under a tree.
  cover(area, x, y) {
    if (!area) return 1;
    if (area.shelter && SV.World.inCamp(area, x, y)) return 0;
    for (const o of area.objs) {
      if (o.t === 'tree' && SV.util.dist(x, y, o.x, o.y) < 46 * (o.size || 1)) return this.W().TreeCover || 0.35;
    }
    return 1;
  },
  underCover(area, x, y) {
    return this.cover(area, x, y) < 1;
  },
  // Clothes get wet in rain and in the creek, and dry out otherwise (fast next to a lit fire).
  wetTick(hours, area, p) {
    const W = this.W();
    const B = SV.B();
    p.wet = p.wet || 0;
    const wading = area && SV.World.inWater(area, p.x, p.y);
    const rain = this.rain() * (area ? this.cover(area, p.x, p.y) : 1);
    if (wading) p.wet += (W.WetPerHourWading || 400) * hours;
    if (rain > 0) p.wet += (W.WetPerHourRain || 55) * rain * hours * (this.snowing() ? W.SnowWet || 0.4 : 1);
    else if (!wading) {
      let dry = (W.DryPerHour || 12) * (this.fog() ? 0.5 : 1);
      if (area && area.fire.lit && SV.util.dist(p.x, p.y, area.cx, area.cy) < (B.FireRadius || 230)) dry += W.DryFirePerHour || 70;
      p.wet -= dry * hours;
    }
    p.wet = SV.util.clamp(p.wet, 0, 100);
  },
  // °C that wet clothes take off how warm it feels.
  chill(p) {
    return ((p && p.wet) || 0) / 100 * (this.W().WetChill || 9);
  },
  fireBurnMul(area) {
    const W = this.W();
    const r = this.rain();
    if (!r) return 1;
    const m = r >= 2 ? W.FireStormBurn || 2.5 : W.FireRainBurn || 1.5;
    return area && area.shelter ? 1 + (m - 1) * 0.5 : m; // the lean-to keeps some rain off
  },
  // A storm can drown a fire with no lean-to beside it.
  stormPutsOut(area, hours) {
    return this.rain() >= 2 && !(area && area.shelter) && Math.random() < (this.W().StormOutPerHour || 0.6) * hours;
  },
  // Matches and the bow drill struggle in the rain without the lean-to.
  wetFire(area) {
    return this.raining() && !(area && area.shelter);
  },
};

};
gdjs.MenuCode.userFunc0x1b9b250 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: sound (effects, ambient loops, music) and the sound settings =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Names -> files come from the global variable "Audio" (data/audio.json, made by tools/audio/build_sounds.py
// from CC0 and public-domain recordings). Effects: SV.Audio.play(name) or playAt(name, x, y) (quieter
// further from the player). Ambient loops run on their own channels and fade with distance and weather
// (SV.Audio.ambience, called by the Area scene). Settings: Sound and Music on/off, kept in survive.settings.
SV.Audio = {
  KEY: 'survive.settings',
  CH: { weather: 2, water: 3, fire: 4, birds: 5 },
  last: {},
  loops: {},
  settings() {
    if (!this.cfg) {
      let d = null;
      try {
        d = JSON.parse(SV.Store.get(this.KEY) || 'null');
      } catch (e) {
        d = null;
      }
      this.cfg = Object.assign({ sound: true, music: true }, d || {});
    }
    return this.cfg;
  },
  toggle(key) {
    const s = this.settings();
    s[key] = !s[key];
    SV.Store.set(this.KEY, JSON.stringify(s));
    if (key === 'sound' && !s.sound) this.stopLoops();
    if (key === 'music') {
      const want = this.musicName;
      this.musicFile = null;
      if (s.music && want) this.music(want);
      else this.stopMusic();
    }
    return s[key];
  },
  table() {
    if (!this.data) {
      const gv = this.scene() && this.scene().getGame().getVariables();
      this.data = gv && gv.has('Audio') ? gv.get('Audio').toJSObject() : { Sfx: {}, Loops: {}, Music: {} };
    }
    return this.data;
  },
  scene() {
    return SV.game && SV.game.scene;
  },
  // A new scene: the loops and music start again from nothing.
  sceneStarted() {
    this.loops = {};
    this.musicFile = null;
    this.data = null;
  },
  play(name, vol, pitch) {
    const sc = this.scene();
    const file = (this.table().Sfx || {})[name];
    if (!sc || !file || !this.settings().sound) return;
    const now = Date.now();
    if (this.last[name] && now - this.last[name] < 60) return; // the same sound twice at once
    this.last[name] = now;
    this.count = (this.count || 0) + 1;
    try {
      gdjs.evtTools.sound.playSound(sc, file, false, SV.util.clamp(vol === undefined ? 1 : vol, 0, 1) * 100, pitch || 1);
    } catch (e) {
      // no audio here
    }
  },
  // Quieter with distance from the player; silent past `range`.
  playAt(name, x, y, vol, range) {
    const p = SV.run && SV.run.player;
    if (!p) return this.play(name, vol);
    const d = SV.util.dist(x, y, p.x, p.y);
    const r = range || 1100;
    if (d > r) return;
    this.play(name, (vol === undefined ? 1 : vol) * (1 - 0.8 * (d / r)), 0.95 + Math.random() * 0.1);
  },
  // An ambient loop on its channel at a volume 0..1 (0 stops it after a while).
  loop(channel, name, vol) {
    const sc = this.scene();
    if (!sc) return;
    const file = name && (this.table().Loops || {})[name];
    const st = this.loops[channel] || (this.loops[channel] = { file: null, vol: 0 });
    const v = this.settings().sound && file ? SV.util.clamp(vol, 0, 1) : 0;
    try {
      if (v > 0.01 && st.file !== file) {
        gdjs.evtTools.sound.playSoundOnChannel(sc, file, channel, true, v * 100, 1);
        st.file = file;
        st.vol = v;
      } else if (st.file && Math.abs(st.vol - v) > 0.02) {
        // ease towards the new volume (no jumps as you walk)
        st.vol += SV.util.clamp(v - st.vol, -0.08, 0.08);
        if (st.vol <= 0.01) {
          gdjs.evtTools.sound.stopSoundOnChannel(sc, channel);
          st.file = null;
          st.vol = 0;
        } else gdjs.evtTools.sound.setSoundOnChannelVolume(sc, channel, st.vol * 100);
      }
    } catch (e) {
      // ignore
    }
  },
  stopLoops() {
    const sc = this.scene();
    for (const ch of Object.keys(this.loops)) {
      try {
        if (sc) gdjs.evtTools.sound.stopSoundOnChannel(sc, Number(ch));
      } catch (e) {
        // ignore
      }
    }
    this.loops = {};
  },
  music(name, vol) {
    this.musicName = name;
    const sc = this.scene();
    const file = name && (this.table().Music || {})[name];
    if (!sc) return;
    if (!file || !this.settings().music) {
      this.stopMusic();
      return;
    }
    if (this.musicFile === file) return;
    this.musicFile = file;
    try {
      gdjs.evtTools.sound.playMusicOnChannel(sc, file, 1, true, (vol || 0.45) * 100, 1);
    } catch (e) {
      // ignore
    }
  },
  stopMusic() {
    const sc = this.scene();
    this.musicFile = null;
    try {
      if (sc) gdjs.evtTools.sound.stopMusicOnChannel(sc, 1);
    } catch (e) {
      // ignore
    }
  },
  // Browsers only play sound after the first touch: start the music again on it.
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.musicName) {
      this.musicFile = null;
      this.music(this.musicName);
    }
  },
  // The Area scene, a few times a second: weather, the creek or sea, the camp fire, birds by day.
  ambience(area, p) {
    const W = SV.Weather;
    const rain = W.rain();
    const inShelter = area.shelter && SV.World.inCamp(area, p.x, p.y);
    if (W.snowing()) this.loop(this.CH.weather, 'wind', rain >= 2 ? 0.9 : 0.5);
    else if (rain >= 2) this.loop(this.CH.weather, 'storm', inShelter ? 0.6 : 0.9);
    else if (rain) this.loop(this.CH.weather, 'rain', inShelter ? 0.45 : 0.75);
    else if (W.fog()) this.loop(this.CH.weather, 'wind', 0.25);
    else this.loop(this.CH.weather, SV.Run.map().Snow ? 'wind' : null, 0.2);
    // Running water: louder near the creek (the sea on the island).
    const c = area.creek;
    if (c) {
      const d = Math.max(0, SV.World.creekDist(area, p.x, p.y) - c.w / 2);
      this.loop(this.CH.water, c.salt || SV.Run.map().Salt ? 'waves' : 'river', SV.util.clamp(1 - d / 650, 0, 1) * 0.8);
    }
    // The camp fire crackles.
    const fd = SV.util.dist(p.x, p.y, area.cx, area.cy);
    this.loop(this.CH.fire, area.fire.lit ? 'fire' : null, SV.util.clamp(1 - fd / 520, 0, 1) * 0.7);
    // Birds by day when it is dry.
    const h = SV.run.hour;
    const day = h >= 5.5 && h < 20 && !rain;
    this.loop(this.CH.birds, day ? 'birds' : null, day ? (h < 8 || h > 18 ? 0.35 : 0.2) : 0);
  },
};

};
gdjs.MenuCode.userFunc0x14c1c08 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: interface toolkit (panels, buttons, text, toasts) on the UI layer =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Everything is drawn by code. Every button has a tag (tests tap them with ui.findHit(tag)).
SV.C = {
  white: '255;255;255',
  text: '238;236;222',
  quiet: '176;184;164',
  dim: '120;128;112',
  panel: '22;28;20',
  panel2: '36;44;32',
  line: '84;96;72',
  accent: '232;176;84',
  accentDark: '120;84;30',
  good: '120;200;110',
  bad: '226;92;72',
  water: '96;170;230',
  heat: '240;132;64',
  energy: '236;214;96',
  kcal: '200;140;80',
  health: '214;72;72',
};

SV.UI = class {
  constructor(scene) {
    this.scene = scene;
    this.groups = {};
    this.hits = [];
    this.toasts = [];
  }
  W() {
    return this.scene.getGame().getGameResolutionWidth();
  }
  H() {
    return this.scene.getGame().getGameResolutionHeight();
  }
  add(o, group) {
    (this.groups[group] = this.groups[group] || []).push(o);
    return o;
  }
  clear(group) {
    for (const o of this.groups[group] || []) o.deleteFromScene();
    delete this.groups[group];
    this.hits = this.hits.filter((h) => h.group !== group);
  }
  has(group) {
    return !!this.groups[group];
  }
  rect(x, y, w, h, color, alpha, group, z, radius) {
    return this.add(SV.paint(this.scene, 'UI', x, y, z || 10, (o) => {
      SV.fill(o, color, alpha);
      if (radius) o.drawFilletRectangle(0, 0, w, h, radius);
      else o.drawRectangle(0, 0, w, h);
    }), group);
  }
  // opts: {align: 'left'|'center'|'right', w: wrap/align width, bold}
  text(str, x, y, size, color, group, z, opts) {
    opts = opts || {};
    const o = this.scene.createObject('UiText');
    o.setLayer('UI');
    o.setZOrder(z || 20);
    o.setText(SV.Device.say(String(str)));
    o.setCharacterSize(size);
    o.__req = size; // the size asked for (play-tests check for labels shrunk to fit)
    o.setColor(color || SV.C.text);
    o.setOutlineThickness(Math.max(2, Math.round(size / 9)));
    if (opts.w && opts.wrap) {
      o.setWrapping(true);
      o.setWrappingWidth(opts.w);
      o.setTextAlignment(opts.align || 'left');
      o.setPosition(x, y);
    } else {
      // Shrink a one-line label until it fits its width.
      if (opts.w) {
        while (size > 14 && o.getWidth() > opts.w) {
          size -= 1;
          o.setCharacterSize(size);
        }
      }
      let px = x;
      if (opts.align === 'center') px = x + ((opts.w || 0) - o.getWidth()) / 2;
      if (opts.align === 'right') px = x + (opts.w || 0) - o.getWidth();
      o.setPosition(px, y);
    }
    return this.add(o, group);
  }
  hit(tag, x, y, w, h, onTap, group, z, extra) {
    const hh = Object.assign({ tag, x, y, w, h, onTap, group, z: z || 10 }, extra || {});
    this.hits.push(hh);
    return hh;
  }
  // A full-screen tap eater under a panel, so taps do not fall through to the game.
  blocker(group, z, alpha) {
    this.rect(0, 0, this.W(), this.H(), '0;0;0', alpha === undefined ? 0.55 : alpha, group, z);
    this.hit('blocker:' + group, 0, 0, this.W(), this.H(), null, group, z);
  }
  // opts: {color, textColor, disabled, size, sub (second line), subSize, wrap (sub wraps under a top-aligned label), radius}
  button(tag, label, x, y, w, h, onTap, group, z, opts) {
    opts = opts || {};
    z = z || 30;
    const dis = !!opts.disabled;
    const col = dis ? '58;62;54' : opts.color || SV.C.panel2;
    this.rect(x, y, w, h, col, 0.96, group, z, opts.radius === undefined ? 14 : opts.radius);
    this.add(SV.paint(this.scene, 'UI', x, y, z + 1, (o) => {
      o.setFillOpacity(0);
      o.setOutlineColor(dis ? '80;84;76' : opts.outline || SV.C.line);
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.drawFilletRectangle(0, 0, w, h, opts.radius === undefined ? 14 : opts.radius);
    }), group);
    const size = opts.size || 30;
    const tc = dis ? SV.C.dim : opts.textColor || SV.C.text;
    if (opts.sub && opts.wrap) {
      // A label at the top and a sub text that wraps onto as many lines as it needs, at a readable size.
      const ss = opts.subSize || Math.max(24, Math.round(size * 0.72));
      // opts.right: a short text (a distance) at the right end of the label line.
      let lw = w - 32;
      if (opts.right) {
        const r = this.text(opts.right, x + 16, y + 12 + (size - ss) * 0.6, ss, tc, group, z + 2, { w: w - 32, align: 'right' });
        lw = w - 48 - r.getWidth();
      }
      this.text(label, x + 16, y + 12, size, tc, group, z + 2, { w: lw, align: opts.align || 'left' });
      this.text(opts.sub, x + 16, y + 12 + size * 1.25 + 6, ss, dis ? SV.C.dim : SV.C.quiet, group, z + 2,
        { w: w - 32, wrap: true, align: opts.align || 'left' });
    } else if (opts.sub) {
      this.labelAndSub(label, opts.sub, x, y, w, h, size, tc, dis ? SV.C.dim : SV.C.quiet, group, z + 2, opts.align || 'center');
    } else {
      this.text(label, x + 12, y + (h - size * 1.2) / 2, size, tc, group, z + 2, { w: w - 24, align: opts.align || 'center' });
    }
    return this.hit(tag, x, y, w, h, dis ? null : onTap, group, z + 3, { disabled: dis });
  }
  // A label over a smaller second line, centred in the button. Either one that does not fit on one line wraps
  // (the sub onto at most two lines at SubMin px or more, the label onto two lines) rather than shrinking; only
  // when the wrapped pair would not fit the button's height do they shrink to one line each, as before.
  labelAndSub(label, sub, x, y, w, h, size, color, subColor, group, z, align) {
    const MIN = SV.B().UiSubMin || 18;
    const tw = w - 32;
    const ss = Math.max(MIN, Math.round(size * 0.7));
    const one = (str, px, col) => this.text(str, x + 16, y, px, col, group, z, { w: tw, align });
    const wrapped = (str, px, col) => this.text(str, x + 16, y, px, col, group, z, { w: tw, wrap: true, align });
    const drop = (o) => {
      const g = this.groups[group];
      g.splice(g.indexOf(o), 1);
      o.deleteFromScene();
    };
    // The label: one line if it fits at 85% of its size or more, else two lines at 90%.
    let l = one(label, size, color);
    if (l.getCharacterSize() < size * 0.85) {
      drop(l);
      l = wrapped(label, Math.round(size * 0.9), color);
    }
    let s = one(sub, ss, subColor);
    if (s.getCharacterSize() < ss) {
      drop(s);
      s = wrapped(sub, ss, subColor);
    }
    const gap = 4;
    const total = l.getHeight() + gap + s.getHeight();
    if (total > h - 6 || s.getHeight() > ss * 2.8) {
      // Too tall for the button: one line each, shrunk to fit (the old way).
      drop(l);
      drop(s);
      one(label, size, color).setY(y + h / 2 - size * 1.25 - 1);
      one(sub, Math.round(size * 0.7), subColor).setY(y + h / 2 + 3);
      return;
    }
    const top = y + (h - total) / 2;
    l.setY(top);
    s.setY(top + l.getHeight() + gap);
  }
  hitAt(x, y) {
    let best = null;
    for (const h of this.hits) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h && (!best || h.z >= best.z)) best = h;
    }
    return best;
  }
  findHit(tag) {
    const h = this.hits.find((x) => x.tag === tag);
    return h ? { x: h.x, y: h.y, w: h.w, h: h.h, disabled: !!h.disabled } : null;
  }
  // A tap ended at (x, y), having started at (sx, sy): fire the button under both points.
  tap(sx, sy, x, y) {
    const h = this.hitAt(sx, sy);
    if (!h) return false;
    if (x < h.x - 20 || x > h.x + h.w + 20 || y < h.y - 20 || y > h.y + h.h + 20) return true;
    SV.tapCount++;
    SV.Audio.unlock();
    if (h.onTap) {
      if (!h.disabled) SV.Audio.play('tap', 0.35);
      h.onTap();
    }
    return true;
  }
  // Short messages at the top of the screen.
  // secs: how long it stays (default 3.2 s). A long message wraps onto several lines.
  toast(msg, color, secs) {
    if (!msg) return;
    this.toasts.push({ msg, color: color || SV.C.text, t: secs || 3.2 });
    if (this.toasts.length > 3) this.toasts.shift();
    this.drawToasts();
  }
  drawToasts() {
    this.clear('toast');
    let y = this.toastTop || 158; // below the intro's hint box while it shows
    for (const t of this.toasts) {
      const a = Math.min(1, t.t);
      if (t.msg.length > 60) {
        // Several lines in a box across the screen.
        const o = this.text(t.msg, 60, y + 7, 24, t.color, 'toast', 201, { w: this.W() - 120, wrap: true, align: 'center' });
        o.setOpacity(Math.round(255 * a));
        const h = Math.max(40, o.getHeight() + 14);
        this.rect(40, y, this.W() - 80, h, '0;0;0', 0.6 * a, 'toast', 200, 12);
        y += h + 6;
        continue;
      }
      const o = this.text(t.msg, 40, y + 6, 24, t.color, 'toast', 201, { w: this.W() - 80, align: 'center' });
      o.setOpacity(Math.round(255 * a));
      const w = o.getWidth() + 36;
      this.rect((this.W() - w) / 2, y, w, 40, '0;0;0', 0.6 * a, 'toast', 200, 12);
      y += 46;
    }
  }
  updateToasts(dt) {
    if (!this.toasts.length) return;
    for (const t of this.toasts) t.t -= dt;
    const before = this.toasts.length;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (this.toasts.length !== before || this.toasts.some((t) => t.t < 1)) this.drawToasts();
  }
  // A titled panel; returns the inner top y.
  panel(group, title, x, y, w, h, z) {
    this.rect(x, y, w, h, SV.C.panel, 0.97, group, z, 20);
    this.add(SV.paint(this.scene, 'UI', x, y, z + 1, (o) => {
      o.setFillOpacity(0);
      o.setOutlineColor(SV.C.accentDark);
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.drawFilletRectangle(0, 0, w, h, 20);
    }), group);
    this.text(title, x + 24, y + 20, 38, SV.C.accent, group, z + 2, { w: w - 48, align: 'center' });
    return y + 80;
  }
};

};
gdjs.MenuCode.userFunc0x14c1598 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: Menu scene (title, run setup, the crash, the first direction) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
SV.Menu = class {
  constructor(scene) {
    this.scene = scene;
    SV.loadData(scene);
    SV.game = this;
    SV.Audio.sceneStarted();
    SV.run = null; // the menu starts from the saved run (Continue) or a new one
    SV.Viewport.fit(scene.getGame());
    SV.Input.sceneStarted();
    this.ui = new SV.UI(scene);
    this.setup = { difficulty: null, map: null, profession: null, extras: [] };
    this.lastW = 0;
    this.screen = SV.menuScreen || 'title'; // the intro's end goes straight to picking a difficulty
    SV.menuScreen = null;
    this.searched = false;
  }
  debugState() {
    return { scene: 'Menu', screen: this.screen, setup: this.setup, hasSave: !!SV.Run.load(), run: SV.run || null };
  }
  W() {
    return this.ui.W();
  }
  H() {
    return this.ui.H();
  }
  go(screen) {
    this.screen = screen;
    this.draw();
  }
  // Backdrop from the Ninja Adventure pack: forest at the top, a small camp in a clearing, dimmed.
  drawBackdrop() {
    this.ui.clear('bg');
    const W = this.W();
    const H = this.H();
    const sc = this.scene;
    const add = (o, z) => {
      o.setLayer('UI');
      o.setZOrder(z);
      this.ui.add(o, 'bg');
      return o;
    };
    const g = add(sc.createObject('Ground_grass'), 1);
    g.setPosition(0, 0);
    g.setWidth(W);
    g.setHeight(H);
    const f = add(sc.createObject('Forest_grass'), 2);
    f.setPosition(0, 0);
    f.setWidth(W);
    f.setHeight(H * 0.3);
    const R = SV.util.rng(42);
    for (let x = -20; x < W + 60; x += 64) add(SV.sprite(sc, 'UI', 'tree_pine', x + R.range(-8, 8), H * 0.3 + 40 + R.range(0, 20)), 3);
    const cx = W / 2;
    const cy = H * 0.46;
    add(SV.sprite(sc, 'UI', 'camp_ground', cx, cy), 4).setScale(0.9);
    add(SV.sprite(sc, 'UI', 'tent', cx - 60, cy - 50), 5).setScale(0.8);
    add(SV.sprite(sc, 'UI', 'fire_pit', cx + 40, cy + 30), 5).setScale(0.75);
    add(SV.sprite(sc, 'UI', 'flame', cx + 41, cy + 22), 6).setScale(1.2);
    add(SV.sprite(sc, 'UI', 'hunter_idle_down', cx - 10, cy + 60), 7);
    const r = add(SV.sprite(sc, 'UI', 'rabbit_idle', W * 0.82, H * 0.62), 5);
    r.flipX(true);
    add(SV.sprite(sc, 'UI', 'deer_idle', W * 0.16, H * 0.68), 5);
    for (let i = 0; i < 9; i++) add(SV.sprite(sc, 'UI', i % 3 ? 'bush_' + R.int(0, 6) : 'tree_round', R.range(30, W - 30), R.range(H * 0.58, H - 40)), 4);
    this.ui.rect(0, 0, W, H, '10;14;20', 0.45, 'bg', 8);
  }
  header(title, sub) {
    const W = this.W();
    this.ui.rect(0, 0, W, 150, '0;0;0', 0.45, 'screen', 5);
    this.ui.text(title, 30, sub ? 22 : 34, 46, SV.C.accent, 'screen', 20, { w: W - 60, align: 'center' });
    if (!sub) return;
    // Wraps onto two lines rather than shrinking on narrow screens; smaller only if it would need three.
    const t = this.ui.text(sub, 30, 84, 24, SV.C.quiet, 'screen', 20, { w: W - 60, wrap: true, align: 'center' });
    if (t.getHeight() > 64) t.setCharacterSize(20);
  }
  backButton(to) {
    this.ui.button('back', 'Back', 24, this.H() - 110, 180, 80, () => this.go(to), 'screen', 40, { size: 28 });
  }
  draw() {
    this.ui.clear('screen');
    this[this.screen]();
  }
  title() {
    SV.Audio.music('menu', 0.5);
    const W = this.W();
    const H = this.H();
    this.ui.text('INTO THE', 0, H * 0.12, 52, SV.C.text, 'screen', 20, { w: W, align: 'center' });
    this.ui.text('THICKET', 0, H * 0.12 + 58, 110, SV.C.accent, 'screen', 20, { w: W, align: 'center' });
    this.ui.text('Find your way back alive', 0, H * 0.12 + 186, 26, SV.C.quiet, 'screen', 20, { w: W, align: 'center' });
    const save = SV.Run.load();
    let y = H * 0.56;
    const bw = Math.min(520, W - 80);
    const bx = (W - bw) / 2;
    if (save) {
      const map = SV.byId(SV.data.maps, save.map) || {};
      const prof = SV.byId(SV.data.professions, save.profession) || {};
      this.ui.button('continue', 'Continue', bx, y, bw, 120, () => this.continueRun(save), 'screen', 30,
        { size: 36, sub: 'Day ' + save.day + ' · ' + (map.Name || '') + ' · ' + (prof.Name || ''), color: '70;88;46' });
      y += 140;
    }
    this.ui.button('new', 'New run', bx, y, bw, 100, () => this.go(SV.Intro.seen() ? 'difficulty' : 'intro'), 'screen', 30, { size: 36 });
    const half = (bw - 16) / 2;
    if (SV.Intro.seen()) {
      this.ui.button('replayintro', 'Play the intro again', bx, y + 116, half, 64, () => SV.Intro.start(this), 'screen', 30, { size: 24 });
    }
    this.ui.button('board', 'Best runs', SV.Intro.seen() ? bx + half + 16 : bx + half / 2 + 8, y + 116, half, 64, () => this.go('board'), 'screen', 30, { size: 24 });
    // Sound and music on or off (kept on this device).
    const S = SV.Audio.settings();
    const hw = (bw - 20) / 2;
    const sy = H - 230;
    this.ui.button('sound', 'Sound: ' + (S.sound ? 'On' : 'Off'), bx, sy, hw, 80, () => { SV.Audio.toggle('sound'); this.draw(); }, 'screen', 30, { size: 28 });
    this.ui.button('music', 'Music: ' + (S.music ? 'On' : 'Off'), bx + hw + 20, sy, hw, 80, () => { SV.Audio.toggle('music'); this.draw(); }, 'screen', 30, { size: 28 });
    this.ui.text('Art: Ninja Adventure (Pixel-Boy & AAA), animals: ScratchIO · sounds: Ninja Adventure, U.S. National Park Service, US Fish & Wildlife, rubberduck, qubodup · CC0 / public domain', 20, H - 120, 20, SV.C.quiet, 'screen', 20, { w: W - 40, align: 'center', wrap: true });
  }
  // Best runs: this device's top runs, and the platform's leaderboard where it has one we can draw.
  board() {
    const W = this.W();
    const H = this.H();
    const bw = Math.min(640, W - 40);
    const bx = (W - bw) / 2;
    const type = SV.Platform.boardType();
    this.header('Best runs', type === 'in_game' && this.boardTab === 'all' ? 'Everyone' : 'On this device');
    if (type === 'in_game') {
      const tw = (bw - 12) / 2;
      this.ui.button('board:mine', 'This device', bx, 170, tw, 64, () => { this.boardTab = 'mine'; this.draw(); }, 'screen', 30,
        { size: 24, color: this.boardTab !== 'all' ? '70;88;46' : null });
      this.ui.button('board:all', 'Everyone', bx + tw + 12, 170, tw, 64, () => { this.boardTab = 'all'; this.loadEntries(); this.draw(); }, 'screen', 30,
        { size: 24, color: this.boardTab === 'all' ? '70;88;46' : null });
    }
    let y = type === 'in_game' ? 254 : 180;
    const row = (rank, title, sub, score, hi) => {
      this.ui.rect(bx, y, bw, 84, hi ? '50;74;50' : '0;0;0', 0.6, 'screen', 10, 10);
      this.ui.text(String(rank), bx + 10, y + 22, 30, SV.C.accent, 'screen', 20, { w: 50, align: 'center' });
      this.ui.text(title, bx + 70, y + 10, 26, SV.C.text, 'screen', 20, { w: bw - 230 });
      if (sub) this.ui.text(sub, bx + 70, y + 48, 19, SV.C.quiet, 'screen', 20, { w: bw - 230 });
      this.ui.text(SV.Board.fmt(score), bx + bw - 170, y + 22, 30, SV.C.accent, 'screen', 20, { w: 155, align: 'right' });
      y += 92;
    };
    if (type === 'in_game' && this.boardTab === 'all') {
      if (!this.entries) this.ui.text('Loading...', bx, y, 26, SV.C.quiet, 'screen', 20);
      else if (!this.entries.length) this.ui.text('No scores yet. Be the first!', bx, y, 26, SV.C.quiet, 'screen', 20);
      for (const e of (this.entries || []).slice(0, 10)) row(e.rank, e.name || 'Survivor', '', e.score, false);
    } else {
      const l = SV.Board.list();
      if (!l.length) this.ui.text('No runs yet. Every run you finish (rescued or not) gets a score here.', bx, y, 26, SV.C.quiet, 'screen', 20, { w: bw, wrap: true });
      l.slice(0, 10).forEach((e, i) => row(i + 1, (e.outcome === 'rescued' ? 'Rescued' : 'Died') + ' · day ' + e.days + ' · ' + e.miles + ' mi',
        e.map + ' · ' + e.dif + ' · ' + e.prof, e.score, e.outcome === 'rescued'));
      if (type === 'native' || type === 'native_popup') {
        this.ui.text('Your best score also goes to the platform\'s leaderboard.', bx, Math.max(y + 10, H - 200), 22, SV.C.quiet, 'screen', 20, { w: bw, wrap: true });
      }
      if (type === 'native_popup') this.ui.button('board:native', 'Leaderboard', W - 260, H - 110, 236, 80, () => SV.Platform.showNative(), 'screen', 40, { size: 26 });
    }
    const S = SV.data.score || {};
    const muls = SV.data.difficulties.filter((d) => (d.ScoreMul || 1) !== 1).map((d) => d.Name + ' x' + d.ScoreMul).join(', ');
    this.ui.text('Score: miles x' + (S.PerMile || 10) + ', days x' + (S.PerDay || 50) + '; rescued +' + SV.Board.fmt(S.Rescue || 5000) + ' and +' +
      (S.PerFastDay || 250) + ' per day under ' + (S.FastDays || 20) + '. ' + muls + '.', bx, H - 210, 22, SV.C.quiet, 'screen', 20, { w: bw, wrap: true, align: 'center' });
    this.backButton('title');
  }
  loadEntries() {
    this.entries = null;
    SV.Platform.entries((list) => {
      this.entries = list || [];
      if (this.screen === 'board') this.draw();
    });
  }
  // First New run: offer the intro (a guided few minutes) or skip straight to the setup.
  intro() {
    const W = this.W();
    const bw = Math.min(560, W - 80);
    const bx = (W - bw) / 2;
    this.header('First time out here?', 'A short guided intro teaches the basics.');
    this.ui.button('intro:play', 'Play the intro', bx, 300, bw, 130, () => SV.Intro.start(this), 'screen', 30,
      { size: 38, sub: 'About 5 minutes · recommended', color: '70;88;46' });
    this.ui.button('intro:skip', 'Skip it', bx, 460, bw, 100, () => {
      SV.Intro.markSeen();
      this.go('difficulty');
    }, 'screen', 30, { size: 32, sub: 'I know how to survive' });
    this.backButton('title');
  }
  cards(list, pick, tagPrefix, subFn, lockedFn) {
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 190;
    const h = list.length > 5 ? 118 : 150;
    for (const it of list) {
      const locked = lockedFn ? lockedFn(it) : it.Playable === false;
      // The name, and the description wrapped underneath (the card grows to fit it).
      const name = this.ui.text(it.Name, bx + 18, y + 12, 32, locked ? SV.C.dim : SV.C.text, 'screen', 34);
      if (locked) {
        // A "Coming soon" badge after the name.
        const bwid = 190;
        const badgeX = Math.min(bx + bw - bwid - 14, bx + 18 + name.getWidth() + 16);
        this.ui.rect(badgeX, y + 14, bwid, 38, '120;86;30', 1, 'screen', 35, 8);
        this.ui.text('Coming soon', badgeX, y + 19, 22, '250;220;150', 'screen', 36, { w: bwid, align: 'center' });
      }
      const d = this.ui.text(subFn ? subFn(it) : it.Desc, bx + 18, y + 56, 21, locked ? SV.C.dim : SV.C.quiet, 'screen', 34, { w: bw - 36, wrap: true });
      const ch = Math.max(h, 56 + d.getHeight() + 16);
      this.ui.button(tagPrefix + it.Id, '', bx, y, bw, ch, () => pick(it), 'screen', 30, { disabled: locked });
      y += ch + 14;
    }
  }
  difficulty() {
    this.header('Difficulty', 'How hard should the wilderness be?');
    this.cards(SV.data.difficulties, (d) => {
      this.setup.difficulty = d.Id;
      this.go('map');
    }, 'difficulty:');
    this.backButton('title');
  }
  map() {
    this.header('Map', 'Where did you go down?');
    // Released maps first; the rest are greyed out as Coming soon.
    const maps = SV.data.maps.filter((m) => SV.Run.mapOpen(m)).concat(SV.data.maps.filter((m) => !SV.Run.mapOpen(m)));
    this.cards(maps, (m) => {
      if (!SV.Run.mapOpen(m)) return;
      this.setup.map = m.Id;
      this.go('profession');
    }, 'map:', null, (m) => !SV.Run.mapOpen(m));
    this.backButton('difficulty');
  }
  // Professions: a grid of tiles (tap one to see it), its details below, and Choose.
  profession() {
    this.header('Profession', 'Who were you before the crash?');
    const W = this.W();
    const H = this.H();
    const list = SV.data.professions.filter((p) => p.Playable !== false);
    if (!list.some((p) => p.Id === this.pickProf)) this.pickProf = list[0].Id;
    const bw = Math.min(640, W - 40);
    const bx = (W - bw) / 2;
    const gap = 12;
    const cw = (bw - gap) / 2;
    const th = 96;
    list.forEach((p, i) => {
      const x = bx + (i % 2) * (cw + gap);
      const y = 176 + Math.floor(i / 2) * (th + gap);
      const on = p.Id === this.pickProf;
      this.ui.button('profession:' + p.Id, '', x, y, cw, th, () => {
        this.pickProf = p.Id;
        this.draw();
      }, 'screen', 30, { color: on ? '70;88;46' : SV.C.panel2, outline: on ? SV.C.accent : null });
      this.ui.text(p.Name, x + 16, y + 12, 30, SV.C.text, 'screen', 34);
      this.ui.text(p.Tag || '', x + 16, y + 54, 20, SV.C.quiet, 'screen', 34, { w: cw - 32 });
    });
    // Details of the one picked.
    const p = SV.byId(SV.data.professions, this.pickProf);
    const skillName = (id) => (SV.byId(SV.data.skills, id) || { Name: id }).Name;
    let y = 176 + Math.ceil(list.length / 2) * (th + gap) + 6;
    const bottom = H - 130;
    this.ui.rect(bx, y, bw, bottom - y, '0;0;0', 0.6, 'screen', 20, 16);
    y += 16;
    this.ui.text(p.Name, bx + 20, y, 34, SV.C.accent, 'screen', 34);
    y += 50;
    let t = this.ui.text(p.Desc, bx + 20, y, 23, SV.C.text, 'screen', 34, { w: bw - 40, wrap: true });
    y += t.getHeight() + 14;
    const sk = Object.entries(p.Skills || {}).map(([k, v]) => skillName(k) + ' ' + v).join(', ');
    t = this.ui.text('Skills: ' + sk, bx + 20, y, 21, SV.C.quiet, 'screen', 34, { w: bw - 40, wrap: true });
    y += t.getHeight() + 8;
    const kit = (p.Kit || []).map((k) => (k.Qty > 1 ? k.Qty + ' × ' : '') + SV.item(k.Item).Name).join(', ');
    this.ui.text('Starts with: ' + kit, bx + 20, y, 21, SV.C.quiet, 'screen', 34, { w: bw - 40, wrap: true });
    this.ui.button('profession:go', 'Choose ' + p.Name, W - 340, H - 110, 316, 80, () => {
      this.setup.profession = p.Id;
      this.setup.extras = [];
      this.go('extras');
    }, 'screen', 40, { size: 30, color: '90;110;50' });
    this.backButton('map');
  }
  extras() {
    const C = SV.data.startChoices;
    const need = C.Pick || 2;
    this.header('Pack two extras', 'You grabbed these from the plane before you left it. Pick ' + need + '.');
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 190;
    (C.Items || []).forEach((e, i) => {
      const on = this.setup.extras.includes(e);
      this.ui.button('extra:' + e.Item, (on ? '[x] ' : '[  ] ') + (e.Qty > 1 ? e.Qty + ' × ' : '') + SV.item(e.Item).Name, bx, y, bw, 100, () => {
        const list = this.setup.extras;
        if (on) list.splice(list.indexOf(e), 1);
        else if (list.length < need) list.push(e);
        this.draw();
      }, 'screen', 30, { size: 30, align: 'left', color: on ? '70;88;46' : SV.C.panel2 });
      y += 114;
    });
    const ok = this.setup.extras.length === need;
    this.ui.button('start', 'Start', W - 260, this.H() - 110, 236, 80, () => this.startRun(), 'screen', 40,
      { size: 32, disabled: !ok, color: '90;110;50' });
    this.backButton('profession');
  }
  startRun() {
    SV.Run.clear();
    SV.Run.create(this.setup);
    this.searched = false;
    this.go('crash');
  }
  crash() {
    const W = this.W();
    const map = SV.Run.map();
    this.header('The crash', map.Name);
    this.ui.rect(30, 190, W - 60, 420, '0;0;0', 0.55, 'screen', 10, 18);
    this.ui.text(map.Crash || '', 56, 216, 30, SV.C.text, 'screen', 20, { w: W - 112, wrap: true });
    const bw = Math.min(520, W - 80);
    const bx = (W - bw) / 2;
    this.ui.button('search', this.searched ? 'Wreck searched' : 'Search the wreck', bx, 660, bw, 100, () => {
      this.searched = true;
      const got = {};
      for (const id of map.Wreck || []) {
        SV.Run.add(id);
        got[id] = (got[id] || 0) + 1;
      }
      this.ui.toast('Found: ' + Object.entries(got).map(([k, n]) => n + ' ' + SV.item(k).Name).join(', '), SV.C.good);
      this.draw();
    }, 'screen', 30, { size: 32, disabled: this.searched });
    this.ui.button('headout', 'Head out', bx, 780, bw, 100, () => this.go('direction'), 'screen', 30, { size: 32, color: '90;110;50' });
  }
  direction() {
    if (!this.options) this.options = SV.Travel.options();
    this.header('Which way?', 'One of them leads towards help. From the lake shore you cannot tell which.');
    const W = this.W();
    const bw = Math.min(600, W - 60);
    const bx = (W - bw) / 2;
    let y = 200;
    this.options.forEach((o, i) => {
      this.ui.button('dir:' + i, o.dir, bx, y, bw, 150, () => this.leave(o), 'screen', 30,
        { size: 34, sub: SV.Travel.describe(o, false), right: 'about ' + SV.Travel.wayText(o), align: 'left', wrap: true });
      y += 170;
    });
  }
  leave(opt) {
    const msgs = SV.Travel.go(opt);
    SV.pendingMessages = msgs;
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  }
  continueRun(save) {
    SV.run = save;
    SV.pendingMessages = ['Welcome back. Day ' + save.day + ', ' + SV.util.fmtHour(save.hour) + '.'];
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  }
  update() {
    const g = this.scene.getGame();
    SV.Viewport.fit(g);
    if (this.W() !== this.lastW) {
      this.lastW = this.W();
      this.drawBackdrop();
      this.draw();
    }
    const dt = this.scene.getElapsedTime() / 1000;
    SV.Platform.tick(this.scene);
    const ev = SV.Input.poll(this.scene);
    for (const p of ev.ended) this.ui.tap(p.sx, p.sy, p.x, p.y);
    this.ui.updateToasts(dt);
  }
};

};
gdjs.MenuCode.userFunc0x15b2a40 = function GDJSInlineCode(runtimeScene) {
"use strict";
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

};
gdjs.MenuCode.userFunc0x1c06270 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: the world view =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Pictures: the CC0 Ninja Adventure pack (Pixel-Boy & AAA), cut by tools/art/slice_pack.py into the "Art"
// sprite object (one animation per picture) and the tiled "Ground" and "Forest" objects. The rabbit is
// ScratchIO's (CC0), and so is the deer. The creek, tracks, aiming cone, night
// and weather are still drawn by code (in the pack's colours).
// Z order: ground 1, creek 2, camp ground 3, tracks 5, flat things 10-30, aim 50, then everything that
// stands up is sorted by where its feet are (100 + y), shots 5000.
SV.View = class {
  constructor(scene, area) {
    this.scene = scene;
    this.area = area;
    this.objs = {}; // area object id -> sprite
    this.rabbits = {}; // rabbit id -> sprite
    this.deer = {}; // deer id -> sprite
    this.beasts = {}; // boar, fox, wolf, bear id -> sprite
    this.trapShapes = [];
    this.campParts = [];
    this.campSig = '';
    this.flicker = 0;
  }
  static yz(y) {
    return 100 + Math.round(y);
  }
  build() {
    const a = this.area;
    const S = a.size;
    const M = 600;
    // Ground inside the area, thick forest all round it, in the map's look (grass, snow, swamp, sand).
    const theme = SV.Run.theme();
    const map = SV.Run.map();
    const ground = this.scene.createObject('Ground_' + theme);
    ground.setPosition(0, 0);
    ground.setWidth(S);
    ground.setHeight(S);
    ground.setZOrder(1);
    for (const [x, y, w, h] of [[-M, -M, S + 2 * M, M], [-M, S, S + 2 * M, M], [-M, 0, M, S], [S, 0, M, S]]) {
      const f = this.scene.createObject('Forest_' + theme);
      f.setPosition(x, y);
      f.setWidth(w);
      f.setHeight(h);
      f.setZOrder(6); // over the creek where it runs out of the area
    }
    // A row of trees just outside the edge so the forest has a soft border (always behind you).
    const edge = Object.keys(map.TreeKinds || { tree_pine: 1 })[0];
    const step = edge === 'tree_palm' ? 120 : 64;
    for (let t = 20; t < S; t += step) {
      for (const [x, y] of [[t, -6], [t + step / 2, S + 84], [-46, t + 50], [S + 46, t + 18]]) {
        SV.sprite(this.scene, '', edge, x, y, 7);
      }
    }
    // The creek: a bank, a foam line and the water, in the pack's water colours.
    SV.paint(this.scene, '', 0, 0, 2, (o) => {
      const p = a.creek.pts;
      const band = (w, c, al) => {
        SV.fill(o, c, al);
        for (let i = 0; i < p.length - 1; i++) {
          const [ax, ay] = p[i];
          const [bx, by] = p[i + 1];
          const len = Math.hypot(bx - ax, by - ay);
          const nx = (-(by - ay) / len) * (w / 2);
          const ny = ((bx - ax) / len) * (w / 2);
          o.beginFillPath();
          o.drawPathMoveTo(ax + nx, ay + ny);
          o.drawPathLineTo(bx + nx, by + ny);
          o.drawPathLineTo(bx - nx, by - ny);
          o.drawPathLineTo(ax - nx, ay - ny);
          o.closePath();
          o.endFillPath();
          o.drawCircle(bx, by, w / 2);
        }
        o.drawCircle(p[0][0], p[0][1], w / 2);
      };
      const c = map.CreekColors || {};
      band(a.creek.w + 24, c.Bank || '150;83;64', 1);
      band(a.creek.w + 10, c.Foam || '255;255;255', 1);
      band(a.creek.w, c.Water || '113;221;238', 1);
      band(a.creek.w * 0.4, c.Deep || '121;184;206', 0.55);
    });
    // The camp clearing.
    const half = (SV.B().CampSize || 280) / 2;
    const cg = SV.sprite(this.scene, '', 'camp_ground', a.cx, a.cy, 3);
    cg.setScale((half * 2) / 288);
    this.campLabel = this.scene.createObject('UiText');
    this.campLabel.setLayer('');
    this.campLabel.setText('CAMP');
    this.campLabel.setCharacterSize(22);
    this.campLabel.setColor('255;240;200');
    this.campLabel.setZOrder(4);
    this.campLabel.setPosition(a.cx - this.campLabel.getWidth() / 2, a.cy + half - 40);
    this.tracks = SV.paint(this.scene, '', 0, 0, 5);
    this.aim = SV.paint(this.scene, '', 0, 0, 50);
    this.player = SV.sprite(this.scene, '', 'hunter_idle_down', 0, 0, 100);
    this.weapon = SV.sprite(this.scene, '', 'spear', 0, 0, 100);
    this.weapon.hide();
    this.shot = SV.sprite(this.scene, '', 'arrow', 0, 0, 5000);
    this.shot.hide();
    this.lastP = null;
    for (const ob of a.objs) this.addObj(ob);
    for (const r of a.rabbits) this.addRabbit(r);
    this.rebuildDeer();
    this.rebuildBeasts();
    this.drawCamp();
    this.drawTraps();
    // Night: a dark layer with a lit circle around the camp fire.
    this.night = SV.paint(this.scene, 'Night', 0, 0, 1);
    // Weather over everything in the world: cloud shade, rain streaks, fog, lightning.
    this.sky = SV.paint(this.scene, 'Night', 0, 0, 2);
    this.drops = [];
    this.flash = 0;
  }
  // ---------- area objects ----------
  addObj(ob) {
    if (this.objs[ob.id]) this.objs[ob.id].deleteFromScene();
    const o = SV.sprite(this.scene, '', null, ob.x, ob.y, 20);
    this.objs[ob.id] = o;
    this.drawObj(ob, o);
    return o;
  }
  removeObj(ob) {
    const o = this.objs[ob.id];
    if (o) o.deleteFromScene();
    delete this.objs[ob.id];
  }
  // Which picture an item uses when it lies on the ground (and in lists later).
  static icon(id) {
    if (id && id.endsWith('+')) id = id.slice(0, -1); // a perfect one looks the same
    const map = {
      stick: 'icon_stick', stone: 'icon_stone', dry_grass: 'icon_dry_grass', log: 'icon_log', cordage: 'icon_cordage',
      berries: 'icon_berries', mushroom: 'mushroom', red_mushroom: 'mushroom_red', roasted_mushroom: 'mushroom',
      raw_rabbit: 'icon_raw_meat', raw_venison: 'icon_raw_meat', cooked_rabbit: 'icon_cooked_meat',
      cooked_venison: 'icon_cooked_meat', smoked_rabbit: 'icon_dried_meat', venison_jerky: 'icon_dried_meat',
      charred_meat: 'icon_charred', deer_hide: 'icon_hide', hide_pack: 'icon_pack', bow_stave: 'icon_stave',
      bow: 'bow', arrow: 'arrow', energy_bar: 'icon_energy_bar', bottle_empty: 'icon_bottle', bottle_raw: 'icon_bottle',
      bottle_safe: 'icon_bottle', matches: 'icon_matches', spear: 'spear', snare: 'snare', stone_knife: 'icon_knife',
      stone_axe: 'icon_axe', hunting_knife: 'icon_hunting_knife', hatchet: 'icon_hatchet', plant_guide: 'icon_book',
      pouch: 'icon_pouch', pickaxe: 'icon_pickaxe', stone_pick: 'icon_pickaxe', fire_steel: 'icon_fire_steel', flint: 'icon_flint',
      flint_knife: 'icon_knife', fishing_rod: 'icon_fishing_rod', raw_fish: 'icon_raw_fish', cooked_fish: 'icon_cooked_fish',
      smoked_fish: 'icon_smoked_fish', herbs: 'icon_herbs', herbal_tea: 'icon_tea', bandage: 'icon_bandage', compass: 'icon_compass',
      coconut: 'icon_coconut', bottle_snow: 'icon_bottle', bow_drill: 'icon_stave', cloudberries: 'icon_cloudberries', snowberries: 'icon_snowberries', berry_bar: 'icon_berry_bar', deer_snare: 'snare', stakes: 'icon_stave',
      raw_pork: 'icon_raw_meat', raw_bear: 'icon_raw_meat', cooked_pork: 'icon_cooked_meat', cooked_bear: 'icon_cooked_meat',
      pork_jerky: 'icon_dried_meat', bear_jerky: 'icon_dried_meat', boar_hide: 'icon_hide_boar', fox_pelt: 'icon_pelt_fox',
      wolf_pelt: 'icon_pelt_wolf', bear_hide: 'icon_hide_bear', fur_hat: 'icon_fur_hat', fur_cloak: 'icon_fur_cloak',
    };
    return map[id] || 'icon_pouch';
  }
  drawObj(ob, o) {
    o = o || this.objs[ob.id];
    if (!o) return;
    const s = ob.size || 1;
    let anim = null;
    let z = 20;
    let sc = 1;
    o.setAngle(0);
    switch (ob.t) {
      case 'tree':
        anim = ob.kind || (ob.id % 3 === 0 ? 'tree_round' : 'tree_pine');
        sc = anim === 'tree_palm' ? s * 0.8 : s; // a palm picture is a clump of three
        z = SV.View.yz(ob.y);
        break;
      case 'hill':
        anim = 'hill';
        sc = ((ob.r || 105) * 2) / 180;
        z = SV.View.yz(ob.y + 40);
        break;
      case 'stump':
        anim = 'stump';
        z = SV.View.yz(ob.y + 10);
        break;
      case 'bush':
        anim = 'bush_' + (ob.bk && ob.bk !== 'red' ? ob.bk + '_' : '') + Math.max(0, Math.min(6, ob.berries | 0));
        z = SV.View.yz(ob.y + 12);
        break;
      case 'rock':
        anim = 'rock';
        sc = s * 1.1;
        z = SV.View.yz(ob.y + 14);
        break;
      case 'stick':
        anim = 'icon_stick';
        o.setAngle(((ob.a || 0) * 180) / Math.PI);
        break;
      case 'stone':
        anim = 'icon_stone';
        sc = 0.7;
        break;
      case 'grass':
        anim = 'icon_dry_grass';
        sc = 0.8;
        break;
      case 'mushroom':
        anim = ob.red ? 'mushroom_red' : 'mushroom';
        break;
      case 'herb':
        anim = 'herb';
        z = SV.View.yz(ob.y + 6);
        break;
      case 'spring':
        anim = 'spring';
        z = 9;
        break;
      case 'burrow':
        anim = 'burrow';
        sc = 0.8;
        z = 10;
        break;
      case 'item':
        anim = SV.View.icon(ob.item);
        break;
      case 'crate':
        anim = 'crate_closed';
        z = SV.View.yz(ob.y + 10);
        break;
      case 'carcass':
        anim = ob.beast ? ob.beast + '_dead' : 'carcass';
        sc = 1;
        z = 15;
        break;
      default:
        break;
    }
    if (!anim) {
      o.hide();
      return;
    }
    o.setAnimationName(anim);
    o.setScale(sc);
    o.setZOrder(z);
  }
  // ---------- the care package coming down (a parachute drawn by code over the crate sprite) ----------
  drawCrates(area, total) {
    if (!this.chute) this.chute = SV.paint(this.scene, '', 0, 0, 900000);
    const c = this.chute;
    c.clear();
    for (const ob of area.objs) {
      if (ob.t !== 'crate') continue;
      const o = this.objs[ob.id];
      if (!o) continue;
      const k = ob.fall > 0 ? ob.fall / total : 0;
      const sway = Math.sin(Date.now() / 300) * 14 * k;
      const cy = ob.y - 400 * k;
      o.setPosition(ob.x + sway, cy);
      o.setZOrder(k > 0 ? 899999 : SV.View.yz(ob.y + 10));
      if (k <= 0) continue;
      // Canopy and lines.
      const tx = ob.x + sway * 1.6;
      const ty = cy - 120;
      c.setOutlineColor('70;60;50');
      c.setOutlineOpacity(255);
      c.setOutlineSize(2);
      for (const dx of [-46, -16, 16, 46]) c.drawLineV2(tx + dx, ty + 4, ob.x + sway + dx * 0.3, cy - 14, 2);
      SV.fill(c, '236;232;220', 1);
      c.setOutlineSize(3);
      c.drawArc(tx, ty + 6, 56, 180, 360, false, 1);
      SV.fill(c, '214;96;60', 1);
      c.drawArc(tx, ty + 6, 56, 240, 300, false, 1);
    }
  }
  // ---------- rabbits (ScratchIO's rabbit) ----------
  addRabbit(r) {
    const o = SV.sprite(this.scene, '', 'rabbit_idle', r.x, r.y, SV.View.yz(r.y));
    o.lx = r.x;
    o.ly = r.y;
    this.rabbits[r.id] = o;
    if (r.state === 'hidden') o.hide();
  }
  showRabbit(r, on) {
    const o = this.rabbits[r.id];
    if (!o) return;
    if (on) o.hide(false);
    else o.hide();
  }
  removeRabbit(r) {
    const o = this.rabbits[r.id];
    if (o) o.deleteFromScene();
    delete this.rabbits[r.id];
  }
  // Side-on animals: run or stand, and face the way they are heading (the pictures face right).
  static moveAnimal(o, x, y, angle, run, idle) {
    const moved = Math.hypot(x - o.lx, y - o.ly) > 0.3;
    const want = moved ? run : idle;
    if (o.getAnimationName() !== want) o.setAnimationName(want);
    if (Math.abs(Math.cos(angle)) > 0.2) o.flipX(Math.cos(angle) < 0);
    o.setPosition(x, y);
    o.setZOrder(SV.View.yz(y + 18));
    o.lx = x;
    o.ly = y;
  }
  updateRabbits() {
    for (const r of this.area.rabbits) {
      const o = this.rabbits[r.id];
      if (!o) continue;
      // Hops along while grazing, sprints when it flees.
      SV.View.moveAnimal(o, r.x, r.y, r.angle, r.state === 'flee' ? 'rabbit_run' : 'rabbit_hop', 'rabbit_idle');
    }
  }
  // ---------- deer (ScratchIO's, CC0) ----------
  rebuildDeer() {
    for (const o of Object.values(this.deer)) o.deleteFromScene();
    this.deer = {};
    for (const d of this.area.deer || []) this.addDeer(d);
  }
  addDeer(d) {
    const o = SV.sprite(this.scene, '', 'deer_idle', d.x, d.y, SV.View.yz(d.y));
    o.lx = d.x;
    o.ly = d.y;
    this.deer[d.id] = o;
  }
  removeDeer(d) {
    const o = this.deer[d.id];
    if (o) o.deleteFromScene();
    delete this.deer[d.id];
  }
  updateDeer() {
    for (const d of this.area.deer || []) {
      const o = this.deer[d.id];
      if (!o) continue;
      const hurt = d.hp < ((SV.data.animals.deer || {}).Hp || 2);
      if (d.state === 'bedded') {
        if (o.getAnimationName() !== 'deer_bedded') o.setAnimationName('deer_bedded');
        o.setPosition(d.x, d.y);
        o.setZOrder(SV.View.yz(d.y + 18));
      } else {
        // Walks while grazing, gallops when it flees; standing it grazes (head up when alert).
        const fleeing = d.state === 'flee' || d.state === 'wounded';
        SV.View.moveAnimal(o, d.x, d.y, d.angle, fleeing ? 'deer_run' : 'deer_walk', d.state === 'alert' ? 'deer_alert' : 'deer_idle');
      }
      o.setColor(hurt ? '255;170;170' : '255;255;255');
    }
  }
  // ---------- boars, foxes, wolves, bears ----------
  rebuildBeasts() {
    for (const o of Object.values(this.beasts || {})) o.deleteFromScene();
    this.beasts = {};
    for (const b of this.area.beasts || []) this.addBeast(b);
  }
  addBeast(b) {
    this.beasts = this.beasts || {};
    if (this.beasts[b.id]) return;
    const o = SV.sprite(this.scene, '', b.type + '_walk', b.x, b.y, SV.View.yz(b.y));
    o.lx = b.x;
    o.ly = b.y;
    this.beasts[b.id] = o;
  }
  removeBeast(b) {
    const o = (this.beasts || {})[b.id];
    if (o) o.deleteFromScene();
    if (this.beasts) delete this.beasts[b.id];
  }
  updateBeasts() {
    for (const b of this.area.beasts || []) {
      const o = this.beasts[b.id];
      if (!o) continue;
      const D = SV.data.animals[b.type] || {};
      const run = b.state === 'charge' || b.state === 'flee' || b.state === 'lunge' || b.state === 'back';
      // Standing: the boar and bear root about or watch you, the fox sniffs, a wolf howls once it arrives.
      let still = b.type + (b.type === 'wolf' ? (b.t < 3 && b.state === 'prowl' ? '_howl' : '_stand') : '_idle');
      if (b.state === 'alert') still = b.type + '_stand';
      SV.View.moveAnimal(o, b.x, b.y, b.angle, run ? b.type + '_run' : b.type + '_walk', still);
      o.setColor(b.hp < (D.Hp || 1) ? '255;170;170' : '255;255;255');
      // A charging animal shows its intent: a red tint when it comes for you.
      if (b.state === 'charge' || b.state === 'lunge') o.setColor('255;200;190');
    }
  }
  // ---------- a spear or arrow in flight ----------
  drawShot(s) {
    const v = this.shot;
    if (!s) {
      v.hide();
      return;
    }
    if (v.getAnimationName() !== s.kind) v.setAnimationName(s.kind === 'arrow' ? 'arrow' : 'spear');
    v.hide(false);
    v.setPosition(s.x, s.y);
    v.setAngle((s.angle * 180) / Math.PI);
  }
  // ---------- tracks: shown only near the player (further for a Hunter and with Tracking) ----------
  seeRange() {
    const B = SV.B();
    return ((B.TrackSeeRange || 170) + SV.Run.level('tracking') * (B.TrackRangePerLevel || 6)) * SV.Run.perk('TrackRange', 1);
  }
  drawTracks(px, py) {
    const o = this.tracks;
    o.clear();
    const now = SV.now();
    const life = SV.B().TrackLifeHours || 10;
    const range = this.seeRange();
    for (const k of this.area.tracks) {
      const d = SV.util.dist(k.x, k.y, px, py);
      if (d > range) continue;
      const fresh = 1 - (now - k.t) / life;
      if (fresh <= 0) continue;
      const fade = Math.min(1, (range - d) / 60);
      SV.fill(o, '58;42;26', 0.6 * fresh * fade);
      const c = Math.cos(k.a);
      const s = Math.sin(k.a);
      if (k.k === 'b') {
        // A boar: a small split hoof with dew claws behind.
        o.drawEllipse(k.x + c * 3 - s * 2.5, k.y + s * 3 + c * 2.5, 5, 3);
        o.drawEllipse(k.x + c * 3 + s * 2.5, k.y + s * 3 - c * 2.5, 5, 3);
        o.drawCircle(k.x - c * 3 - s * 4, k.y - s * 3 + c * 4, 1.6);
        o.drawCircle(k.x - c * 3 + s * 4, k.y - s * 3 - c * 4, 1.6);
        continue;
      }
      if (k.k === 'f' || k.k === 'w') {
        // Fox or wolf: a pad and four toes in a line of single prints (a wolf's are bigger).
        const z = k.k === 'w' ? 1.5 : 1;
        o.drawCircle(k.x, k.y, 3.4 * z);
        for (const [f, sd] of [[5, -2.4], [5, 2.4], [3.4, -4.6], [3.4, 4.6]]) o.drawCircle(k.x + c * f * z - s * sd * z, k.y + s * f * z + c * sd * z, 1.5 * z);
        continue;
      }
      if (k.k === 'B') {
        // A bear: a broad pad and five toes.
        o.drawEllipse(k.x - s * 0, k.y, 9, 7);
        for (let i = -2; i <= 2; i++) o.drawCircle(k.x + c * 11 - s * i * 4.2, k.y + s * 11 + c * i * 4.2, 2.4);
        continue;
      }
      if (k.k === 'd') {
        // A deer's split hoof: two slim halves.
        o.drawEllipse(k.x + c * 4 - s * 3, k.y + s * 4 + c * 3, 7, 4);
        o.drawEllipse(k.x + c * 4 + s * 3, k.y + s * 4 - c * 3, 7, 4);
        o.drawEllipse(k.x - c * 16 - s * 3, k.y - s * 16 + c * 3, 7, 4);
        o.drawEllipse(k.x - c * 16 + s * 3, k.y - s * 16 - c * 3, 7, 4);
        continue;
      }
      // Two long hind prints ahead, two small fore prints behind.
      o.drawCircle(k.x + c * 6 - s * 5, k.y + s * 6 + c * 5, 4);
      o.drawCircle(k.x + c * 6 + s * 5, k.y + s * 6 - c * 5, 4);
      o.drawCircle(k.x - c * 6, k.y - s * 6, 2.6);
      o.drawCircle(k.x - c * 11, k.y - s * 11, 2.6);
    }
    // Blood from a wounded deer shows from further away.
    for (const b of this.area.blood || []) {
      const d = SV.util.dist(b.x, b.y, px, py);
      if (d > range * 1.6) continue;
      const fresh = 1 - (now - b.t) / life;
      if (fresh <= 0) continue;
      SV.fill(o, '170;20;24', 0.85 * fresh * Math.min(1, (range * 1.6 - d) / 60));
      o.drawCircle(b.x, b.y, 5);
      o.drawCircle(b.x + 6, b.y + 3, 3);
    }
  }
  // ---------- traps ----------
  drawTraps() {
    for (const s of this.trapShapes) s.deleteFromScene();
    this.trapShapes = [];
    this.strugglers = [];
    for (const t of this.area.traps) {
      if (t.kind === 'pit') {
        // Hidden under branches while set; open (broken stakes) once sprung.
        this.trapShapes.push(SV.sprite(this.scene, '', t.state === 'set' ? 'pit_covered' : 'pit_open', t.x, t.y, 12));
        continue;
      }
      const o = SV.sprite(this.scene, '', 'snare', t.x, t.y, 22);
      if (t.kind === 'deer') o.setScale(1.8);
      if (t.state === 'sprung') o.setOpacity(130);
      this.trapShapes.push(o);
      if (t.state === 'caught' && t.kind === 'deer') {
        // The snared deer pulls against the loop.
        const d = SV.sprite(this.scene, '', 'deer_alert', t.x + 30, t.y - 10, SV.View.yz(t.y + 18));
        d.flipX(true);
        this.trapShapes.push(d);
        this.strugglers.push(d);
      } else if (t.state === 'caught') this.trapShapes.push(SV.sprite(this.scene, '', 'rabbit_idle', t.x + 4, t.y - 4, 23));
    }
  }
  // ---------- camp: fire, food on the stones, rack and shelter (rebuilt only when something changes) ----------
  drawCamp() {
    const a = this.area;
    const info = (sl) => (SV.game && SV.game.cookInfo ? SV.game.cookInfo(sl).state : 'raw');
    const cook = (a.fire.cook || []).map((sl) => sl.id + ':' + info(sl));
    const smoke = SV.B().SmokeHours || 4;
    const rack = a.rack ? a.rack.items.map((sl) => sl.id + ':' + (sl.t >= smoke)) : null;
    const sig = JSON.stringify([a.fire.built, a.fire.lit, a.fire.fuel > 0, cook, rack, a.shelter]);
    if (sig === this.campSig) return;
    this.campSig = sig;
    for (const o of this.campParts) o.deleteFromScene();
    this.campParts = [];
    const put = (anim, x, y, z, sc) => {
      const o = SV.sprite(this.scene, '', anim, x, y, z);
      if (sc) o.setScale(sc);
      this.campParts.push(o);
      return o;
    };
    if (a.fire.built) {
      put(a.fire.lit || a.fire.fuel > 0 ? 'fire_pit' : 'fire_ash', a.cx, a.cy, 25, 0.75);
      if (a.fire.lit) put('flame', a.cx + 1, a.cy - 8, SV.View.yz(a.cy + 6), 1.2);
      // Food on the stones round the fire.
      (a.fire.cook || []).forEach((sl, i) => {
        const an = -Math.PI / 2 + (i - (a.fire.cook.length - 1) / 2) * 0.75;
        const st = info(sl);
        const it = SV.item(sl.id);
        const id = st === 'burnt' ? 'charred_meat' : st === 'done' ? it.Cooks || it.Boils || sl.id : sl.id;
        put(SV.View.icon(id), a.cx + Math.cos(an) * 44, a.cy + Math.sin(an) * 44, 27, 0.8);
      });
    }
    if (a.rack) {
      const rx = a.cx + 92;
      const ry = a.cy - 6;
      put('rack', rx, ry, SV.View.yz(ry + 10), 0.8);
      a.rack.items.forEach((sl, i) => {
        const done = sl.t >= smoke;
        put(SV.View.icon(done ? SV.item(sl.id).Smokes : sl.id), rx - 24 + i * 16, ry - 6, SV.View.yz(ry + 11), 0.6);
      });
    }
    if (a.shelter) put('tent', a.cx - 70, a.cy - 70, SV.View.yz(a.cy - 40), 0.8);
  }
  // ---------- player (the pack's hunter) ----------
  // weapon: null, 'spear' or 'bow'; draw: 0..1 how far the bow string is pulled
  placePlayer(p, weapon, draw) {
    const o = this.player;
    const c = Math.cos(p.facing);
    const s = Math.sin(p.facing);
    const dir = Math.abs(c) > Math.abs(s) ? (c > 0 ? 'right' : 'left') : s > 0 ? 'down' : 'up';
    const moved = this.lastP && Math.hypot(p.x - this.lastP.x, p.y - this.lastP.y) > 0.4;
    this.lastP = { x: p.x, y: p.y };
    const anim = draw > 0 ? 'hunter_attack_' + dir : (moved ? 'hunter_walk_' : 'hunter_idle_') + dir;
    if (o.getAnimationName() !== anim) o.setAnimationName(anim);
    o.setPosition(p.x, p.y);
    const z = SV.View.yz(p.y + 22);
    o.setZOrder(z);
    const w = this.weapon;
    if (!weapon) {
      w.hide();
      return;
    }
    w.hide(false);
    if (w.getAnimationName() !== weapon) w.setAnimationName(weapon);
    // Held in front, pointing where you face; the bow pulls back a little with the draw.
    const reach = weapon === 'bow' ? 22 - (draw || 0) * 6 : 14;
    w.setPosition(p.x + c * reach, p.y + s * reach + 6);
    w.setAngle((p.facing * 180) / Math.PI);
    w.setZOrder(dir === 'up' ? z - 1 : z + 1);
  }
  // Aiming cone from the player: narrow = accurate.
  drawAim(p, angle, cone, range) {
    const o = this.aim;
    o.clear();
    if (angle === null) return;
    SV.fill(o, '255;240;200', 0.18);
    const a0 = angle - cone;
    const a1 = angle + cone;
    o.beginFillPath();
    o.drawPathMoveTo(p.x, p.y);
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const an = a0 + ((a1 - a0) * i) / steps;
      o.drawPathLineTo(p.x + Math.cos(an) * range, p.y + Math.sin(an) * range);
    }
    o.closePath();
    o.endFillPath();
    SV.fill(o, '255;250;230', 0.6);
    o.drawCircle(p.x + Math.cos(angle) * range, p.y + Math.sin(angle) * range, 6);
  }
  // ---------- trees go see-through when you walk behind them ----------
  fadeTrees(px, py) {
    for (const ob of this.area.objs) {
      if (ob.t !== 'tree') continue;
      const o = this.objs[ob.id];
      if (!o) continue;
      const s = ob.size || 1;
      const near = Math.abs(px - ob.x) < 46 * s && py < ob.y + 4 && py > ob.y - 90 * s;
      o.setOpacity(near ? 120 : 255);
    }
  }
  // ---------- night: darkness with a lit circle around a burning fire ----------
  drawNight(camX, camY, W, H) {
    const o = this.night;
    o.clear();
    const dark = SV.Run.darkness();
    if (dark <= 0.01) return;
    const a = this.area;
    const alpha = 0.72 * dark;
    const big = Math.hypot(W, H) * 2;
    if (a.fire.lit) {
      const fx = a.cx - camX + W / 2;
      const fy = a.cy - camY + H / 2;
      const R = (SV.B().FireRadius || 230) * (0.97 + 0.03 * Math.sin(this.flicker * 7));
      const rings = 6;
      for (let i = 0; i < rings; i++) {
        const r0 = R * (0.45 + (0.55 * i) / rings);
        const r1 = R * (0.45 + (0.55 * (i + 1)) / rings);
        SV.fill(o, '8;10;30', alpha * ((i + 1) / (rings + 1)));
        o.drawTorus(fx, fy, r0, r1, 0, 360);
      }
      SV.fill(o, '8;10;30', alpha);
      o.drawTorus(fx, fy, R, big, 0, 360);
      SV.fill(o, '255;160;60', 0.08 * dark);
      o.drawCircle(fx, fy, R * 0.6);
    } else {
      SV.fill(o, '8;10;30', alpha);
      o.drawRectangle(0, 0, W, H);
    }
  }
  // ---------- weather (screen space on the Night layer) ----------
  drawSky(dt, camX, camY, W, H, p) {
    const o = this.sky;
    o.clear();
    const kind = SV.Weather.kind();
    const rain = SV.Weather.rain();
    const shade = { cloudy: 0.1, rain: 0.2, storm: 0.3, fog: 0.05 }[kind] || 0;
    if (shade) {
      SV.fill(o, '40;50;62', shade);
      o.drawRectangle(0, 0, W, H);
    }
    if (SV.Weather.fog()) {
      // Thick around the edges, thinner close to you.
      const px = p.x - camX + W / 2;
      const py = p.y - camY + H / 2;
      const R = 300;
      const rings = 5;
      for (let i = 0; i < rings; i++) {
        SV.fill(o, '196;202;208', 0.62 * ((i + 1) / (rings + 1)));
        o.drawTorus(px, py, R * (0.4 + (0.6 * i) / rings), R * (0.4 + (0.6 * (i + 1)) / rings), 0, 360);
      }
      SV.fill(o, '196;202;208', 0.62);
      o.drawTorus(px, py, R, Math.hypot(W, H) * 2, 0, 360);
    }
    const snow = SV.Weather.snowing();
    const want = rain >= 2 ? 160 : rain ? 80 : 0;
    if (snow !== this.wasSnow) this.drops = [];
    this.wasSnow = snow;
    while (this.drops.length < want) {
      this.drops.push(snow ? { x: Math.random() * W, y: Math.random() * H, v: 90 + Math.random() * 120, r: 2 + Math.random() * 3, ph: Math.random() * 6 } :
        { x: Math.random() * W, y: Math.random() * H, v: 1100 + Math.random() * 500, l: 22 + Math.random() * 18 });
    }
    if (this.drops.length > want) this.drops.length = want;
    if (want && snow) {
      // Snowflakes drift down (sideways in a blizzard).
      const wind = rain >= 2 ? 1.6 : 0.3;
      SV.fill(o, '250;252;255', 0.9);
      for (const d of this.drops) {
        d.ph += dt * 2;
        d.y += d.v * dt;
        d.x += (d.v * wind + Math.sin(d.ph) * 30) * dt;
        if (d.y > H || d.x > W + 20) {
          d.y = -10 - Math.random() * 40;
          d.x = Math.random() * (W + 300) - 300;
        }
        o.drawCircle(d.x, d.y, d.r);
      }
    } else if (want) {
      const wind = rain >= 2 ? 0.35 : 0.12;
      o.setOutlineColor('200;214;234');
      o.setOutlineOpacity(rain >= 2 ? 150 : 120);
      o.setOutlineSize(2);
      for (const d of this.drops) {
        d.y += d.v * dt;
        d.x += d.v * wind * dt;
        if (d.y > H || d.x > W + 40) {
          d.y = -d.l - Math.random() * 60;
          d.x = Math.random() * (W + 200) - 200;
        }
        o.drawLineV2(d.x, d.y, d.x + wind * d.l, d.y + d.l, 2);
      }
      o.setOutlineSize(0);
      SV.fill(o, '220;232;244', 0.35);
      for (let i = 0; i < (rain >= 2 ? 10 : 5); i++) o.drawCircle(Math.random() * W, 160 + Math.random() * (H - 160), 3);
    }
    // Lightning in a storm.
    if (rain >= 2 && Math.random() < dt * 0.07) {
      this.flash = 1;
      SV.Audio.play('thunder', 0.7 + Math.random() * 0.3, 0.9 + Math.random() * 0.2);
    }
    if (this.flash > 0) {
      SV.fill(o, '235;240;255', 0.5 * this.flash);
      o.drawRectangle(0, 0, W, H);
      this.flash = Math.max(0, this.flash - dt * 4);
    }
  }
  tick(dt) {
    this.flicker += dt;
    for (const [i, d] of (this.strugglers || []).entries()) d.setAngle(Math.sin(this.flicker * 9 + i) * 12 * (Math.sin(this.flicker * 1.7 + i) > 0 ? 1 : 0.2));
    this.drawCamp();
  }
};

};
gdjs.MenuCode.userFunc0x114d510 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: the HUD (clock, weather, weight, the five stat bars, joystick, action button) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
SV.Hud = class {
  constructor(game) {
    this.g = game;
    this.ui = game.ui;
    this.bars = {};
  }
  W() {
    return this.ui.W();
  }
  H() {
    return this.ui.H();
  }
  build() {
    const ui = this.ui;
    ui.clear('hud');
    ui.clear('second');
    ui.clear('weapon');
    this.secondKey = '';
    this.weaponKey = '';
    this.keyHelp = null;
    const W = this.W();
    const H = this.H();
    ui.rect(0, 0, W, 150, '10;14;10', 0.62, 'hud', 50);
    this.clock = ui.text('', 20, 12, 28, SV.C.text, 'hud', 55);
    this.weather = ui.text('', W / 2 - 60, 12, 28, SV.C.text, 'hud', 55);
    this.weight = ui.text('', W - 230, 12, 28, SV.C.text, 'hud', 55);
    const stats = [['kcal', 'Food', SV.C.kcal], ['water', 'Water', SV.C.water], ['heat', 'Warmth', SV.C.heat],
      ['energy', 'Energy', SV.C.energy], ['health', 'Health', SV.C.health]];
    const gap = 10;
    const bw = (W - 40 - gap * 4) / 5;
    stats.forEach(([k, label, col], i) => {
      const x = 20 + i * (bw + gap);
      ui.text(label, x, 56, 20, SV.C.quiet, 'hud', 55, { w: bw, align: 'center' });
      ui.rect(x, 86, bw, 40, '0;0;0', 0.6, 'hud', 52, 8);
      const fill = SV.paint(this.g.scene, 'UI', x + 3, 89, 53, (o) => {
        SV.fill(o, col, 0.9);
        o.drawRectangle(0, 0, 100, 34);
      });
      ui.add(fill, 'hud');
      const val = ui.text('', x, 92, 22, SV.C.white, 'hud', 56);
      this.bars[k] = { x, w: bw, fill, val, col, warn: false };
    });
    // Joystick (left thumb): drawn where the thumb lands; a faint ring shows where to start.
    this.stickBase = SV.paint(this.g.scene, 'UI', 0, 0, 60);
    this.stickKnob = SV.paint(this.g.scene, 'UI', 0, 0, 61);
    ui.add(this.stickBase, 'hud');
    ui.add(this.stickKnob, 'hud');
    this.moveLabel = ui.text('', SV.Device.desktop() ? 236 : 30, H - 82, 22, SV.C.quiet, 'hud', 55);
    // Action button (right thumb): its label follows what is nearest. On desktop it is a key hint instead
    // (Space, or a click on the field), with the other keys listed at the bottom left.
    this.desk = SV.Device.desktop();
    const r = this.desk ? 48 : 96;
    this.ax = this.desk ? W - 40 - 170 : W - 40 - r;
    this.ay = H - 70 - r;
    this.actionRight = this.desk ? W - 40 : this.ax + r;
    this.actionShape = SV.paint(this.g.scene, 'UI', this.ax, this.ay, 60);
    ui.add(this.actionShape, 'hud');
    this.actionText = ui.text('', 0, 0, 28, SV.C.white, 'hud', 62);
    if (this.desk) {
      ui.hit('action', this.ax - 170, this.ay - r, 340, r * 2, null, 'hud', 40);
      ui.rect(16, H - 262, Math.min(470, W - 420), 118, '0;0;0', 0.45, 'hud', 50, 10);
      this.keyHelp = ui.text('WASD / arrows: walk · Shift: run · C: sneak\nSpace, E or click: act · Q: switch weapon\nB: bag · F: the button above Space', 28, H - 252, 20, SV.C.quiet, 'hud', 55, { w: Math.min(450, W - 440) });
    } else ui.hit('action', this.ax - r, this.ay - r, r * 2, r * 2, null, 'hud', 40);
    this.actionR = r;
    this.setAction('', false, true);
    // Second action (fill a bottle at the creek...), above the action button.
    this.second = null;
    // Bag button
    if (this.desk) ui.button('bag', 'Bag (B)', 24, H - 126, 190, 84, () => this.g.openBag(), 'hud', 45, { size: 28 });
    else ui.button('bag', 'Bag', W / 2 - 80, H - 120, 160, 84, () => this.g.openBag(), 'hud', 45, { size: 30 });
    this.drawStick(null);
    this.update(true);
  }
  setAction(label, enabled, force) {
    if (!force && label === this.actionLabel && enabled === this.actionEnabled) return;
    this.actionLabel = label;
    this.actionEnabled = enabled;
    const o = this.actionShape;
    o.clear();
    if (this.desk) {
      // A key hint, not a touch button: "Space  Pick up stick".
      SV.fill(o, enabled ? '60;48;28' : '30;32;28', enabled ? 0.85 : 0.55);
      o.drawRoundedRectangle(-170, -this.actionR, 170, this.actionR, 14);
      o.setOutlineColor(enabled ? '232;176;84' : '90;94;84');
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.setFillOpacity(0);
      o.drawRoundedRectangle(-168, -this.actionR + 2, 168, this.actionR - 2, 13);
      o.setOutlineSize(0);
    } else {
      SV.fill(o, enabled ? '200;150;70' : '70;74;66', enabled ? 0.92 : 0.6);
      o.drawCircle(0, 0, this.actionR);
      o.setOutlineColor(enabled ? '255;220;150' : '110;114;104');
      o.setOutlineOpacity(255);
      o.setOutlineSize(4);
      o.setFillOpacity(0);
      o.drawCircle(0, 0, this.actionR - 2);
      o.setOutlineSize(0);
    }
    const t = this.actionText;
    t.setText(this.desk ? (label ? 'Space · ' + label : 'Space') : label || '');
    let size = this.desk ? 26 : 30;
    t.setCharacterSize(size);
    while (size > 16 && t.getWidth() > (this.desk ? 316 : this.actionR * 1.8)) {
      size--;
      t.setCharacterSize(size);
    }
    t.setColor(enabled ? SV.C.white : SV.C.dim);
    t.setPosition(this.ax - t.getWidth() / 2, this.ay - t.getHeight() / 2);
  }
  pressAction(on) {
    const o = this.actionShape;
    o.setScale(on ? 0.92 : 1);
  }
  // Small buttons above the action button: setSecond(label, onTap), or a list [[label, onTap], ...]
  // (at most two, side by side: the first on the right).
  setSecond(label, onTap) {
    const list = Array.isArray(label) ? label : label ? [[label, onTap]] : [];
    const key = list.map((b) => b[0]).join('|');
    this.secondFns = list.map((b) => b[1]); // key F runs the first
    if (key === (this.secondKey || '')) return;
    this.secondKey = key;
    this.ui.clear('second');
    const w = 230;
    list.slice(0, 2).forEach(([l, fn], i) => {
      this.ui.button(i ? 'second2' : 'second', l + (this.desk && !i ? ' (F)' : ''), this.actionRight - w - i * (w + 12), this.ay - this.actionR - 100, w, 76, fn, 'second', 45, { size: 26 });
    });
  }
  // Spear / bow switch, above the second action.
  setWeapon(label, onTap) {
    const key = label || '';
    if (key === (this.weaponKey || '')) return;
    this.weaponKey = key;
    this.ui.clear('weapon');
    if (!label) return;
    const w = 230;
    this.ui.button('weapon', label, this.actionRight - w, this.ay - this.actionR - 190, w, 76, onTap, 'weapon', 45,
      { size: 24, color: '60;72;50', sub: 'tap to switch' });
  }
  // stick: null, or {bx, by, kx, ky, mode}
  drawStick(stick) {
    const b = this.stickBase;
    const k = this.stickKnob;
    b.clear();
    k.clear();
    if (this.desk) return; // no joystick on desktop
    const H = this.H();
    if (!stick) {
      b.setPosition(160, H - 230);
      b.setOutlineColor('255;255;255');
      b.setOutlineOpacity(60);
      b.setOutlineSize(4);
      b.setFillOpacity(0);
      b.drawCircle(0, 0, 110);
      b.setOutlineSize(0);
      SV.fill(k, '255;255;255', 0.12);
      k.setPosition(160, H - 230);
      k.drawCircle(0, 0, 44);
      return;
    }
    b.setPosition(stick.bx, stick.by);
    SV.fill(b, '0;0;0', 0.25);
    b.drawCircle(0, 0, 110);
    b.setOutlineColor(stick.mode === 'run' ? '255;180;90' : '255;255;255');
    b.setOutlineOpacity(150);
    b.setOutlineSize(4);
    b.setFillOpacity(0);
    b.drawCircle(0, 0, 110);
    b.setOutlineSize(0);
    k.setPosition(stick.kx, stick.ky);
    SV.fill(k, '255;255;255', 0.55);
    k.drawCircle(0, 0, 44);
  }
  setMoveLabel(s) {
    if (s === this.lastMove) return;
    this.lastMove = s;
    this.moveLabel.setText(s);
  }
  update(force) {
    const now = Date.now();
    if (!force && now - (this.lastDraw || 0) < 200) return;
    this.lastDraw = now;
    const run = SV.run;
    const p = run.player;
    this.clock.setText('Day ' + run.day + '  ' + SV.util.fmtHour(run.hour));
    // The air temperature, and what is warming you (the body heat bar uses the felt temperature).
    const air = Math.round(SV.Run.airTemp());
    const felt = Math.round(SV.Body.feltTemp(this.g.area, p.x, p.y));
    const a = this.g.area;
    const byFire = a.fire.lit && SV.util.dist(p.x, p.y, a.cx, a.cy) < (SV.B().FireRadius || 230);
    const wet = Math.round(p.wet || 0);
    const dusk = SV.Dusk.reminder(a);
    const note = dusk ? ' · ' + dusk : wet >= 15 ? ' · wet ' + wet + '%' : felt > air ? (byFire ? ' · fire' : ' · shelter') : '';
    const kind = SV.Weather.kind();
    const sky = kind === 'clear' ? (SV.Run.isNight() ? 'Night ' : '') : SV.Weather.name() + ' ';
    const wt = this.weather;
    wt.setText(sky + air + '°C' + note);
    wt.setColor(dusk ? SV.C.accent : wet >= 60 ? SV.C.water : SV.Weather.raining() ? '200;220;240' : SV.C.text);
    // Between the clock and the weight, shrunk a little if needed; on a narrow screen where it would get small,
    // it moves under the bars instead (that strip is free: toasts start below it).
    const room = this.W() - 2 * Math.max(this.clock.getWidth(), this.weight.getWidth()) - 70;
    let size = 28;
    wt.setCharacterSize(size);
    while (size > 24 && wt.getWidth() > room) wt.setCharacterSize(--size);
    if (wt.getWidth() > room) {
      size = 22;
      wt.setCharacterSize(size);
      wt.setY(127);
      wt.__req = 22; // its own row's size, not a shrink (play-tests)
    } else {
      wt.__req = 28;
      wt.setY(12 + (28 - size) / 2);
    }
    wt.setX(this.W() / 2 - wt.getWidth() / 2);
    const w = SV.Run.weight();
    const lim = SV.Run.carryLimit();
    this.weight.setText(SV.util.kg(w) + ' / ' + lim + ' kg');
    this.weight.setColor(w > lim ? SV.C.bad : SV.C.text);
    this.weight.setX(this.W() - 20 - this.weight.getWidth());
    const B = SV.B();
    const vals = { kcal: p.kcal / (B.MaxKcal || 3000), water: p.water / 100, heat: p.heat / 100, energy: p.energy / 100, health: p.health / 100 };
    for (const [k, b] of Object.entries(this.bars)) {
      const v = SV.util.clamp(vals[k], 0, 1);
      b.fill.setScaleX(Math.max(0.001, (v * (b.w - 6)) / 100));
      const low = v < 0.2;
      const blink = low && Math.floor(now / 400) % 2 === 0;
      SV.alpha(b.fill, blink ? 0.35 : 1);
      b.val.setText(k === 'kcal' ? String(Math.round(p.kcal)) : Math.round(v * 100) + '%');
      b.val.setX(b.x + b.w / 2 - b.val.getWidth() / 2);
    }
  }
};

};
gdjs.MenuCode.userFunc0x1ae1ce8 = function GDJSInlineCode(runtimeScene) {
"use strict";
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
    if (this.area.objs.some((o) => o.t === 'crate')) return { can: false, sub: 'A crate is waiting' };
    if (used >= (C.PerDay || 1)) return { can: false, sub: 'Another one tomorrow' };
    if (SV.Run.darkness() > 0.6) return { can: false, sub: 'Nobody flies at night' };
    const test = SV.Platform.rewardedMode() === 'test';
    return { can: SV.Platform.canReward(), sub: test ? 'TEST: free, no ad' : 'Watch an ad: supplies' };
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

};
gdjs.MenuCode.userFunc0x14c2af8 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: cooking at the fire and smoking meat on a rack =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area. Food goes on the fire in slots (more with Cooking levels) and cooks while the
// fire burns, in game time, whether you watch or go foraging. Take it off in its window: too early
// and it is still raw, too late and it burns (boiling water never burns). Higher Cooking widens
// the window. A drying rack smokes raw meat over the fire for hours: light food that travels well.
SV.Cooking = {
  cookSlots() {
    const B = SV.B();
    return Math.min(6, (B.CookSlots || 3) + Math.floor(SV.Run.level('cooking') * (B.CookSlotsPerLevel || 0.1)));
  },
  cookWindow() {
    const B = SV.B();
    return Math.min(1.5, (B.CookWindowBase || 0.6) + SV.Run.level('cooking') * (B.CookWindowPerLevel || 0.03)) * SV.Run.dif('CookWindowMul');
  },
  // {need, burnAt, state: raw|done|burnt, frac: 0..1 along the whole bar}
  cookInfo(slot) {
    const it = SV.item(slot.id);
    const need = it.CookHours || 0.5;
    const burnAt = it.Boils ? null : need * (1 + this.cookWindow());
    const end = burnAt ? burnAt * 1.25 : need * 1.5;
    const state = slot.t < need ? 'raw' : !burnAt || slot.t < burnAt ? 'done' : 'burnt';
    return { need, burnAt, end, state, frac: Math.min(1, slot.t / end) };
  },
  // Game hours pass for the fire: things cook (only while it burns). Returns messages.
  cookTick(hours) {
    const a = this.area;
    const msgs = [];
    if (!a.fire.lit || hours <= 0) return msgs;
    for (const s of a.fire.cook) {
      const before = this.cookInfo(s).state;
      s.t += hours;
      const after = this.cookInfo(s).state;
      if (after !== before) {
        const name = SV.item(s.id).Name;
        if (after === 'done') msgs.push([SV.item(s.id).Boils ? 'Your water is boiled.' : name + ' is cooked. Take it off before it burns!', SV.C.good]);
        if (after === 'burnt') msgs.push([name + ' is burning at the fire!', SV.C.bad]);
      }
    }
    if (a.rack) {
      const need = SV.B().SmokeHours || 4;
      for (const s of a.rack.items) {
        const was = s.t >= need;
        s.t += hours;
        if (!was && s.t >= need) msgs.push([SV.item(SV.item(s.id).Smokes).Name + ' is ready on the rack.', SV.C.good]);
      }
    }
    return msgs;
  },
  cookNote() {
    const f = this.area.fire;
    if (!f.cook.length) return f.lit ? 'Nothing on the fire' : 'Light the fire first';
    const states = f.cook.map((s) => this.cookInfo(s).state);
    if (states.includes('burnt')) return 'Something is burning!';
    if (states.includes('done')) return 'Food is ready';
    return f.cook.length + ' cooking';
  },
  // ---------- the cooking panel ----------
  openCook() {
    const a = this.area;
    const f = a.fire;
    const box = this.openPanel('cook', 'Cooking fire', 1060);
    let y = box.y;
    const slots = this.cookSlots();
    const head = this.ui.text(f.lit ? 'The fire burns ' + Math.round(f.fuel * 10) / 10 + ' h more. Food cooks while you are away too.'
      : 'The fire is out: nothing cooks until you light it.', box.x, y, 22, f.lit ? SV.C.quiet : SV.C.bad, 'panel', 110, { w: box.w - 210, wrap: true });
    // Keep the fire going from here.
    if (f.lit) {
      this.ui.button('cook:fuel', 'Add a stick', box.x + box.w - 196, y - 6, 196, 70, () => { this.addFuel('stick'); this.openCook(); }, 'panel', 110,
        { size: 22, sub: 'have ' + SV.Run.count('stick'), disabled: !SV.Run.count('stick') || f.fuel >= (SV.B().FireMaxHours || 10) });
    } else {
      this.ui.button('cook:light', 'Light fire', box.x + box.w - 196, y - 6, 196, 70, () => this.lightFire(), 'panel', 110,
        { size: 22, color: '110;70;34', sub: ((w) => (w.length > 1 ? 'choose how' : !w.length ? 'need a bow drill' : w[0].id === 'match' ? 'with a match' : w[0].label.toLowerCase()))(this.fireWays()) });
    }
    y += Math.max(76, head.getHeight() + 14);
    this.ui.text('On the fire (' + f.cook.length + ' / ' + slots + ')', box.x, y, 26, SV.C.accent, 'panel', 110);
    y += 44;
    this.cookRows = [];
    const barW = box.w * 0.5;
    f.cook.forEach((s, i) => {
      const it = SV.item(s.id);
      const info = this.cookInfo(s);
      this.ui.rect(box.x, y, box.w, 84, SV.C.panel2, 0.9, 'panel', 104, 10);
      this.ui.text(it.Boils ? 'Water bottle' : it.Name, box.x + 14, y + 8, 24, SV.C.text, 'panel', 110, { w: barW });
      // The bar: raw (brown), the cooked window (green), burnt (black). A marker shows where it is.
      const bx = box.x + 14;
      const by = y + 46;
      const wDone = ((info.burnAt || info.end) - info.need) / info.end;
      this.ui.rect(bx, by, barW, 24, '120;80;60', 1, 'panel', 105, 6);
      this.ui.rect(bx + barW * (info.need / info.end), by, barW * wDone, 24, '110;170;80', 1, 'panel', 106, 0);
      if (info.burnAt) this.ui.rect(bx + barW * (info.burnAt / info.end), by, barW * (1 - info.burnAt / info.end), 24, '40;30;26', 1, 'panel', 106, 0);
      // The perfect moment (the Cook, or a high Cooking level): a yellow spot inside the green.
      const spot = this.perfectSpot(info);
      if (spot) this.ui.rect(bx + barW * (spot[0] / info.end), by + 3, barW * ((spot[1] - spot[0]) / info.end), 18, '250;220;70', 1, 'panel', 107, 4);
      const marker = SV.paint(this.scene, 'UI', bx, by - 6, 108, (o) => {
        SV.fill(o, '255;250;230', 1);
        o.drawRectangle(-3, 0, 3, 36);
      });
      this.ui.add(marker, 'panel');
      const status = this.ui.text('', bx + barW + 14, y + 44, 22, SV.C.text, 'panel', 110);
      this.ui.button('cook:take:' + i, 'Take off', box.x + box.w - 150, y + 12, 140, 60, () => this.takeOff(i), 'panel', 112, { size: 22 });
      this.cookRows.push({ s, marker, status, bx, barW, state: info.state });
      y += 94;
    });
    if (!f.cook.length) {
      this.ui.text('Nothing cooking yet.', box.x, y, 24, SV.C.quiet, 'panel', 110);
      y += 50;
    }
    y += 10;
    // What can go on.
    const ids = Object.keys(SV.run.inv).filter((id) => SV.item(id).CookHours);
    this.ui.text('Put on the fire', box.x, y, 26, SV.C.accent, 'panel', 110);
    y += 44;
    const full = f.cook.length >= slots;
    if (!ids.length) {
      this.ui.text('Nothing to cook. Raw meat, mushrooms and lake water can go on.', box.x, y, 22, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
      y += 70;
    } else {
      y = this.grid(box, ids.slice(0, 4).map((id) => ({ tag: 'cook:put:' + id, label: SV.item(id).Name + ' ×' + SV.Run.count(id),
        sub: full ? 'The fire is full' : 'About ' + Math.round((SV.item(id).CookHours || 0.5) * 60) + ' min',
        disabled: full, onTap: () => this.putOn(id) })), y, 96, 24);
    }
    const bw = (box.w - 12) / 2;
    this.ui.button('cook:wait', 'Wait 15 min', box.x, box.bottom - 90, bw, 84, () => this.cookWait(), 'panel', 110, { size: 26, disabled: !f.cook.length });
    this.ui.button('cook:back', 'Back to camp', box.x + bw + 12, box.bottom - 90, bw, 84, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.updateCookPanel();
  },
  // Every frame while the panel is open: move the markers; redraw when something changes state.
  updateCookPanel() {
    if (this.panel !== 'cook' || !this.cookRows) return;
    for (const r of this.cookRows) {
      const info = this.cookInfo(r.s);
      if (info.state !== r.state) {
        this.openCook();
        return;
      }
      r.marker.setX(r.bx + r.barW * info.frac);
      const spot = info.state === 'done' && this.perfectSpot(info);
      const now = spot && r.s.t >= spot[0] && r.s.t <= spot[1];
      const txt = info.state === 'raw' ? (!this.area.fire.lit ? 'Fire out' : SV.item(r.s.id).Boils ? 'Heating' : 'Cooking') : now ? 'Perfect!' : info.state === 'done' ? (SV.item(r.s.id).Boils ? 'Boiled' : 'Ready!') : 'Burnt';
      if (r.status.getText() !== txt) {
        r.status.setText(txt);
        r.status.setColor(now ? '250;220;70' : info.state === 'done' ? SV.C.good : info.state === 'burnt' ? SV.C.bad : SV.C.text);
      }
    }
  },
  // [from, to] in cooking hours: the perfect moment, for the Cook and from Balance.PerfectSpot.Level of Cooking.
  perfectSpot(info) {
    const P = SV.B().PerfectSpot || {};
    if (!info.burnAt) return null; // boiling water has no perfect moment
    if (!SV.Run.perk('PerfectCook', false) && SV.Run.level('cooking') < (P.Level || 40)) return null;
    const win = info.burnAt - info.need;
    const a = info.need + win * (P.Start || 0.3);
    return [a, a + win * (P.Width || 0.25)];
  },
  putOn(id) {
    const f = this.area.fire;
    if (!SV.Run.count(id) || f.cook.length >= this.cookSlots()) return;
    SV.Run.remove(id);
    f.cook.push({ id, t: 0 });
    this.view.drawCamp();
    this.openCook();
  },
  takeOff(i) {
    const f = this.area.fire;
    const s = f.cook[i];
    if (!s) return;
    const it = SV.item(s.id);
    const info = this.cookInfo(s);
    const C = SV.data.camp;
    f.cook.splice(i, 1);
    if (info.state === 'raw') {
      SV.Run.add(s.id);
      if (s.t > 0.01) this.ui.toast('Not done yet. It goes back in your bag raw.');
    } else if (info.state === 'done') {
      let to = it.Cooks || it.Boils;
      const good = info.burnAt && s.t <= info.need + (info.burnAt - info.need) * 0.4; // early in the window: more xp
      const spot = this.perfectSpot(info);
      const perfect = spot && s.t >= spot[0] && s.t <= spot[1];
      if (perfect) to += '+';
      SV.Run.add(to);
      this.xp(it.Cooks ? 'cooking' : 'firecraft', (it.Cooks ? C.CookXp || 10 : C.BoilXp || 4) + (good || perfect ? C.PerfectXp || 8 : 0));
      this.ui.toast(perfect ? 'Perfect! ' + SV.item(to).Name.replace(/^Perfect /, '') + ' worth ' + SV.item(to).Kcal + ' kcal.' : good ? 'Nicely cooked: ' + SV.item(to).Name.toLowerCase() + '!' : 'Got: ' + SV.item(to).Name.toLowerCase(), SV.C.good);
    } else {
      if ((it.Kg || 0) >= 0.5) {
        SV.Run.add('charred_meat');
        this.ui.toast('Burnt. Charred meat is barely worth eating.', SV.C.bad);
      } else this.ui.toast('Burnt to ash.', SV.C.bad);
      this.xp('cooking', 2);
    }
    this.view.drawCamp();
    this.openCook();
  },
  cookWait() {
    const msgs = this.passTime(0.25, { rest: true });
    if (SV.Body.dead()) {
      this.die();
      return;
    }
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    this.openCook();
  },
  // ---------- smoking rack ----------
  openRack() {
    const a = this.area;
    const B = SV.B();
    const C = SV.data.camp;
    const box = this.openPanel('rack', 'Smoking rack', 960);
    let y = box.y;
    if (!a.rack) {
      const n = (C.Rack || {}).Needs || {};
      this.ui.text('A rack of sticks over the fire. Raw meat smoked for ' + (B.SmokeHours || 4) +
        ' hours becomes light food that keeps: good for travelling.', box.x, y, 24, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
      y += 120;
      this.ui.button('rack:build', 'Build drying rack', box.x, y, box.w, 100, () => this.buildRack(), 'panel', 110,
        { size: 30, sub: this.needsText(n), disabled: !SV.Run.has(n) });
    } else {
      const need = B.SmokeHours || 4;
      this.ui.text(a.fire.lit ? 'Smoking needs the fire burning. ' + (B.SmokeSlots || 4) + ' places.' : 'The fire is out: no smoke, nothing dries.',
        box.x, y, 22, a.fire.lit ? SV.C.quiet : SV.C.bad, 'panel', 110, { w: box.w, wrap: true });
      y += 50;
      a.rack.items.forEach((s, i) => {
        const done = s.t >= need;
        this.ui.rect(box.x, y, box.w, 80, SV.C.panel2, 0.9, 'panel', 104, 10);
        this.ui.text(SV.item(s.id).Name, box.x + 14, y + 8, 24, SV.C.text, 'panel', 110);
        this.ui.rect(box.x + 14, y + 46, box.w * 0.5, 20, '0;0;0', 0.6, 'panel', 105, 6);
        this.ui.rect(box.x + 14, y + 46, Math.max(4, box.w * 0.5 * Math.min(1, s.t / need)), 20, done ? '110;170;80' : '180;120;70', 1, 'panel', 106, 6);
        this.ui.text(done ? 'Ready' : Math.round(Math.min(1, s.t / need) * 100) + '%', box.x + box.w * 0.5 + 24, y + 42, 22, done ? SV.C.good : SV.C.quiet, 'panel', 110);
        this.ui.button('rack:take:' + i, done ? 'Take down' : 'Remove', box.x + box.w - 160, y + 10, 150, 60, () => this.rackTake(i), 'panel', 112, { size: 22 });
        y += 88;
      });
      y += 10;
      const ids = Object.keys(SV.run.inv).filter((id) => SV.item(id).Smokes);
      const full = a.rack.items.length >= (B.SmokeSlots || 4);
      if (ids.length) {
        y = this.grid(box, ids.map((id) => ({ tag: 'rack:put:' + id, label: 'Hang ' + SV.item(id).Name.toLowerCase(), sub: 'have ' + SV.Run.count(id),
          disabled: full, onTap: () => this.rackPut(id) })), y, 84);
      } else {
        this.ui.text('Hunt something: raw meat can be hung here.', box.x, y, 22, SV.C.quiet, 'panel', 110);
      }
    }
    this.ui.button('rack:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.rackRefresh = 0;
  },
  buildRack() {
    const n = (SV.data.camp.Rack || {}).Needs || {};
    if (!SV.Run.has(n)) return;
    SV.Run.spend(n);
    this.area.rack = { items: [] };
    this.work(2);
    this.xp('building', (SV.data.camp.Rack || {}).Xp || 15);
    this.view.drawCamp();
    this.ui.toast('Drying rack built next to the fire.', SV.C.good);
    this.openRack();
  },
  rackPut(id) {
    const r = this.area.rack;
    if (!r || !SV.Run.count(id) || r.items.length >= (SV.B().SmokeSlots || 4)) return;
    SV.Run.remove(id);
    r.items.push({ id, t: 0 });
    this.view.drawCamp();
    this.openRack();
  },
  rackTake(i) {
    const r = this.area.rack;
    const s = r && r.items[i];
    if (!s) return;
    r.items.splice(i, 1);
    if (s.t >= (SV.B().SmokeHours || 4)) {
      const to = SV.item(s.id).Smokes;
      SV.Run.add(to);
      this.xp('cooking', SV.data.camp.SmokeXp || 12);
      this.ui.toast('Got: ' + SV.item(to).Name.toLowerCase() + ' (' + SV.util.kg(SV.item(to).Kg) + ' kg)', SV.C.good);
    } else SV.Run.add(s.id);
    this.view.drawCamp();
    this.openRack();
  },
};

};
gdjs.MenuCode.userFunc0x1a3e1d0 = function GDJSInlineCode(runtimeScene) {
"use strict";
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

};
gdjs.MenuCode.userFunc0x18e13a8 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: fishing (cast, strike when the float dips, reel in without snapping the line) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area (src/11_area.js). Needs a fishing rod (an item with Rod). Each stretch of water
// holds a few fish (area.fish, from Maps[].Fish); they come back slowly (Balance.FishRegrowHours).
// States: idle (cast) -> wait (the float bobs) -> bite (it dips: strike now!) -> reel -> idle.
// Striking early scares the fish; too late and it steals the bait. Reeling: every tap pulls the fish
// closer but tightens the line; the fish surges now and then; the line snaps at full tension.
SV.Fishing = {
  openFish() {
    const box = this.openPanel('fish', 'Fishing', 1000);
    const lvl = SV.Run.level('fishing');
    this.fish = { state: 'idle', t: 0, box, bob: 0, prog: 0, tension: 0, surge: 1 };
    const t = this.ui.text('Cast, watch the float, and strike the moment it dips. Then reel in, but not so hard that the line snaps.',
      box.x, box.y, 24, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
    const wy = box.y + t.getHeight() + 20;
    const c = SV.Run.map().CreekColors || {};
    this.ui.rect(box.x, wy, box.w, 300, c.Water || '113;221;238', 1, 'panel', 104, 16);
    this.ui.rect(box.x + 40, wy + 90, box.w - 80, 150, c.Deep || '121;184;206', 0.6, 'panel', 105, 60);
    this.fishWater = { x: box.x, y: wy, w: box.w, h: 300 };
    this.fishFloat = SV.paint(this.scene, 'UI', 0, 0, 107);
    this.ui.add(this.fishFloat, 'panel');
    this.fishStatus = this.ui.text('', box.x, wy + 316, 28, SV.C.accent, 'panel', 110, { w: box.w, align: 'center' });
    // Reel bars: how close the fish is, and how tight the line is.
    const by = wy + 370;
    this.ui.text('Fish', box.x, by, 22, SV.C.quiet, 'panel', 110);
    this.ui.text('Line', box.x, by + 46, 22, SV.C.quiet, 'panel', 110);
    this.ui.rect(box.x + 70, by, box.w - 70, 30, '0;0;0', 0.6, 'panel', 105, 8);
    this.ui.rect(box.x + 70, by + 46, box.w - 70, 30, '0;0;0', 0.6, 'panel', 105, 8);
    const bar = (y, col) => {
      const o = SV.paint(this.scene, 'UI', box.x + 73, y + 3, 106, (g) => {
        SV.fill(g, col, 1);
        g.drawRectangle(0, 0, 100, 24);
      });
      this.ui.add(o, 'panel');
      return o;
    };
    this.fishProg = bar(by, '120;190;90');
    this.fishLine = bar(by + 46, '230;90;60');
    this.fishBtnY = by + 100;
    // The big button fills the room down to the level line (less on short screens).
    this.fishBtnH = SV.util.clamp(box.bottom - 136 - this.fishBtnY, 90, 170);
    this.ui.button('fish:stop', 'Stop fishing', box.x + box.w / 2 - 130, box.bottom - 86, 260, 80, () => this.stopFish(), 'panel', 110, { size: 26 });
    this.fishInfo = this.ui.text((this.area.fish > 0 ? '' : 'This water looks fished out. ') + 'Fishing level ' + lvl, box.x, box.bottom - 130, 22, SV.C.quiet, 'panel', 110,
      { w: box.w, align: 'center' });
    this.fishButton('Cast', () => this.cast());
    this.updateFish(0);
  },
  // The big button: Cast, Strike! or Reel! (rebuilt when its job changes).
  fishButton(label, fn) {
    if (this.fishBtnLabel === label) return;
    this.fishBtnLabel = label;
    this.ui.clear('fishbtn');
    const b = this.fish.box;
    this.ui.button('fish:tap', label, b.x + b.w / 2 - 170, this.fishBtnY, 340, this.fishBtnH || 170, fn, 'fishbtn', 112,
      { size: 46, color: label === 'Cast' ? '60;90;110' : '130;80;36' });
  },
  stopFish() {
    this.closePanel(); // also clears the fishing button (SV.Panels.closePanel)
  },
  cast() {
    SV.Audio.play('cast');
    const B = SV.B();
    const f = this.fish;
    if (!f || f.state !== 'idle') return;
    this.work(0.5);
    if (SV.Run.useFlag('Rod') && !SV.Run.hasFlag('Rod')) {
      this.stopFish();
      return;
    }
    for (const m of this.passTime(B.FishCastHours || 0.2)) this.ui.toast(m, SV.C.bad);
    if (SV.Body.dead()) {
      this.stopFish();
      this.die();
      return;
    }
    if (!this.fish) return;
    // No fish left here: the float never dips (you are told after a while).
    f.state = 'wait';
    f.t = this.area.fish > 0 ? (B.FishBiteMin || 2) + Math.random() * ((B.FishBiteMax || 7) - (B.FishBiteMin || 2)) : 12;
    this.fishButton('Strike!', () => this.strike());
  },
  biteWindow() {
    const B = SV.B();
    return (B.FishBiteWindow || 0.75) + SV.Run.level('fishing') * (B.FishBitePerLevel || 0.015) + SV.Run.perk('BiteBonus', 0);
  },
  strike() {
    const f = this.fish;
    if (!f) return;
    if (f.state === 'wait') {
      f.state = 'idle';
      this.xp('fishing', 1);
      this.fishSay('Too early! The fish darted away.', SV.C.bad);
    } else if (f.state === 'bite') {
      f.state = 'reel';
      f.prog = 30;
      f.tension = 30;
      f.surge = 0.8 + Math.random();
      this.fishSay('Hooked! Reel it in.', SV.C.good);
      this.fishButton('Reel!', () => this.reel());
    }
  },
  reel() {
    const B = SV.B();
    const f = this.fish;
    if (!f || f.state !== 'reel') return;
    f.prog += (B.FishReelPerTap || 9) + SV.Run.level('fishing') * (B.FishReelPerLevel || 0.25);
    f.tension += B.FishTensionPerTap || 17;
    this.work(0.1);
  },
  fishSay(msg, col) {
    this.fishMsg = [msg, col || SV.C.accent];
    if (this.fish && this.fish.state === 'idle') this.fishButton('Cast', () => this.cast());
  },
  landFish() {
    SV.Audio.play('splash');
    const B = SV.B();
    const f = this.fish;
    f.state = 'idle';
    const n = 1 + (Math.random() < (B.FishDouble || 0.1) + SV.Run.perk('FishBonus', 0) + SV.Run.level('fishing') * 0.005 ? 1 : 0);
    SV.Run.add('raw_fish', n);
    this.area.fish = Math.max(0, this.area.fish - 1);
    SV.run.stats.fish = (SV.run.stats.fish || 0) + n;
    this.xp('fishing', 25);
    SV.Input.hold(500); // fingers still tapping Reel!
    this.fishSay(n > 1 ? 'Two fish on one line! +2 raw fish' : 'Got it! +1 raw fish', SV.C.good);
    this.ui.toast(n > 1 ? 'Two fish!' : 'A fish!', SV.C.good);
  },
  updateFish(dt) {
    const B = SV.B();
    const f = this.fish;
    if (!f || this.panel !== 'fish') return;
    f.bob += dt;
    if (f.state === 'wait') {
      f.t -= dt;
      if (f.t <= 0) {
        if (this.area.fish > 0) {
          f.state = 'bite';
          f.t = this.biteWindow();
        } else {
          f.state = 'idle';
          this.fishSay('Nothing is biting. Try again later, or somewhere new.', SV.C.bad);
        }
      }
    } else if (f.state === 'bite') {
      f.t -= dt;
      if (f.t <= 0) {
        f.state = 'idle';
        this.fishSay('Too slow: it stole the bait.', SV.C.bad);
      }
    } else if (f.state === 'reel') {
      f.tension = Math.max(0, f.tension - (B.FishTensionDecay || 45) * dt);
      f.prog -= (B.FishEscapePerSec || 7) * dt;
      f.surge -= dt;
      if (f.surge <= 0) {
        // The fish pulls: the line jerks tight and it gains a little.
        f.tension += 22 + Math.random() * 14;
        f.prog -= 5;
        f.surge = 0.7 + Math.random() * 1.2;
      }
      if (f.tension >= 100) {
        f.state = 'idle';
        SV.Input.hold(500);
        this.fishSay('Snap! The line broke and the fish is gone. You tie a new hook.', SV.C.bad);
      } else if (f.prog <= 0) {
        f.state = 'idle';
        SV.Input.hold(500);
        this.fishSay('It slipped the hook.', SV.C.bad);
      } else if (f.prog >= 100) {
        this.landFish();
      }
    }
    if (!this.fish) return;
    // Status line.
    const say = { idle: this.fishMsg ? this.fishMsg[0] : 'Tap Cast to throw your line.', wait: 'Watch the float...', bite: 'It dips! Strike!', reel: 'Reel it in!' }[f.state];
    const col = f.state === 'bite' ? SV.C.bad : f.state === 'idle' && this.fishMsg ? this.fishMsg[1] : SV.C.accent;
    this.fishStatus.setText(say);
    this.fishStatus.setColor(col);
    this.fishStatus.setX(f.box.x + (f.box.w - this.fishStatus.getWidth()) / 2);
    if (f.state !== 'idle') this.fishMsg = null;
    // The float: bobs while waiting, dips under on a bite, pulled about while reeling.
    const w = this.fishWater;
    const o = this.fishFloat;
    o.clear();
    if (f.state !== 'idle') {
      let x = w.x + w.w / 2;
      let y = w.y + w.h / 2 + Math.sin(f.bob * 2.4) * 4;
      let dip = 0;
      if (f.state === 'bite') dip = 14 + Math.sin(f.bob * 30) * 4;
      if (f.state === 'reel') {
        x += Math.sin(f.bob * 3.1) * (w.w * 0.3) * (1 - f.prog / 110);
        y = w.y + w.h * 0.85 - (w.h * 0.6) * (f.prog / 100);
      }
      SV.fill(o, '255;255;255', 0.5);
      o.drawCircle(x, y + 12, 26 + Math.sin(f.bob * 4) * 3);
      SV.fill(o, '230;50;40', 1);
      o.drawCircle(x, y - 6 + dip, 12);
      SV.fill(o, '250;250;245', 1);
      o.drawCircle(x, y + 8 + dip, 10);
      if (f.state === 'bite') {
        o.setOutlineColor('255;255;255');
        o.setOutlineOpacity(220);
        o.setOutlineSize(3);
        o.setFillOpacity(0);
        o.drawCircle(x, y + 10, 40 + Math.sin(f.bob * 20) * 6);
        o.setOutlineSize(0);
      }
    }
    const len = (f.box.w - 76) / 100;
    this.fishProg.setScaleX(Math.max(0.001, (f.state === 'reel' ? SV.util.clamp(f.prog, 0, 100) : 0) * len / 100));
    this.fishLine.setScaleX(Math.max(0.001, (f.state === 'reel' ? SV.util.clamp(f.tension, 0, 100) : 0) * len / 100));
    if (f.state === 'idle') this.fishButton('Cast', () => this.cast());
  },
};

};
gdjs.MenuCode.userFunc0x129ed28 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: hunting with the spear and the bow (aiming, shots in flight, butchering) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area. Hold the action button to aim and release to shoot.
// Spear: the cone narrows while you hold; short range; it lands where it stops and you fetch it.
// Bow: hold to draw. A half-drawn arrow flies short and only wounds a deer; a full draw reaches
// far and hits hard, but hold it too long and your arm starts to shake (the cone widens again).
// Arrows can break. Only one shot is in the air at a time.
SV.Hunt = {
  // The weapon the action button uses: the chosen one if it can shoot, otherwise whatever can.
  currentWeapon() {
    const spear = SV.Run.count('spear') > 0;
    const bow = SV.Run.count('bow') > 0 && SV.Run.count('arrow') > 0;
    if (SV.run.weapon === 'bow' && bow) return 'bow';
    if (spear) return 'spear';
    if (bow) return 'bow';
    return null;
  },
  // Both weapons in the bag: the HUD shows a switch.
  toggleWeapon() {
    SV.run.weapon = this.currentWeapon() === 'bow' ? 'spear' : 'bow';
    if (SV.run.weapon === 'bow' && !SV.Run.count('arrow')) this.ui.toast('No arrows. Make some at camp (Craft).', SV.C.bad);
  },
  startAim() {
    const w = this.currentWeapon();
    if (!w || this.shot) return;
    this.aim = { t: 0, angle: SV.run.player.facing, w };
  },
  draw() {
    if (!this.aim || this.aim.w !== 'bow') return 1;
    return Math.min(1, this.aim.t / (SV.B().BowDrawSeconds || 1.1));
  },
  aimCone() {
    const B = SV.B();
    const min = Math.max(1.5, (B.AimMinCone || 4) - SV.Run.level('hunting') * (B.AimConePerLevel || 0.3) * 0.2);
    let deg;
    if (this.aim && this.aim.w === 'bow') {
      deg = SV.util.lerp(B.BowStartCone || 18, min, this.draw());
      const over = this.aim.t - (B.BowDrawSeconds || 1.1) - (B.BowSteadySeconds || 2.2);
      if (over > 0) deg += over * (B.BowShakeConePerSec || 8);
    } else {
      const t = this.aim ? Math.min(1, this.aim.t / (B.AimSeconds || 1.3)) : 0;
      deg = SV.util.lerp(B.AimStartCone || 26, min, t);
    }
    return (Math.min(40, deg * SV.Body.shake()) * Math.PI) / 180;
  },
  aimRange() {
    const B = SV.B();
    if (this.aim && this.aim.w === 'bow') return SV.util.lerp(B.BowMinRange || 240, B.BowRange || 760, this.draw());
    return B.SpearRange || 460;
  },
  aimLabel() {
    if (!this.aim) return '';
    if (this.aim.w === 'bow' && this.draw() < 1) return 'Drawing...';
    return 'Release!';
  },
  release() {
    const B = SV.B();
    const p = SV.run.player;
    const a = this.aim;
    if (!a) return;
    // A quick tap is not a shot (no wasted arrows or thrown spears by mistake).
    if (a.t < 0.15) {
      this.aim = null;
      this.view.drawAim(p, null);
      this.ui.toast(a.w === 'bow' ? 'Hold to draw the bow, release to shoot.' : 'Hold to aim, release to throw.');
      return;
    }
    const cone = this.aimCone();
    const range = this.aimRange();
    const draw = this.draw();
    this.aim = null;
    this.view.drawAim(p, null);
    const angle = a.angle + (Math.random() * 2 - 1) * cone;
    if (a.w === 'bow') {
      if (!SV.Run.count('arrow')) return;
      SV.Run.remove('arrow');
      SV.Run.use('bow');
      this.work(0.5);
      SV.Intro.note('throw');
      SV.Audio.play('bow');
      this.shot = { kind: 'arrow', x: p.x, y: p.y, angle, left: range, speed: (B.ArrowSpeed || 1500) * (0.6 + 0.4 * draw), dmg: draw >= 1 ? 2 : 1 };
    } else {
      if (!SV.Run.count('spear')) return;
      const snapped = SV.Run.use('spear', 1, true); // it flies, then lies broken
      SV.Run.remove('spear');
      this.work(1);
      SV.Intro.note('throw');
      SV.Audio.play('throw');
      this.shot = { kind: 'spear', x: p.x, y: p.y, angle, left: range, speed: B.SpearSpeed || 1000, dmg: 1, snapped };
    }
    this.view.drawShot(this.shot);
  },
  updateShot(dt) {
    const s = this.shot;
    if (!s) return;
    const a = this.area;
    const step = Math.min(s.left, s.speed * dt);
    s.x += Math.cos(s.angle) * step;
    s.y += Math.sin(s.angle) * step;
    s.left -= step;
    let land = s.left <= 0;
    const reach = s.kind === 'arrow' ? 8 : 12;
    let hitR = null;
    let hitD = null;
    let hitB = null;
    for (const r of a.rabbits) {
      if (r.state !== 'hidden' && SV.util.dist(s.x, s.y, r.x, r.y) < (SV.Animals.def().Radius || 14) + reach) hitR = r;
    }
    for (const d of a.deer || []) {
      if (SV.util.dist(s.x, s.y, d.x, d.y) < (SV.Deer.def().Radius || 26) + reach) hitD = d;
    }
    for (const b of a.beasts || []) {
      if (SV.util.dist(s.x, s.y, b.x, b.y) < (SV.Beasts.def(b.type).Radius || 24) + reach) hitB = b;
    }
    for (const o of a.objs) {
      if (o.solid && SV.util.dist(s.x, s.y, o.x, o.y) < (o.t === 'tree' ? 16 : o.r)) land = true;
    }
    if (s.x < 0 || s.y < 0 || s.x > a.size || s.y > a.size) land = true;
    this.view.drawShot(s);
    let kept = true; // the arrow or spear can be picked up again
    if (hitR || hitD || hitB) SV.Audio.play('hit');
    if (hitR) {
      const D = SV.Animals.def();
      SV.Animals.removeRabbit(a, hitR);
      this.view.removeRabbit(hitR);
      this.dropItem(D.Drop || 'raw_rabbit', hitR.x, hitR.y);
      SV.run.stats.caught++;
      this.xp('hunting', D.HuntXp || 30);
      this.ui.toast('Hit! Pick up the rabbit' + (s.kind === 'spear' && !s.snapped ? ' and your spear.' : '.'), SV.C.good);
      land = true;
    } else if (hitD) {
      const D = SV.Deer.def();
      const res = SV.Deer.hit(a, hitD, s.dmg);
      if (res === 'dead') {
        this.view.removeDeer(hitD);
        this.view.addObj(a.objs[a.objs.length - 1]);
        SV.run.stats.deer = (SV.run.stats.deer || 0) + 1;
        this.xp('hunting', D.HuntXp || 70);
        this.ui.toast('The deer is down! Butcher it with a knife.', SV.C.good);
      } else {
        this.xp('hunting', 10);
        this.ui.toast(s.dmg < 2 && s.kind === 'arrow' ? 'A weak shot: it is wounded. Follow the blood.' : 'Hit! It is wounded. Follow the blood trail.', SV.C.accent);
        // An arrow in a running deer is gone; a spear shakes loose.
        if (s.kind === 'arrow') kept = false;
      }
      land = true;
    } else if (hitB) {
      const D = SV.Beasts.def(hitB.type);
      const res = SV.Beasts.hit(a, hitB, s.dmg);
      if (res === 'dead') {
        this.view.removeBeast(hitB);
        this.view.addObj(a.objs[a.objs.length - 1]);
        SV.run.stats.beasts = (SV.run.stats.beasts || 0) + 1;
        this.xp('hunting', D.HuntXp || 50);
        this.ui.toast('The ' + D.Name.toLowerCase() + ' is down!' + (D.Kind === 'pack' ? ' The rest of the pack runs.' : ''), SV.C.good);
      } else {
        this.xp('hunting', 10);
        const what = { pack: 'Yelping, the wolves scatter into the dark.', charger: hitB.state === 'flee' ? 'Hit! It runs, badly hurt.' : 'Hit! It turns on you... get out of the way!', shy: 'Hit! It is away.' };
        this.ui.toast(what[D.Kind] || 'Hit!', D.Kind === 'charger' && hitB.state === 'charge' ? SV.C.bad : SV.C.accent);
        if (s.kind === 'arrow') kept = false;
      }
      land = true;
    }
    if (land) {
      this.shot = null;
      this.view.drawShot(null);
      if (s.kind === 'arrow' && kept && Math.random() < (SV.B().ArrowBreak || 0.25)) {
        kept = false;
        this.ui.toast('The arrow broke.');
      }
      if (s.snapped) {
        kept = false;
        this.ui.toast('Your spear snapped. Make a new one at camp (Craft).', SV.C.bad);
      }
      if (kept) this.dropItem(s.kind === 'arrow' ? 'arrow' : 'spear', s.x, s.y);
      if (!hitR && !hitD && !hitB) this.ui.toast(s.kind === 'arrow' ? (kept ? 'Missed. Fetch your arrow.' : 'Missed.') : s.snapped ? 'Missed.' : 'Missed. Go and get your spear.');
    }
  },
  butcher(o) {
    if (!SV.Run.hasFlag('Knife')) {
      this.ui.toast('You need a knife to butcher it. (Craft a stone knife from 2 stones.)', SV.C.bad);
      return;
    }
    SV.Run.useFlag('Knife', (SV.B().Wear || {}).KnifeButcher || 2);
    const D = o.beast ? SV.Beasts.def(o.beast) : SV.Deer.def();
    const got = [];
    const meat = o.beast ? o.meat || 0 : o.meat || D.DropQty || 3;
    if (D.Drop && meat) {
      SV.Run.add(D.Drop, meat);
      got.push('+' + meat + ' ' + SV.item(D.Drop).Name.toLowerCase());
    }
    if (D.Hide) {
      SV.Run.add(D.Hide);
      got.push('+1 ' + SV.item(D.Hide).Name.toLowerCase());
    }
    this.removeObj(o);
    this.work(D.Kind === 'shy' ? 2 : 4);
    SV.Run.advance(o.beast === 'bear' ? 1 : 0.5);
    this.xp('hunting', D.ButcherXp || 15);
    const w = SV.Run.weight();
    this.ui.toast(got.join(', ') + ' (' + SV.util.kg(w) + ' kg carried)', SV.C.good);
    if (w > SV.Run.carryLimit()) this.ui.toast('Heavy! Too much to carry fast. Cook, smoke or drop some.', SV.C.bad);
  },
  beastEvents() {
    const near = (b) => SV.util.dist(b.x, b.y, SV.run.player.x, SV.run.player.y) < 700;
    return {
      spawn: (b) => this.view.addBeast(b),
      leave: (b) => this.view.removeBeast(b),
      howl: () => {
        SV.Audio.play('wolf_howl', 0.9);
        this.ui.toast('Wolves howl somewhere close. Get back to your fire!', SV.C.bad);
      },
      alert: (b) => SV.Audio.playAt(b.type === 'bear' ? 'bear_growl' : 'boar_grunt', b.x, b.y),
      charge: (b) => SV.Audio.playAt(b.type === 'bear' ? 'bear_roar' : 'boar_squeal', b.x, b.y),
      lunge: (b) => SV.Audio.playAt('wolf_growl', b.x, b.y, 0.8),
      flee: (b) => SV.Audio.playAt('flap', b.x, b.y, 0.6),
      bite: (b, n) => {
        SV.Audio.play('hurt');
        SV.Audio.play({ wolf: 'wolf_snarl', boar: 'boar_grunt', bear: 'bear_roar' }[b.type] || 'hurt', 0.9);
        SV.Body.wound(n, b.type);
        this.shake = 0.35;
        const say = { wolf: 'A wolf bites you!', boar: 'The boar slams into you!', bear: 'The bear swipes you!' };
        this.ui.toast((say[b.type] || 'You are hurt!') + ' Health -' + n, SV.C.bad);
      },
      pit: (trap, b) => {
        this.view.removeBeast(b);
        this.view.drawTraps();
        const c = this.area.objs[this.area.objs.length - 1];
        if (c && c.t === 'carcass') this.view.addObj(c);
        this.xp('trapping', SV.B().DeerTrapXp || 60);
        this.ui.toast(near(trap) ? 'The ' + SV.Beasts.def(b.type).Name.toLowerCase() + ' crashed into your pit!' : 'A crash of branches, then silence...', SV.C.good);
      },
    };
  },
  deerEvents() {
    const near = (t) => SV.util.dist(t.x, t.y, SV.run.player.x, SV.run.player.y) < 700;
    return {
      flee: (d) => SV.Audio.playAt('flap', d.x, d.y, 0.7),
      bed: () => {},
      snared: (trap, d) => {
        this.view.removeDeer(d);
        this.view.drawTraps();
        this.ui.toast(near(trap) ? 'The deer snare snaps tight round a leg!' : 'Far off, something thrashes in the brush...', SV.C.good);
        if (near(trap)) this.ui.toast('Finish it with a knife before it tears free.', SV.C.accent);
      },
      pit: (trap, d) => {
        this.view.removeDeer(d);
        this.view.drawTraps();
        const c = this.area.objs[this.area.objs.length - 1];
        if (c && c.t === 'carcass') this.view.addObj(c);
        this.xp('trapping', SV.B().DeerTrapXp || 60);
        this.ui.toast(near(trap) ? 'Crash! The deer went straight into your pit.' : 'A crash of branches, then silence...', SV.C.good);
      },
      sprung: (trap) => {
        this.view.drawTraps();
        if (near(trap)) this.ui.toast('The deer kicked free of the snare loop and bolted.', SV.C.bad);
      },
      escaped: (trap) => {
        this.view.drawTraps();
        if (near(trap)) this.ui.toast('The deer tore the snare loose and is gone!', SV.C.bad);
      },
    };
  },
};

};
gdjs.MenuCode.userFunc0x15b1b58 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: panels of the Area scene (camp, bag, crafting, skills, fire lighting, travel, end) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Mixed into SV.Area (src/11_area.js). Only one panel is open at a time (this.panel).
SV.Panels = {
  closePanel() {
    this.ui.clear('panel');
    this.ui.clear('fishbtn');
    this.fish = null;
    this.fishBtnLabel = null;
    this.panel = null;
  },
  // A panel box filling most of the screen; returns {x, y (content top), w, bottom}.
  openPanel(name, title, h) {
    this.closePanel();
    this.panel = name;
    const W = this.ui.W();
    const H = this.ui.H();
    this.ui.blocker('panel', 100, 0.45);
    const w = Math.min(680, W - 32);
    const x = (W - w) / 2;
    h = Math.min(h || H - 220, H - 200);
    const y = Math.max(300, (H - h) / 2 + 60);
    h = Math.min(h, H - y - 20);
    const top = this.ui.panel('panel', title, x, y, w, h, 101);
    return { x: x + 20, y: top, w: w - 40, bottom: y + h - 20, px: x, pw: w };
  },
  // Buttons in a two-column grid. items: [{tag, label, sub, onTap, disabled, color}]
  grid(box, items, y, rowH, size) {
    rowH = rowH || 100;
    const gap = 12;
    const cw = (box.w - gap) / 2;
    items.forEach((it, i) => {
      const cx = box.x + (i % 2) * (cw + gap);
      const cy = y + Math.floor(i / 2) * (rowH + gap);
      this.ui.button(it.tag, it.label, cx, cy, cw, rowH, it.onTap, 'panel', 110,
        { size: size || 26, sub: it.sub, disabled: it.disabled, color: it.color });
    });
    return y + Math.ceil(items.length / 2) * (rowH + gap);
  },
  needsText(needs) {
    return Object.entries(needs || {}).map(([id, n]) => SV.Run.count(id) + '/' + n + ' ' + SV.item(id).Name.toLowerCase()).join(', ');
  },
  shelterNeeds() {
    const base = (SV.data.camp.Shelter || {}).Needs || {};
    const off = SV.Run.perk('ShelterDiscount', 0);
    const out = {};
    for (const [k, v] of Object.entries(base)) out[k] = Math.max(1, Math.round(v * (1 - off)));
    return out;
  },
  // ---------- camp ----------
  cycleSound() {
    const S = SV.Audio.settings();
    if (S.sound && S.music) SV.Audio.toggle('music');
    else if (S.sound) SV.Audio.toggle('sound');
    else {
      SV.Audio.toggle('sound');
      if (!S.music) SV.Audio.toggle('music');
    }
    this.openCamp();
  },
  openCamp() {
    const a = this.area;
    const C = SV.data.camp;
    const B = SV.B();
    const box = this.openPanel('camp', 'Camp', 860);
    const fire = a.fire;
    const items = [];
    if (!fire.built) {
      const n = (C.Fire || {}).Needs || {};
      items.push({ tag: 'camp:buildfire', label: 'Build fire pit', sub: this.needsText(n), disabled: !SV.Run.has(n), onTap: () => this.buildFire() });
    } else if (!fire.lit) {
      const m = SV.Run.count('matches');
      const ways = this.fireWays();
      const how = ways.length > 1 ? 'Choose how' : !ways.length ? 'Craft a bow drill' : ways[0].id === 'match' ? 'Use a match (' + m + ' left)' : ways[0].label;
      items.push({ tag: 'camp:light', label: 'Light fire', sub: how, onTap: () => this.lightFire(), color: '110;70;34', disabled: !ways.length });
    } else {
      items.push({ tag: 'camp:addstick', label: 'Add a stick', sub: 'Burns ' + (Math.round(fire.fuel * 10) / 10) + ' h · have ' + SV.Run.count('stick'),
        disabled: !SV.Run.count('stick') || fire.fuel >= (B.FireMaxHours || 10), onTap: () => this.addFuel('stick') });
    }
    if (fire.lit && SV.Run.count('log')) {
      items.push({ tag: 'camp:addlog', label: 'Add a log', sub: '+' + (B.FireLogHours || 4) + ' h · have ' + SV.Run.count('log'),
        disabled: fire.fuel >= (B.FireMaxHours || 10), onTap: () => this.addFuel('log') });
    }
    if (!a.shelter) {
      const n = this.shelterNeeds();
      items.push({ tag: 'camp:shelter', label: 'Build lean-to', sub: this.needsText(n), disabled: !SV.Run.has(n), onTap: () => this.buildShelter() });
    }
    items.push({ tag: 'camp:cook', label: 'Cooking fire', sub: fire.built ? this.cookNote() : 'Build a fire pit first',
      disabled: !fire.built, onTap: () => this.openCook(), color: fire.cook.some((s) => this.cookInfo(s).state !== 'raw') ? '110;70;34' : null });
    const rackDone = a.rack && a.rack.items.filter((s) => s.t >= (B.SmokeHours || 4)).length;
    items.push({ tag: 'camp:rack', label: 'Smoking rack', sub: !a.rack ? 'Light food for travel' : rackDone ? rackDone + ' ready' : a.rack.items.length + ' / ' + (B.SmokeSlots || 4) + ' hanging',
      disabled: !fire.built, onTap: () => this.openRack() });
    items.push({ tag: 'camp:craft', label: 'Craft / Bag', sub: 'Make things, eat, drink', onTap: () => this.openCraft() });
    items.push({ tag: 'camp:rest', label: 'Rest', sub: 'Choose how long', onTap: () => this.openRest() });
    const canSleep = SV.run.hour >= (C.SleepFromHour || 19) || SV.run.hour < (C.SleepUntilHour || 7) || SV.run.player.energy < 40;
    items.push({ tag: 'camp:sleep', label: 'Sleep', sub: !canSleep ? 'At night or when tired' : fire.cook.length ? 'Your food will burn!' : SV.Weather.raining() && !a.shelter ? 'You will get soaked' : 'Until morning', disabled: !canSleep,
      onTap: () => this.sleep(null, true) });
    items.push({ tag: 'camp:skills', label: 'Skills', sub: 'Your levels', onTap: () => this.openSkills() });
    if (!SV.Intro.canTravel()) items.push({ tag: 'camp:travel', label: 'Travel on', sub: 'Later in the intro', disabled: true });
    else items.push({ tag: 'camp:travel', label: 'Travel on', sub: SV.Travel.knownText(), onTap: () => this.openTravel(), color: '60;80;100' });
    // Sound: all on -> music off -> all off -> all on (the same switches as on the title screen).
    const S = SV.Audio.settings();
    items.push({ tag: 'camp:sound', label: 'Sound: ' + (S.sound ? (S.music ? 'On' : 'No music') : 'Off'),
      sub: S.sound ? (S.music ? 'Tap: music off' : 'Tap: all off') : 'Tap: sound and music on', onTap: () => this.cycleSound() });
    const care = this.careState();
    if (care) items.push({ tag: 'camp:care', label: 'Care package', sub: care.sub, disabled: !care.can, onTap: () => this.callCare(), color: care.can ? '96;70;110' : null });
    items.push({ tag: 'camp:menu', label: 'Save & quit', sub: this.quitNote(), onTap: () => this.quit() });
    let y = this.grid(box, items, box.y, items.length > 12 ? 80 : items.length > 10 ? 88 : 96);
    this.ui.button('camp:forage', 'Forage', box.x, Math.min(box.bottom - 100, y + 6), box.w, 100, () => this.closePanel(), 'panel', 110,
      { size: 36, color: '90;110;50', sub: 'Leave camp to gather and hunt' });
  },
  quitNote() {
    return 'Continue from here';
  },
  quit() {
    if (SV.run.tutorial) {
      SV.Intro.skip(this);
      return;
    }
    const s = SV.Run.difficulty().Save;
    if (s !== 'sleep') SV.Run.save(); // a checkpoint too, when in fair shape
    SV.Run.saveResume();
    this.leaving = true;
    SV.Platform.interstitial('menu');
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
  },
  buildFire() {
    const C = SV.data.camp.Fire || {};
    if (!SV.Run.has(C.Needs)) return;
    SV.Run.spend(C.Needs);
    this.area.fire.built = true;
    this.work(2);
    this.view.drawCamp();
    this.ui.toast('Fire pit ready. Now light it.', SV.C.good);
    this.openCamp();
  },
  // The ways you can light a fire now: flint and steel, a match, the bow drill.
  fireWays() {
    const ways = [];
    const pct = (id) => {
      const l = SV.Run.wearLeft(id);
      return l !== null && l < 1 ? ' · ' + Math.round(l * 100) + '% left' : '';
    };
    const steel = SV.Run.toolFor('FireSteel');
    if (steel) ways.push({ id: 'steel', label: 'Flint and steel', sub: 'Sparks every time' + pct(steel) });
    const m = SV.Run.count('matches');
    if (m) ways.push({ id: 'match', label: 'Match', sub: m + ' left' });
    const drill = SV.Run.toolFor('FireDrill');
    if (drill) ways.push({ id: 'drill', label: 'Bow drill', sub: 'Hard work, may fail' + pct(drill) });
    return ways;
  },
  // how: 'steel', 'match' or 'drill'. Without it: the only way there is, or a choice when there are several.
  lightFire(how) {
    const ways = this.fireWays();
    if (!how) {
      if (ways.length > 1) {
        this.openLight();
        return;
      }
      how = ways.length ? ways[0].id : null;
    }
    const back = () => (this.panel === 'cook' ? this.openCook() : this.openCamp());
    if (how === 'steel' && SV.Run.hasFlag('FireSteel')) {
      // Flint and steel: sparks every time, but they struggle in the rain like a match.
      this.work(0.5);
      SV.Run.useFlag('FireSteel');
      if (SV.Weather.wetFire(this.area) && Math.random() < (SV.Weather.W().MatchFailRain || 0.5)) {
        this.ui.toast('Sparks hiss out on the wet tinder. Try again, or build a lean-to.', SV.C.bad);
        back();
        return;
      }
      this.fireLit('steel');
      return;
    }
    if (how === 'match' && SV.Run.count('matches')) {
      SV.Run.remove('matches');
      if (SV.Weather.wetFire(this.area) && Math.random() < (SV.Weather.W().MatchFailRain || 0.5)) {
        this.ui.toast('The match fizzles out in the rain. A lean-to would keep it dry.', SV.C.bad);
        back();
        return;
      }
      this.fireLit(true);
      return;
    }
    if (how === 'drill' && SV.Run.hasFlag('FireDrill')) {
      this.openFirePlow();
      return;
    }
    this.ui.toast('No matches: craft a bow drill (2 sticks, 1 cordage) to make fire by friction.', SV.C.bad);
  },
  // Pick how to light it.
  openLight() {
    const from = this.panel;
    const box = this.openPanel('light', 'Light the fire', 640);
    let y = box.y;
    const t = this.ui.text('How do you want to light it?' + (SV.Weather.wetFire(this.area) ? ' The rain makes every way harder.' : ''), box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 16;
    for (const w of this.fireWays()) {
      this.ui.button('light:' + w.id, w.label, box.x, y, box.w, 100, () => this.lightFire(w.id), 'panel', 110, { size: 30, sub: w.sub, color: '110;70;34' });
      y += 112;
    }
    this.ui.button('light:back', 'Back', box.x, box.bottom - 90, box.w, 84, () => (from === 'cook' ? this.openCook() : this.openCamp()), 'panel', 110, { size: 28 });
  },
  fireLit(match) {
    SV.Audio.play('ignite');
    const B = SV.B();
    const f = this.area.fire;
    f.lit = true;
    f.fuel = Math.max(f.fuel, (B.FireStickHours || 0.75) * 3);
    this.xp('firecraft', (SV.data.camp.Fire || {}).Xp || 20);
    this.ui.toast(match === 'steel' ? 'A shower of sparks, and the tinder catches. Your fire is burning.' : match ? 'The match catches. Your fire is burning.' :
      'Smoke, then a flame! Your fire is burning.', SV.C.good);
    this.view.drawCamp();
    this.openCamp();
  },
  addFuel(id) {
    const B = SV.B();
    if (!SV.Run.count(id)) return;
    SV.Run.remove(id);
    const f = this.area.fire;
    f.fuel = Math.min(B.FireMaxHours || 10, f.fuel + (id === 'log' ? B.FireLogHours || 4 : B.FireStickHours || 0.75));
    this.openCamp();
  },
  buildShelter() {
    const n = this.shelterNeeds();
    if (!SV.Run.has(n)) return;
    SV.Run.spend(n);
    this.area.shelter = true;
    this.work(6);
    this.xp('building', (SV.data.camp.Shelter || {}).Xp || 40);
    this.view.drawCamp();
    this.ui.toast('Your lean-to keeps off the wind and rain (+' + (SV.B().ShelterWarmth || 7) + '°C in camp).', SV.C.good);
    this.openCamp();
  },
  // ---------- bow drill: saw fast enough to make an ember (the panel keeps its old name, fireplow) ----------
  openFirePlow() {
    const B = SV.B();
    const box = this.openPanel('fireplow', 'Bow drill', 700);
    this.plow = { heat: 0, time: B.FirePlowSeconds || 12, box };
    this.ui.text('Tap Saw! as fast as you can. Keep the heat up until the ember glows, then hope it catches.' + (SV.Weather.wetFire(this.area) ? ' The rain makes it harder.' : ''), box.x, box.y, 26, SV.C.text, 'panel', 110,
      { w: box.w, wrap: true });
    this.ui.rect(box.x, box.y + 110, box.w, 50, '0;0;0', 0.6, 'panel', 105, 10);
    this.plowFill = SV.paint(this.scene, 'UI', box.x + 4, box.y + 114, 106, (o) => {
      SV.fill(o, '240;120;40', 1);
      o.drawRectangle(0, 0, 100, 42);
    });
    this.ui.add(this.plowFill, 'panel');
    this.plowText = this.ui.text('', box.x, box.y + 180, 26, SV.C.quiet, 'panel', 110);
    this.ui.button('plow:rub', 'Saw!', box.x + box.w / 2 - 150, box.y + 240, 300, 200, () => this.rub(), 'panel', 110,
      { size: 48, color: '130;80;36' });
    this.ui.button('plow:stop', 'Give up', box.x + box.w / 2 - 110, box.y + 470, 220, 80, () => this.openCamp(), 'panel', 110, { size: 26 });
    this.updatePlow(0);
  },
  rub() {
    const B = SV.B();
    if (!this.plow) return;
    this.plow.heat += ((B.FirePlowHeatPerTap || 7) + SV.Run.level('firecraft') * (B.FirePlowHeatPerLevel || 0.35)) *
      (SV.Weather.wetFire(this.area) ? SV.Weather.W().PlowRain || 0.7 : 1);
    this.work(0.25);
  },
  updatePlow(dt) {
    const B = SV.B();
    const pl = this.plow;
    if (!pl || this.panel !== 'fireplow') return;
    pl.time -= dt;
    pl.heat = Math.max(0, pl.heat - (B.FirePlowCoolPerSec || 22) * dt * (SV.run.player.energy < 20 ? 1.4 : 1));
    this.plowFill.setScaleX(Math.max(0.001, (Math.min(100, pl.heat) / 100) * ((pl.box.w - 8) / 100)));
    this.plowText.setText('Heat ' + Math.round(Math.min(100, pl.heat)) + '%   ·   ' + Math.max(0, Math.ceil(pl.time)) + ' s');
    if (pl.heat >= 100 || pl.time <= 0) SV.Input.hold(700); // fingers still tapping Saw!
    if (pl.heat >= 100) {
      this.plow = null;
      // The ember glows; it may still not catch the tinder (less often with skill, more in the rain).
      const F = B.DrillFail || {};
      let fail = Math.max(F.Min || 0.1, (F.Base || 0.4) - SV.Run.level('firecraft') * (F.PerLevel || 0.015));
      if (SV.Weather.wetFire(this.area)) fail += F.Rain || 0.15;
      if (SV.testDrill !== undefined) fail = SV.testDrill; // play-tests
      SV.Run.useFlag('FireDrill');
      if (Math.random() < fail) {
        this.xp('firecraft', 6);
        this.ui.toast('The ember glowed, then died in the tinder. Try again.', SV.C.bad);
        this.openCamp();
        return;
      }
      this.fireLit(false);
    } else if (pl.time <= 0) {
      this.plow = null;
      this.xp('firecraft', 4);
      this.ui.toast('The ember died. Rest a moment and try again.', SV.C.bad);
      this.openCamp();
    }
  },
  // ---------- resting: choose how long (Balance.RestHours) ----------
  openRest() {
    const R = SV.B().RestHours || {};
    const step = R.Step || 0.5;
    this.restHours = SV.util.clamp(this.restHours || R.Default || 1, R.Min || 0.5, R.Max || 4);
    const box = this.openPanel('rest', 'Rest', 640);
    const per = SV.B().RestEnergyPerHour || 8;
    let y = box.y;
    const t = this.ui.text('Sit by the fire and get your strength back. Time passes: you still get hungry and thirsty.', box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 24;
    const h = this.restHours;
    const fmt = (x) => (x >= 1 ? x + ' h' : Math.round(x * 60) + ' min');
    this.ui.button('rest:minus', '-', box.x, y, 120, 110, () => { this.restHours = h - step; this.openRest(); }, 'panel', 110, { size: 48, disabled: h <= (R.Min || 0.5) });
    this.ui.button('rest:plus', '+', box.x + box.w - 120, y, 120, 110, () => { this.restHours = h + step; this.openRest(); }, 'panel', 110, { size: 48, disabled: h >= (R.Max || 4) });
    this.ui.text(fmt(h), box.x + 130, y + 14, 44, SV.C.text, 'panel', 110, { w: box.w - 260, align: 'center' });
    const gain = Math.round(per * h);
    const p = SV.run.player;
    this.ui.text('Energy +' + gain + ' (now ' + Math.round(p.energy) + '%)', box.x + 130, y + 70, 22, SV.C.quiet, 'panel', 110, { w: box.w - 260, align: 'center' });
    y += 140;
    this.ui.button('rest:go', 'Rest ' + fmt(h), box.x, y, box.w, 100, () => this.sleep(h, false), 'panel', 110, { size: 32, color: '90;110;50', disabled: p.energy >= 100 });
    this.ui.button('rest:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  // Tabs at the top of the craft and bag panels (in camp): switch between them.
  craftBagTabs(box, on) {
    const w = (box.w - 12) / 2;
    const tab = (tag, label, x, active, fn) => this.ui.button(tag, label, x, box.y, w, 64, fn, 'panel', 110,
      { size: 26, color: active ? '90;110;50' : SV.C.panel2, outline: active ? SV.C.accent : null });
    tab('tab:craft', 'Craft', box.x, on === 'craft', () => this.openCraft());
    tab('tab:bag', 'Bag', box.x + w + 12, on === 'bag', () => this.openBag(0));
    return box.y + 78;
  },
  // ---------- crafting ----------
  // Some recipes need a tool (a knife) and take time; a profession perk can skip the level.
  recipeState(r) {
    const known = SV.Run.level(r.Skill) >= (r.Level || 1) || (r.Perk && SV.Run.perk(r.Perk, false));
    const tool = !r.Tool || SV.Run.hasFlag(r.Tool);
    return { known, tool, can: known && tool && SV.Run.has(SV.Run.needs(r)) };
  },
  openCraft(page) {
    this.craftPage = page === undefined ? this.craftPage || 0 : page;
    const box = this.openPanel('craft', 'Craft', 1060);
    const list = SV.data.recipes;
    let y = this.craftBagTabs(box, 'craft');
    // As many recipes as fit between the tabs and the page buttons.
    const per = Math.max(3, Math.min(6, Math.floor((box.bottom - 186 - y) / 114)));
    const pages = Math.ceil(list.length / per);
    this.craftPage = SV.util.clamp(this.craftPage, 0, pages - 1);
    for (const r of list.slice(this.craftPage * per, this.craftPage * per + per)) {
      const st = this.recipeState(r);
      const skill = (SV.byId(SV.data.skills, r.Skill) || {}).Name || r.Skill;
      let sub = !st.known ? 'Needs ' + skill + ' level ' + r.Level : this.needsText(SV.Run.needs(r));
      if (st.known && r.Tool) sub += st.tool ? '' : ' · needs a ' + r.Tool.toLowerCase();
      if (st.known && r.Hours) sub += ' · ' + (r.Hours >= 1 ? r.Hours + ' h' : Math.round(r.Hours * 60) + ' min');
      this.ui.button('craft:' + r.Id, SV.item(r.Makes).Name + (r.Qty > 1 ? ' ×' + r.Qty : ''), box.x, y, box.w, 104, () => this.craft(r), 'panel', 110,
        { size: 30, sub, disabled: !st.can, align: 'left' });
      y += 114;
    }
    if (pages > 1) {
      this.ui.button('craft:prev', '<', box.x, box.bottom - 186, 120, 80, () => this.openCraft(this.craftPage - 1), 'panel', 110, { disabled: this.craftPage === 0 });
      this.ui.text((this.craftPage + 1) + ' / ' + pages, box.x + box.w / 2 - 30, box.bottom - 164, 26, SV.C.quiet, 'panel', 110);
      this.ui.button('craft:next', '>', box.x + box.w - 120, box.bottom - 186, 120, 80, () => this.openCraft(this.craftPage + 1), 'panel', 110, { disabled: this.craftPage >= pages - 1 });
    }
    this.ui.button('craft:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  craft(r) {
    if (!this.recipeState(r).can) return;
    SV.Run.spend(SV.Run.needs(r));
    if (r.Tool) SV.Run.useFlag(r.Tool, (SV.B().Wear || {}).KnifeCraft || 1);
    SV.Audio.play('craft');
    SV.Run.add(r.Makes, r.Qty || 1);
    SV.run.stats.crafted++;
    this.work(1 + (r.Hours || 0) * 2);
    this.xp(r.Skill, r.Xp || 10);
    if (r.Hours) {
      for (const m of this.passTime(r.Hours)) this.ui.toast(m, SV.C.bad);
      if (SV.Body.dead()) {
        this.die();
        return;
      }
    }
    this.ui.toast('Made: ' + SV.item(r.Makes).Name + (r.Qty > 1 ? ' ×' + r.Qty : '') + (r.Hours ? ' (' + r.Hours + ' h)' : ''), SV.C.good);
    if (r.Makes === 'bow') this.ui.toast('Hold the action button to draw, release to shoot.', SV.C.accent);
    this.openCraft();
  },
  // ---------- skills ----------
  openSkills() {
    const box = this.openPanel('skills', 'Skills', 1020);
    let y = box.y;
    for (const s of SV.data.skills) {
      const lvl = SV.Run.level(s.Id);
      const xp = SV.run.skills[s.Id] || 0;
      const a = SV.Run.xpFor(lvl);
      const b = SV.Run.xpFor(lvl + 1);
      const frac = b > a ? (xp - a) / (b - a) : 1;
      this.ui.text(s.Name, box.x, y, 26, SV.C.text, 'panel', 110);
      this.ui.text('Lv ' + lvl, box.x + box.w * 0.42, y, 26, SV.C.accent, 'panel', 110);
      this.ui.rect(box.x + box.w * 0.6, y + 6, box.w * 0.4, 20, '0;0;0', 0.6, 'panel', 105, 6);
      this.ui.rect(box.x + box.w * 0.6 + 2, y + 8, Math.max(2, (box.w * 0.4 - 4) * frac), 16, '120;180;90', 1, 'panel', 106, 5);
      y += 56;
    }
    this.ui.button('skills:back', 'Back', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  // ---------- bag ----------
  openBag(page) {
    this.bagPage = page || 0;
    const inCamp = SV.World.inCamp(this.area, SV.run.player.x, SV.run.player.y);
    const box = this.openPanel('bag', 'Bag  ' + SV.util.kg(SV.Run.weight()) + ' / ' + SV.Run.carryLimit() + ' kg', 1060);
    const ids = Object.keys(SV.run.inv).sort((a, b) => SV.item(a).Name.localeCompare(SV.item(b).Name));
    // In camp the bag shares its panel with Craft (tabs at the top) and goes back to the camp menu.
    let y = inCamp ? this.craftBagTabs(box, 'bag') : box.y;
    const per = Math.max(3, Math.min(6, Math.floor((box.bottom - 186 - y) / 98)));
    const pages = Math.max(1, Math.ceil(ids.length / per));
    this.bagPage = Math.min(this.bagPage, pages - 1);
    if (!ids.length) this.ui.text('Your bag is empty.', box.x, y, 28, SV.C.quiet, 'panel', 110);
    const knows = SV.Run.perk('KnowsPlants', false) || SV.Run.level('foraging') >= 15;
    for (const id of ids.slice(this.bagPage * per, this.bagPage * per + per)) {
      const it = SV.item(id);
      const n = SV.Run.count(id);
      const acts = [];
      if (it.Kcal) acts.push(['Eat', () => this.eat(id)]);
      if (it.Drink) acts.push(['Drink', () => this.drinkBottle(id)]);
      if (it.Heal) acts.push(['Use', () => this.useHeal(id)]);
      if (it.Trap && !inCamp) acts.push([it.Trap === 'pit' ? 'Dig pit' : 'Set here', () => this.setSnare(id)]);
      acts.push(['Drop', () => this.drop(id)]);
      const actW = acts.reduce((t, [label]) => t + (label.length > 5 ? 128 : 96) + 8, 0);
      this.ui.rect(box.x, y, box.w, 88, SV.C.panel2, 0.9, 'panel', 104, 10);
      this.ui.add(SV.paint(this.scene, 'UI', box.x + 30, y + 44, 106, (o) => {
        SV.fill(o, it.Color || '200;200;200', 1);
        o.drawCircle(0, 0, 16);
      }), 'panel');
      // The name gets all the room up to the buttons; a long one wraps onto two lines rather than shrinking.
      const nameW = box.w - 58 - actW - 4;
      const name = it.Name + (n > 1 ? '  ×' + n : '');
      let nt = this.ui.text(name, box.x + 58, y + 10, 26, SV.C.text, 'panel', 110, { w: nameW });
      const two = nt.getCharacterSize() < 22;
      if (two) {
        const g = this.ui.groups.panel;
        g.splice(g.indexOf(nt), 1);
        nt.deleteFromScene();
        nt = this.ui.text(name, box.x + 58, y + 4, 22, SV.C.text, 'panel', 110, { w: nameW, wrap: true });
      }
      const info = [SV.util.kg((it.Kg || 0) * n) + ' kg'];
      if (it.Kcal) info.push(it.Kcal + ' kcal');
      if (knows && it.Poison) info.splice(1, 1, 'poisonous'); // its kcal do not matter then
      const left = SV.Run.wearLeft(id);
      if (left !== null && left < 1) info.push(Math.round(left * 100) + '% left');
      this.ui.text(info.join(' · '), box.x + 58, two ? y + 4 + nt.getHeight() + 2 : y + 50, 20, knows && it.Poison ? SV.C.bad : SV.C.quiet, 'panel', 110, { w: nameW });
      let bx = box.x + box.w;
      for (const [label, fn] of acts.reverse()) {
        const bw = label.length > 5 ? 128 : 96;
        bx -= bw + 8;
        this.ui.button('bag:' + label.toLowerCase().replace(' ', '') + ':' + id, label, bx, y + 12, bw, 64, fn, 'panel', 110, { size: 22 });
      }
      y += 98;
    }
    if (pages > 1) {
      this.ui.button('bag:prev', '<', box.x, box.bottom - 180, 120, 76, () => this.openBag(this.bagPage - 1), 'panel', 110, { disabled: this.bagPage === 0 });
      this.ui.text((this.bagPage + 1) + ' / ' + pages, box.x + box.w / 2 - 30, box.bottom - 160, 26, SV.C.quiet, 'panel', 110);
      this.ui.button('bag:next', '>', box.x + box.w - 120, box.bottom - 180, 120, 76, () => this.openBag(this.bagPage + 1), 'panel', 110, { disabled: this.bagPage >= pages - 1 });
    }
    if (inCamp) this.ui.button('bag:close', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
    else this.ui.button('bag:close', 'Close', box.x, box.bottom - 90, box.w, 84, () => this.closePanel(), 'panel', 110, { size: 28 });
  },
  eat(id) {
    SV.Audio.play('eat');
    for (const m of SV.Body.eat(id)) this.ui.toast(m, m.startsWith('+') ? SV.C.good : SV.C.bad);
    this.openBag(this.bagPage);
  },
  drinkBottle(id) {
    const it = SV.item(id);
    SV.Run.remove(id);
    SV.Run.add(it.Empties || 'bottle_empty');
    SV.Audio.play('water');
    const m = SV.Body.drink(it.Drink || 40, it.Unsafe ? 1 - (SV.Run.map().CreekSafe || 0.85) : 0);
    this.ui.toast(m || 'Water +' + (it.Drink || 40) + '%', m ? SV.C.bad : SV.C.good);
    if (it.Cures && SV.run.player.sick > 0) {
      SV.run.player.sick = 0;
      this.xp('medicine', 10);
      this.ui.toast('The bitter tea settles your stomach. You feel better.', SV.C.good);
    }
    this.openBag(this.bagPage);
  },
  useHeal(id) {
    if (SV.run.player.health >= 100) {
      this.ui.toast('You are not hurt.');
      return;
    }
    this.ui.toast(SV.Body.heal(id), SV.C.good);
    this.xp('medicine', 8);
    this.openBag(this.bagPage);
  },
  setSnare(id) {
    const p = SV.run.player;
    const B = SV.B();
    if (SV.World.inWater(this.area, p.x, p.y)) {
      this.ui.toast('Not in the water.', SV.C.bad);
      return;
    }
    const kind = SV.item(id).Trap === 'deer' ? 'deer' : SV.item(id).Trap === 'pit' ? 'pit' : undefined;
    const x = p.x + Math.cos(p.facing) * (kind === 'pit' ? 60 : 30);
    const y = p.y + Math.sin(p.facing) * (kind === 'pit' ? 60 : 30);
    if (kind && this.area.traps.some((t) => SV.util.dist(t.x, t.y, x, y) < 70)) {
      this.ui.toast('Too close to another trap.', SV.C.bad);
      return;
    }
    if (kind === 'pit' && SV.run.player.energy < 25) {
      this.ui.toast('Too tired to dig a pit. Rest first.', SV.C.bad);
      return;
    }
    SV.Run.remove(id);
    this.area.traps.push({ id: this.area.nextId++, kind, x: Math.round(x), y: Math.round(y), state: 'set', t: SV.now() });
    if (kind) {
      // Deer runs: how many deer tracks pass here.
      const fresh = this.area.tracks.filter((k) => k.k === 'd' && SV.util.dist(k.x, k.y, x, y) < 90 && SV.now() - k.t < 8).length;
      if (kind === 'pit') {
        this.closePanel();
        this.work(B.PitDigWork || 10);
        for (const m of this.passTime(B.PitDigHours || 2.5)) this.ui.toast(m, SV.C.bad);
        this.xp('trapping', 30);
        this.view.drawTraps();
        if (SV.Body.dead()) return this.die();
        this.ui.toast('Pit dug (' + (B.PitDigHours || 2.5) + ' h) and hidden under branches.', SV.C.good);
        this.ui.toast('Only a running deer falls in: chase one across it.', SV.C.accent);
      } else {
        this.view.drawTraps();
        this.closePanel();
        this.ui.toast(fresh >= 2 ? 'Deer snare set on a deer run.' : 'Deer snare set. No deer tracks here...', fresh >= 2 ? SV.C.good : SV.C.text);
      }
      return;
    }
    this.view.drawTraps();
    const fresh = this.area.tracks.filter((k) => k.k !== 'd' && SV.util.dist(k.x, k.y, x, y) < 60 && SV.now() - k.t < 6).length;
    this.ui.toast(fresh >= 3 ? 'Snare set on a busy rabbit run.' : fresh ? 'Snare set. A few tracks pass here.' : 'Snare set. No fresh tracks here...',
      fresh >= 3 ? SV.C.good : SV.C.text);
    this.closePanel();
  },
  drop(id) {
    const p = SV.run.player;
    SV.Run.remove(id);
    const ob = { id: this.area.nextId++, t: 'item', item: id, x: Math.round(p.x + 20), y: Math.round(p.y + 20), r: 12 };
    this.area.objs.push(ob);
    this.view.addObj(ob);
    this.openBag(this.bagPage);
  },
  // ---------- the hilltop: where am I? ----------
  // A hill, or (for a scout) a tall tree: tree is true for a tree, which takes longer and is more tiring.
  climb(o, tree) {
    const T = SV.data.travel || {};
    const B = SV.B();
    const p = SV.run.player;
    const hours = tree ? B.TreeLookoutHours || 1 : T.LookoutHours || 0.75;
    const energy = tree ? B.TreeLookoutEnergy || 12 : T.LookoutEnergy || 8;
    if (SV.Run.darkness() > 0.6) return this.ui.toast('Too dark to see anything from up there. Wait for daylight.', SV.C.bad);
    if (SV.Weather.fog()) return this.ui.toast('Fog hides everything. Climb again when it clears.', SV.C.bad);
    if (p.energy < energy + 2) return this.ui.toast('Too tired to climb. Rest first.', SV.C.bad);
    this.lookoutTree = !!tree;
    const msgs = this.passTime(hours);
    p.energy = Math.max(0, p.energy - energy * SV.Run.dif('Drain'));
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    if (SV.Body.dead()) return this.die();
    const first = !this.area.scouted;
    this.area.scouted = true;
    this.area.scoutedFrom = tree ? 'tree' : 'rock';
    SV.Travel.paths(this.area);
    const run = SV.run;
    const n = run.remaining;
    // On the harder difficulties distances are harder to judge.
    const fuzzy = SV.Run.dif('LostChance', 0) >= 0.3; // Hard and Iron Man
    // Only miles: how far the road looks (a range on the harder difficulties).
    const lo = SV.Travel.milesFor(n);
    const hi = SV.Travel.milesFor(n + 1);
    const text = n <= 1 ? 'The road is just beyond the next ridge!' : fuzzy ? 'The road looks ' + lo + ' to ' + hi + ' miles away' : 'The road looks about ' + lo + ' miles away';
    // short: for the camp menu's Travel button.
    const short = n <= 1 ? 'The road is close!' : 'Road: ' + (fuzzy ? lo + '-' + hi : 'about ' + lo) + ' miles';
    run.known = { areaNo: run.areaNo, remaining: n, text, short, miles: run.miles || 0 };
    if (first) this.xp('navigation', 30);
    this.openLookout();
  },
  openLookout() {
    const box = this.openPanel('lookout', this.lookoutTree ? 'From the treetop' : 'From the top of the rock', 900);
    let y = box.y;
    const intro = SV.Weather.raining() ? 'Through the rain you can just make out the land around you.' : 'The whole valley spreads out below you.';
    let t = this.ui.text(intro, box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 20;
    t = this.ui.text(SV.run.known.text + '.', box.x, y, 30, SV.C.accent, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 24;
    for (const o of SV.Travel.paths(this.area)) {
      const road = o.kind === 'toward';
      // The hint wraps; the row's box is drawn behind it once its height is known.
      this.ui.text(o.dir + (road ? ' · the road' : ''), box.x + 16, y + 10, 28, road ? SV.C.good : SV.C.text, 'panel', 110);
      this.ui.text(SV.Travel.wayText(o), box.x + 16, y + 12, 24, SV.C.text, 'panel', 110, { w: box.w - 32, align: 'right' });
      const hint = this.ui.text(o.hint, box.x + 16, y + 52, 24, SV.C.quiet, 'panel', 110, { w: box.w - 32, wrap: true });
      const h = Math.max(96, 52 + hint.getHeight() + 14);
      this.ui.rect(box.x, y, box.w, h, road ? '50;74;50' : SV.C.panel2, 0.95, 'panel', 104, 10);
      y += h + 10;
    }
    this.ui.button('lookout:down', 'Climb down', box.x, box.bottom - 90, box.w, 84, () => this.closePanel(), 'panel', 110, { size: 28 });
  },
  // ---------- travel ----------
  openTravel() {
    const box = this.openPanel('travel', 'Travel on', 1000);
    this.travelOptions = SV.Travel.paths(this.area);
    const scouted = !!this.area.scouted;
    const can = SV.Travel.canTravel();
    let y = box.y;
    const walked = SV.run.miles ? ' Walked so far: ' + SV.run.miles + ' miles.' : '';
    let t = this.ui.text(can ? (scouted ? 'You saw the land from ' + (this.area.scoutedFrom === 'tree' ? 'a treetop.' : 'the rock.') : 'You cannot see far from here: without a look from a lookout rock it is easy to get turned around.') + walked : '',
      box.x, y, 24, SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    if (can) y += t.getHeight() + 10;
    t = this.ui.text(SV.Travel.loadText(), box.x, y, 24, !can ? SV.C.bad : SV.Travel.loadMul() >= 1.05 ? SV.C.accent : SV.C.quiet, 'panel', 110, { w: box.w, wrap: true });
    y += t.getHeight() + 20;
    this.travelOptions.forEach((o, i) => {
      const road = scouted && o.kind === 'toward';
      this.ui.button('travel:' + i, o.dir + (road ? ' · the road' : ''), box.x, y, box.w, 150, () => this.travel(o), 'panel', 110,
        { size: 32, sub: SV.Travel.describe(o, scouted), right: SV.Travel.wayText(o), wrap: true, disabled: !can || !SV.Intro.canTravel(), align: 'left', color: road ? '60;84;60' : null });
      y += 166;
    });
    this.ui.button('travel:back', 'Back to camp', box.x, box.bottom - 90, box.w, 84, () => this.openCamp(), 'panel', 110, { size: 28 });
  },
  travel(opt) {
    if (!SV.Travel.canTravel()) return;
    const msgs = SV.Travel.go(opt);
    SV.pendingMessages = msgs;
    this.travelOptions = null;
    if (SV.Body.dead()) SV.run.over = 'dead';
    else if (!SV.run.over && SV.Run.difficulty().Save !== 'sleep') SV.Run.save();
    if (SV.run.over === 'rescued') SV.Run.clear();
    this.leaving = true;
    if (!SV.run.over) SV.Platform.interstitial('new_area'); // the walk to the next camp
    this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  },
  // ---------- the end ----------
  openEnd(kind) {
    if (SV.run.tutorial) {
      SV.Intro.openEnd(this);
      return;
    }
    SV.Platform.interstitial('game_over');
    const run = SV.run;
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const box = this.openPanel('end', kind === 'rescued' ? 'Rescued!' : 'You died', 900);
    SV.Audio.stopLoops();
    SV.Audio.music(null);
    SV.Audio.play(kind === 'rescued' ? 'rescued' : 'death');
    const cause = this.deathCause();
    const lines = kind === 'rescued'
      ? ['You made it out of the wilderness after ' + plural(run.day, 'day') + ', walking ' + (run.miles || 0) + ' miles in ' + (run.hoursWalked || 0) + ' hours.']
      : [cause, 'You survived ' + plural(run.day, 'day') + ' and walked ' + (run.miles || 0) + ' miles in ' + plural(run.hoursWalked || 0, 'hour') + '.'];
    lines.push('Food eaten: ' + run.stats.eaten + ' kcal · Rabbits: ' + run.stats.caught + ' · Items made: ' + run.stats.crafted);
    const sc = SV.Board.record(run, kind);
    if (sc) {
      const P = sc.parts;
      lines.push('Score ' + SV.Board.fmt(P.total) + (sc.best ? ' · your best yet!' : sc.rank ? ' · #' + sc.rank + ' of your best runs' : '') +
        '  (miles ' + P.miles + ' + days ' + P.days + (P.rescue ? ' + rescued ' + P.rescue + (P.fast ? ' + speed ' + P.fast : '') : '') + (P.mul !== 1 ? ', x' + P.mul : '') + ')');
    }
    let y = box.y;
    for (const l of lines) {
      const t = this.ui.text(l, box.x, y, 28, SV.C.text, 'panel', 110, { w: box.w, wrap: true });
      y += t.getHeight() + 18;
    }
    const perma = SV.Run.difficulty().Permadeath;
    if (kind === 'dead' && perma) {
      this.ui.text('Iron Man: this run is gone.', box.x, y + 10, 26, SV.C.bad, 'panel', 110);
      y += 60;
    }
    const save = kind === 'dead' && !perma ? SV.Run.load(true) : null;
    if (save) {
      this.ui.button('end:load', 'Load last save', box.x, box.bottom - 200, box.w, 90, () => {
        SV.run = save;
        this.leaving = true;
        SV.pendingMessages = ['Back to your last save: day ' + save.day + ', ' + SV.util.fmtHour(save.hour) + '.'];
        this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
      }, 'panel', 110, { size: 30, color: '70;88;46' });
    }
    this.ui.button('end:menu', 'Main menu', box.x, box.bottom - 96, box.w, 90, () => {
      this.leaving = true;
      this.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
    }, 'panel', 110, { size: 30 });
  },
  deathCause() {
    const p = SV.run.player;
    if (p.hurtBy && SV.now() - (p.hurtAt || 0) < 2) {
      return { wolf: 'The wolves dragged you down.', bear: 'The bear mauled you.', boar: 'The boar gored you.' }[p.hurtBy] || 'A wild animal killed you.';
    }
    if (p.water <= 0) return 'You died of thirst.';
    if (p.heat <= 15) {
      const h = SV.run.hour;
      const night = h >= 20 || h < 6;
      if (p.wet > 60) return night ? 'Soaked through, the cold took you in the night.' : 'Soaked through, you froze to death.';
      return night ? 'The cold took you in the night.' : 'You froze to death.';
    }
    if (p.kcal <= 0) return 'You starved.';
    if (p.sick > 0) return 'Sickness wore you down.';
    return 'Your body gave out.';
  },
};

};
gdjs.MenuCode.userFunc0x1a3e028 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: Area scene (one wilderness area around a camp square) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Left thumb: joystick (light push sneaks, push walks, past the ring runs). Right thumb: the action
// button, whose label follows what is nearest; with a spear or a bow, hold it to aim (draw) and
// release to shoot (src/10_hunt.js). Standing in the camp square opens the camp panel (Forage closes it).
SV.Area = class {
  constructor(scene) {
    this.scene = scene;
    SV.loadData(scene);
    SV.game = this;
    SV.Audio.sceneStarted();
    SV.Viewport.fit(scene.getGame());
    SV.Input.sceneStarted();
    this.ui = new SV.UI(scene);
    if (!SV.run) SV.run = SV.Run.load();
    if (!SV.run || !SV.run.area) {
      this.leaving = true;
      scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
      return;
    }
    this.area = SV.run.area;
    // Areas from saves made before deer, cooking slots and the rack.
    if (!this.area.deer) SV.Deer.populate(this.area);
    if (!this.area.beasts) SV.Beasts.populate(this.area);
    this.area.blood = this.area.blood || [];
    this.area.fire.cook = this.area.fire.cook || [];
    if (this.area.rack === undefined) this.area.rack = null;
    if (this.area.fish === undefined) this.area.fish = this.area.fishMax = SV.Run.map().Fish || 6;
    this.view = new SV.View(scene, this.area);
    this.view.build();
    this.hud = new SV.Hud(this);
    this.hud.build();
    this.lastW = this.ui.W();
    this.panel = null;
    this.stick = null; // {id, bx, by, dx, dy, mag, mode}
    this.aim = null; // {t, angle, w: 'spear'|'bow'}
    this.shot = null; // a spear or arrow in flight
    SV.Deer.onSpawn = (d) => this.view.addDeer(d);
    this.beastEv = this.beastEvents();
    this.target = null;
    this.timers = { regrow: 0, track: 0, auto: SV.now() };
    const p = SV.run.player;
    this.wasInCamp = SV.World.inCamp(this.area, p.x, p.y);
    for (const m of SV.pendingMessages || []) this.ui.toast(m);
    SV.pendingMessages = null;
    if (SV.run.over === 'rescued') this.openEnd('rescued');
    else if (SV.run.over === 'dead' || SV.Body.dead()) this.die();
    else if (this.wasInCamp) this.openCamp();
    // A new run or a new area starts in camp: Normal (and Iron Man) save straight away, so a reload or a closed
    // tab in the first minutes does not lose the run. Hard keeps to its rule (only when you sleep).
    const rule = SV.Run.difficulty().Save;
    if (!SV.run.over && !SV.run.tutorial && this.wasInCamp && (rule === 'camp' || rule === 'auto')) SV.Run.save();
    this.updateCamera();
    if (SV.run.tutorial && !SV.run.over) SV.Intro.begin(this);
  }
  debugState() {
    const run = SV.run;
    return {
      scene: 'Area', panel: this.panel, target: this.target ? this.target.kind + ':' + (this.target.label || '') : null,
      player: run && run.player, inv: run && run.inv, day: run && run.day, hour: run && run.hour, remaining: run && run.remaining,
      fire: this.area && this.area.fire, shelter: this.area && this.area.shelter, traps: this.area && this.area.traps,
      rabbits: this.area && this.area.rabbits.map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), state: r.state })),
      tracks: this.area && this.area.tracks.length, known: run && run.known, scouted: this.area && !!this.area.scouted,
      paths: this.area && this.area.paths, fish: this.area && this.area.fish, fishing: this.fish && { state: this.fish.state, prog: this.fish.prog, tension: this.fish.tension, t: this.fish.t }, hill: this.area && !!this.area.objs.find((o) => o.t === 'hill'),
      deer: this.area && (this.area.deer || []).map((d) => ({ x: Math.round(d.x), y: Math.round(d.y), state: d.state, hp: d.hp })),
      beasts: this.area && (this.area.beasts || []).map((b) => ({ type: b.type, x: Math.round(b.x), y: Math.round(b.y), state: b.state, hp: b.hp })),
      blood: this.area && (this.area.blood || []).length, cook: this.area && this.area.fire.cook, rack: this.area && this.area.rack,
      weather: run && SV.Weather.state(), wet: run && Math.round(run.player.wet || 0),
      weapon: this.currentWeapon && this.currentWeapon(), aim: this.aim && { w: this.aim.w, t: this.aim.t, draw: this.draw() }, shot: !!this.shot, over: run && run.over, areaNo: run && run.areaNo,
      skills: run && Object.fromEntries(SV.data.skills.map((s) => [s.Id, SV.Run.level(s.Id)])),
    };
  }
  // ---------- helpers ----------
  xp(skill, n) {
    const lvl = SV.Run.addXp(skill, Math.round(n));
    if (lvl) {
      const name = (SV.byId(SV.data.skills, skill) || {}).Name || skill;
      this.ui.toast(name + ' level ' + lvl + '!', SV.C.accent);
      SV.Audio.play('levelup', 0.8);
    }
  }
  // Physical work: calories and energy (n actions' worth).
  work(n) {
    const B = SV.B();
    const p = SV.run.player;
    const drain = SV.Run.difficulty().Drain || 1;
    p.kcal = Math.max(0, p.kcal - (B.KcalWorkPerAction || 12) * n * drain);
    p.energy = Math.max(0, p.energy - (B.EnergyWorkPerAction || 0.6) * n * drain);
  }
  // Time passing in one go (cooking, resting...), in quarter hours.
  passTime(hours, act) {
    const steps = Math.max(1, Math.round(hours * 4));
    const h = hours / steps;
    const msgs = [];
    const a = this.area;
    const p = SV.run.player;
    let fireOut = false;
    for (let i = 0; i < steps; i++) {
      SV.Run.advance(h);
      const out = this.burnFire(h);
      if (out) fireOut = out;
      SV.Weather.wetTick(h, a, p);
      this.rainWash(h);
      for (const m of SV.Body.tick(h, act, SV.Body.feltTemp(a, p.x, p.y))) if (!msgs.includes(m)) msgs.push(m);
      for (const [m, c] of this.cookTick(h)) this.ui.toast(m, c);
      if (SV.Body.dead()) break;
    }
    if (fireOut) msgs.push(fireOut === 'storm' ? 'The storm put out your fire.' : 'Your fire burned out.');
    for (const o of SV.World.regrow(a, SV.now())) this.view.addObj(o);
    return msgs;
  }
  // Sleep until morning (hours null) or rest some hours, in camp.
  sleep(hours, isSleep) {
    const C = SV.data.camp;
    const run = SV.run;
    if (hours === null) {
      const wake = C.SleepUntilHour || 7;
      hours = (wake - run.hour + 24) % 24;
      if (hours < 1) hours = 8;
      hours = Math.min(hours, 12);
    }
    const before = { kcal: run.player.kcal, day: run.day };
    const msgs = this.passTime(hours, isSleep ? { sleep: true } : { rest: true });
    const caught = SV.Animals.offline(this.area, hours);
    const deer = SV.Deer.offline(this.area, hours);
    const beasts = SV.Beasts.offline(this.area, hours, this.area.fire.lit);
    for (const o of this.area.objs) if (o.t === 'carcass' && !this.view.objs[o.id]) this.view.addObj(o);
    for (const r of Object.values(this.view.rabbits)) r.deleteFromScene();
    this.view.rabbits = {};
    for (const r of this.area.rabbits) this.view.addRabbit(r);
    this.view.rebuildDeer();
    this.view.rebuildBeasts();
    this.view.drawTraps();
    this.view.drawCamp();
    if (SV.Body.dead()) {
      this.die();
      return;
    }
    this.ui.toast((isSleep ? 'You slept ' : 'You rested ') + Math.round(hours * 10) / 10 + ' h. (' +
      Math.round(before.kcal - run.player.kcal) + ' kcal used)');
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    if (caught.length) this.ui.toast('Something is moving in one of your snares...', SV.C.good);
    if (deer.snared) this.ui.toast('A deer is thrashing in your deer snare! Hurry.', SV.C.good);
    if (deer.pits) this.ui.toast('Something fell into your pit in the night.', SV.C.good);
    if (deer.escaped) this.ui.toast('Your deer snare is torn: something big broke free.', SV.C.bad);
    if (beasts.bitten) {
      this.ui.toast('Wolves came into the dark camp in the night! Health -' + beasts.bitten, SV.C.bad);
      this.ui.toast('Keep the fire going through the night.', SV.C.accent);
    }
    if (isSleep) SV.Run.save();
    this.openCamp();
  }
  die() {
    SV.run.over = 'dead';
    if (SV.Run.difficulty().Permadeath) SV.Run.clear();
    else SV.Run.dropResume(); // Continue now goes back to the last checkpoint
    this.stick = null;
    this.aim = null;
    this.openEnd('dead');
  }
  // ---------- what the action button would do here ----------
  findTarget() {
    const a = this.area;
    const p = SV.run.player;
    const B = SV.B();
    const R = B.InteractRange || 70;
    const hasAxe = SV.Run.hasFlag('Axe');
    const hasPick = SV.Run.hasFlag('Pick');
    // A scout can climb a tall tree to get bearings (until the area is scouted).
    const climbTrees = SV.Run.perk('TreeLookout', false) && !a.scouted;
    let best = null;
    let bestD = 1e9;
    const consider = (t, d) => {
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    };
    for (const r of a.rabbits) {
      if (r.state === 'hidden') continue;
      const d = SV.util.dist(p.x, p.y, r.x, r.y);
      if (d < 56) consider({ kind: 'rabbit', r, label: 'Grab!' }, d - 30);
    }
    for (const t of a.traps) {
      const d = SV.util.dist(p.x, p.y, t.x, t.y);
      if (d > R + (t.kind === 'pit' ? 20 : 0)) continue;
      let label;
      // A carcass lying in or by a deer trap comes first (butcher it, then reset the trap).
      if (t.kind && t.state === 'sprung' && a.objs.some((o) => o.t === 'carcass' && SV.util.dist(o.x, o.y, t.x, t.y) < 40)) continue;
      if (t.kind === 'deer') {
        label = t.state === 'caught' ? (SV.Run.hasFlag('Knife') ? 'Finish the deer' : 'Need a knife') : t.state === 'sprung' ? 'Reset deer snare' : 'Pick up deer snare';
      } else if (t.kind === 'pit') {
        if (t.state !== 'sprung') continue; // a set pit is left alone (it stays dug)
        label = 'Reset pit';
      } else label = t.state === 'caught' ? 'Take rabbit' : t.state === 'sprung' ? 'Reset snare' : 'Pick up snare';
      consider({ kind: 'trap', trap: t, label }, d - (t.state === 'caught' ? 20 : 0));
    }
    for (const o of a.objs) {
      const d = SV.util.dist(p.x, p.y, o.x, o.y);
      const reach = o.t === 'tree' ? 40 : o.t === 'hill' ? o.r : o.t === 'rock' ? 22 : o.t === 'spring' ? 30 : 0;
      if (d > R + reach) continue;
      if (o.t === 'spring') {
        consider({ kind: 'water', spring: o, label: 'Drink' }, d - reach);
        continue;
      }
      let label = null;
      if (o.t === 'stick') label = 'Pick up stick';
      else if (o.t === 'stone') label = 'Pick up stone';
      else if (o.t === 'grass') label = 'Pull dry grass';
      else if (o.t === 'mushroom') label = 'Pick mushroom';
      else if (o.t === 'bush' && o.berries > 0) label = 'Pick ' + SV.item(SV.World.berryOf(o)).Name.toLowerCase();
      else if (o.t === 'tree' && o.nuts > 0) label = 'Shake palm';
      else if (o.t === 'tree' && climbTrees && (o.size || 1) >= 0.95 && o.kind !== 'tree_palm') label = 'Climb tree';
      else if (o.t === 'tree' && hasAxe) label = 'Chop';
      else if (o.t === 'rock' && hasPick) label = 'Mine';
      else if (o.t === 'herb') label = 'Pick herbs';
      else if (o.t === 'item') label = 'Pick up ' + SV.item(o.item).Name.toLowerCase();
      else if (o.t === 'hill') label = 'Climb the rock';
      else if (o.t === 'carcass') label = SV.Run.hasFlag('Knife') ? 'Butcher' : 'Need a knife';
      else if (o.t === 'crate' && !(o.fall > 0)) label = 'Open the crate';
      // A carcass (or a care package) comes before whatever bush or stick lies next to it.
      if (label) consider({ kind: 'obj', obj: o, label }, d - reach - (o.t === 'carcass' || o.t === 'crate' ? 30 : 0));
    }
    // At the creek or the sea: fish with a rod, else drink (the sea is salt).
    if (!best && SV.World.nearWater(a, p.x, p.y)) {
      if (SV.Run.hasFlag('Rod')) best = { kind: 'fish', label: 'Fish' };
      else best = a.creek.salt ? { kind: 'salt', label: 'Drink' } : { kind: 'water', label: 'Drink' };
    }
    if (!best && SV.World.inCamp(a, p.x, p.y)) best = { kind: 'camp', label: 'Camp' };
    const w = this.currentWeapon();
    if (!best && w) best = { kind: 'throw', label: w === 'bow' ? 'Hold to draw' : 'Hold to aim' };
    return best;
  }
  doAction(t) {
    if (!t) return;
    const a = this.area;
    const B = SV.B();
    const run = SV.run;
    if (t.kind === 'camp') {
      this.openCamp();
      return;
    }
    if (t.kind === 'water') {
      this.drinkHere(!!t.spring);
      return;
    }
    if (t.kind === 'salt') {
      this.ui.toast('Salt water! It would only make you thirstier. Find a spring, coconuts or rain.', SV.C.bad);
      return;
    }
    if (t.kind === 'fish') {
      this.openFish();
      return;
    }
    if (t.kind === 'rabbit') {
      const r = t.r;
      const D = SV.Animals.def();
      if (SV.Animals.catchable(r)) {
        SV.Animals.removeRabbit(a, r);
        this.view.removeRabbit(r);
        SV.Run.add(D.Drop || 'raw_rabbit');
        run.stats.caught++;
        this.xp('hunting', D.CatchXp || 25);
        this.ui.toast(r.state === 'flee' ? 'Worn out, it could not get away. Got it!' : 'You grabbed it before it saw you!', SV.C.good);
      } else {
        r.fleeT = Math.max(0, r.fleeT - 0.4);
        r.jink = (Math.random() - 0.5) * 3;
        this.ui.toast('Too quick! Chase it until it tires.', SV.C.text);
      }
      this.work(1);
      return;
    }
    if (t.kind === 'trap' && t.trap.kind) {
      this.deerTrap(t.trap);
      return;
    }
    if (t.kind === 'trap') {
      const tr = t.trap;
      if (tr.state === 'caught') {
        SV.Run.add('raw_rabbit');
        run.stats.caught++;
        tr.state = 'set';
        this.xp('trapping', SV.Animals.def().TrapXp || 35);
        this.ui.toast('A rabbit! The snare is set again.', SV.C.good);
      } else if (tr.state === 'sprung') {
        tr.state = 'set';
        this.xp('trapping', 2);
        this.ui.toast('Snare reset.');
      } else {
        a.traps.splice(a.traps.indexOf(tr), 1);
        SV.Run.add('snare');
      }
      this.view.drawTraps();
      return;
    }
    if (t.kind === 'obj') {
      const o = t.obj;
      if (o.t !== 'hill') this.work(o.t === 'tree' || o.t === 'rock' ? 1 : 0.3);
      SV.Audio.play(o.t === 'rock' ? 'mine' : o.t === 'tree' && t.label !== 'Shake palm' && t.label !== 'Climb tree' ? 'chop' : o.t === 'hill' ? '' : 'pick');
      switch (o.t) {
        case 'stick':
        case 'stone':
          SV.Run.add(o.t);
          this.removeObj(o);
          break;
        case 'grass':
          SV.Run.add('dry_grass', 2);
          this.removeObj(o);
          this.xp('foraging', 2);
          break;
        case 'mushroom':
          SV.Run.add(o.red ? 'red_mushroom' : 'mushroom');
          this.removeObj(o);
          this.xp('foraging', 4);
          if (o.red && (SV.Run.perk('KnowsPlants', false) || SV.Run.level('foraging') >= 15)) this.ui.toast('A red-cap. That one is poisonous.', SV.C.bad);
          break;
        case 'bush': {
          const n = 1 + SV.Run.perk('BerryBonus', 0) + Math.floor(SV.Run.level('foraging') / 15);
          const bid = SV.World.berryOf(o);
          SV.Run.add(bid, n);
          if (o.berries === o.max) o.regrowAt = SV.now() + (B.BerryRegrowHours || 8) * SV.Run.dif('RegrowMul');
          o.berries--;
          this.view.drawObj(o);
          this.xp('foraging', 5);
          this.ui.toast('+' + n + ' ' + SV.item(bid).Name.toLowerCase(), SV.C.good);
          break;
        }
        case 'tree': {
          if (t.label === 'Shake palm') {
            o.nuts--;
            if (!o.nutsAt || o.nutsAt < SV.now()) o.nutsAt = SV.now() + (B.PalmRegrowHours || 24) * SV.Run.dif('RegrowMul');
            SV.Run.add('coconut');
            this.shake = 0.15;
            this.xp('foraging', 5);
            this.ui.toast('A coconut thuds onto the sand. Food and drink in one.', SV.C.good);
            break;
          }
          if (t.label === 'Climb tree') {
            this.climb(o, true);
            break;
          }
          o.chops = (o.chops || 0) + 1;
          SV.Run.useFlag('Axe');
          const need = Math.max(2, (B.ChopsPerTree || 5) - SV.Run.perk('ChopBonus', 0) - Math.floor(SV.Run.level('woodcutting') / 10));
          this.xp('woodcutting', 3);
          this.shake = 0.15;
          if (o.chops >= need) {
            o.t = 'stump';
            o.solid = false;
            SV.Run.add('log', B.LogsPerTree || 2);
            SV.Run.add('stick', B.SticksPerTree || 3);
            this.xp('woodcutting', 20);
            this.ui.toast('Timber! +' + (B.LogsPerTree || 2) + ' logs, +' + (B.SticksPerTree || 3) + ' sticks', SV.C.good);
            this.view.addObj(o);
          } else {
            this.view.drawObj(o);
            this.ui.toast('Chop ' + o.chops + ' / ' + need);
          }
          break;
        }
        case 'item':
          SV.Run.add(o.item);
          this.removeObj(o);
          break;
        case 'carcass':
          this.butcher(o);
          break;
        case 'crate':
          this.openCrate(o);
          break;
        case 'hill':
          this.climb(o);
          break;
        case 'rock':
          this.mine(o);
          break;
        case 'herb':
          SV.Run.add('herbs', 1 + (SV.Run.perk('KnowsPlants', false) ? 1 : 0));
          this.removeObj(o);
          this.xp('foraging', 3);
          this.xp('medicine', 4);
          this.ui.toast(SV.Run.perk('KnowsPlants', false) ? 'Healing herbs: you pick the best leaves. +2' : 'Healing herbs +1', SV.C.good);
          break;
        default:
          break;
      }
    }
  }
  // A deer snare or a spike pit (the action button next to it).
  deerTrap(tr) {
    const B = SV.B();
    const a = this.area;
    if (tr.kind === 'pit') {
      const n = B.PitResetSticks || 3;
      if (SV.Run.count('stick') < n) {
        this.ui.toast('The stakes are broken. You need ' + n + ' sticks to set new ones.', SV.C.bad);
        return;
      }
      SV.Run.remove('stick', n);
      this.work(2);
      for (const m of this.passTime(0.5)) this.ui.toast(m, SV.C.bad);
      tr.state = 'set';
      this.xp('trapping', 5);
      this.ui.toast('New stakes in, branches over the top. The pit is set again.', SV.C.good);
    } else if (tr.state === 'caught') {
      if (!SV.Run.hasFlag('Knife')) {
        this.ui.toast('You need a knife to finish it.', SV.C.bad);
        return;
      }
      this.work(1);
      SV.Run.useFlag('Knife');
      this.view.addObj(SV.Deer.carcass(a, tr.x + 10, tr.y + 6, 0));
      tr.state = 'sprung';
      tr.escaped = false;
      SV.run.stats.trapped = (SV.run.stats.trapped || 0) + 1;
      this.xp('trapping', B.DeerTrapXp || 60);
      this.ui.toast('A quick, clean end. Now butcher it.', SV.C.good);
    } else if (tr.state === 'sprung') {
      tr.state = 'set';
      this.xp('trapping', 3);
      this.ui.toast(tr.escaped ? 'Snare re-tied. Check it sooner next time.' : 'Deer snare reset.');
      tr.escaped = false;
    } else {
      a.traps.splice(a.traps.indexOf(tr), 1);
      SV.Run.add('deer_snare');
    }
    this.view.drawTraps();
  }
  // Drink from the creek or a spring (a spring is a little safer than the creek).
  drinkHere(spring) {
    const B = SV.B();
    const safe = SV.Run.map().CreekSafe || 0.85;
    SV.Audio.play('water');
    SV.Intro.note('drink');
    const m = SV.Body.drink(B.CreekDrink || 30, SV.run.tutorial ? 0 : 1 - (spring ? Math.max(safe, 0.95) : safe));
    this.ui.toast(m || 'You drink from the ' + (spring ? 'spring' : 'creek') + '. Water +' + (B.CreekDrink || 30) + '%', m ? SV.C.bad : SV.C.water);
  }
  // Mining a rock with a pick: a few blows, then stones and maybe flint (the miner finds more).
  mine(o) {
    const B = SV.B();
    o.hits = (o.hits || 0) + 1;
    SV.Run.useFlag('Pick');
    const need = Math.max(2, (B.RockHits || 6) - SV.Run.perk('MineBonus', 0) - Math.floor(SV.Run.level('mining') / 10));
    this.xp('mining', 3);
    this.shake = 0.15;
    if (o.hits < need) {
      this.ui.toast('Mine ' + o.hits + ' / ' + need);
      return;
    }
    const stones = B.StonesPerRock || 3;
    SV.Run.add('stone', stones);
    const chance = (SV.Run.map().FlintChance || 0.2) + SV.Run.perk('FlintBonus', 0) + SV.Run.level('mining') * 0.01;
    const flint = (Math.random() < chance ? 1 : 0) + (Math.random() < chance * 0.4 ? 1 : 0);
    if (flint) SV.Run.add('flint', flint);
    this.xp('mining', 20);
    this.removeObj(o);
    this.ui.toast('The rock splits! +' + stones + ' stones' + (flint ? ', +' + flint + ' flint' : ''), SV.C.good);
  }
  removeObj(o) {
    SV.World.remove(this.area, o);
    this.view.removeObj(o);
  }
  // ---------- weather ----------
  // Fuel burns (faster in rain); returns 'out', 'storm' or false.
  burnFire(hours) {
    const f = this.area.fire;
    if (!f.lit) return false;
    f.fuel -= hours * SV.Weather.fireBurnMul(this.area);
    if (f.fuel <= 0 || SV.Weather.stormPutsOut(this.area, hours)) {
      const storm = f.fuel > 0;
      f.fuel = Math.max(0, f.fuel);
      f.lit = false;
      return storm ? 'storm' : 'out';
    }
    return false;
  }
  // Rain washes tracks and blood away faster.
  rainWash(hours) {
    const r = SV.Weather.rain();
    if (!r) return;
    const shift = hours * ((SV.Weather.W().TrackFadeRain || 3) - 1) * r;
    for (const k of this.area.tracks) k.t -= shift;
    for (const b of this.area.blood || []) b.t -= shift;
  }
  // Every empty bottle fills with clean rainwater (takes a while, standing in the rain).
  catchRain() {
    const n = SV.Run.count('bottle_empty');
    if (!n || !SV.Weather.raining()) return;
    const msgs = this.passTime(SV.Weather.W().CatchRainHours || 0.33);
    SV.Run.remove('bottle_empty', n);
    const snow = SV.Weather.snowing();
    SV.Run.add(snow ? 'bottle_snow' : 'bottle_safe', n);
    this.ui.toast((n > 1 ? n + ' bottles' : 'Your bottle') + (snow ? ' packed with snow. Melt it at the fire.' : ' filled with clean rainwater.'), SV.C.water);
    for (const m of msgs) this.ui.toast(m, SV.C.bad);
    if (SV.Body.dead()) this.die();
  }
  dropItem(id, x, y) {
    const ob = { id: this.area.nextId++, t: 'item', item: id, x: Math.round(x), y: Math.round(y), r: 12 };
    this.area.objs.push(ob);
    this.view.addObj(ob);
  }
  // ---------- input ----------
  handleInput() {
    const ev = SV.Input.poll(this.scene);
    const W = this.ui.W();
    const H = this.ui.H();
    for (const p of ev.started) {
      if (this.panel) {
        p.claim = 'ui';
        continue;
      }
      const h = this.ui.hitAt(p.sx, p.sy);
      // Desktop: a mouse press on the field works like the action button (and aims at the cursor).
      const field = this.hud.desk && !h && p.id === 1;
      if ((h && h.tag === 'action') || field) {
        p.claim = 'action';
        this.hud.pressAction(true);
        this.pressTarget = this.target;
        this.actionPtr = p.id;
        this.pressAt = Date.now();
        if (this.target && this.target.kind === 'throw') this.startAim();
      } else if (h) {
        p.claim = 'ui';
      } else if (!this.stick && p.sx < W * 0.62 && p.sy > 160) {
        p.claim = 'stick';
        this.stick = { id: p.id, bx: p.sx, by: p.sy, dx: 0, dy: 0, mag: 0, mode: 'stand' };
      } else {
        p.claim = 'none';
      }
    }
    for (const p of ev.ended) {
      if (p.claim === 'ui') this.ui.tap(p.sx, p.sy, p.x, p.y);
      else if (p.claim === 'action') {
        this.hud.pressAction(false);
        this.actionPtr = null;
        SV.tapCount++;
        if (this.aim) this.release();
        else if (this.target && this.pressTarget && this.target.kind === this.pressTarget.kind) this.doAction(this.target);
      } else if (p.claim === 'stick' && this.stick && this.stick.id === p.id) {
        this.stick = null;
        this.hud.drawStick(null);
      }
    }
    // With a weapon, holding the action button aims, whatever is nearby (a quick tap still picks up).
    if (this.actionPtr && SV.Input.pointers[this.actionPtr] && !this.aim && this.currentWeapon() && !this.shot &&
        Date.now() - this.pressAt > 300 && !(this.pressTarget && this.pressTarget.kind === 'camp')) {
      this.startAim();
    }
    // Joystick vector.
    if (this.stick) {
      const ptr = SV.Input.pointers[this.stick.id];
      if (ptr) {
        const R = 110;
        const dx = ptr.x - this.stick.bx;
        const dy = ptr.y - this.stick.by;
        const d = Math.hypot(dx, dy);
        const mag = d / R;
        this.stick.dx = d > 0 ? dx / d : 0;
        this.stick.dy = d > 0 ? dy / d : 0;
        this.stick.mag = mag;
        this.stick.mode = mag < 0.15 ? 'stand' : mag < 0.55 ? 'sneak' : mag < 1.35 ? 'walk' : 'run';
        const k = Math.min(1, mag);
        this.hud.drawStick({ bx: this.stick.bx, by: this.stick.by, kx: this.stick.bx + this.stick.dx * k * R,
          ky: this.stick.by + this.stick.dy * k * R, mode: this.stick.mode });
      }
    }
    const K = SV.Input.keys || {};
    const edge = (k) => K[k] && !(this.lastKeys || {})[k];
    if (!this.panel) {
      if (edge('weapon') && this.hud.weaponKey) this.toggleWeapon();
      if (edge('second') && this.hud.secondFns && this.hud.secondFns[0]) this.hud.secondFns[0]();
      if (edge('bag')) this.openBag();
    } else if (edge('bag') && this.panel === 'bag') this.closePanel();
    this.lastKeys = K;
    if (!this.stick && (K.x || K.y) && !this.panel) {
      const d = Math.hypot(K.x, K.y);
      this.keyMove = { dx: K.x / d, dy: K.y / d, mode: K.run ? 'run' : K.sneak ? 'sneak' : 'walk' };
    } else {
      this.keyMove = null;
    }
    if (K.action && !this.keyAction && !this.panel) {
      if (this.target && this.target.kind === 'throw') this.startAim();
      else this.doAction(this.target);
    }
    if (!K.action && this.keyAction && this.aim) this.release();
    this.keyAction = !!K.action;
  }
  // ---------- per frame ----------
  move(dt) {
    const B = SV.B();
    const p = SV.run.player;
    const m = this.stick && this.stick.mode !== 'stand' ? this.stick : this.keyMove;
    let mode = 'stand';
    let kcal = 0;
    let water = 0;
    let energy = 0;
    if (m && !this.panel) {
      mode = this.aim ? 'sneak' : m.mode;
      const base = mode === 'sneak' ? B.SneakSpeed || 110 : mode === 'run' ? B.RunSpeed || 420 : B.WalkSpeed || 250;
      let speed = base * SV.Body.speedFactor();
      if (mode === 'run' && p.energy < 8) {
        mode = 'walk';
        speed = (B.WalkSpeed || 250) * SV.Body.speedFactor();
      }
      if (SV.World.inWater(this.area, p.x, p.y)) speed *= 0.55;
      const nx = p.x + m.dx * speed * dt;
      const ny = p.y + m.dy * speed * dt;
      [p.x, p.y] = SV.World.collide(this.area, nx, ny, 16);
      if (this.aim) this.aim.angle = Math.atan2(m.dy, m.dx);
      else p.facing = Math.atan2(m.dy, m.dx);
      if (mode === 'run') {
        kcal = (B.KcalRunPerSec || 7) * dt;
        water = (B.WaterRunPerSec || 0.05) * dt;
        energy = (B.EnergyRunPerSec || 0.12) * dt;
      } else {
        kcal = (B.KcalWalkPerSec || 2) * dt * (mode === 'sneak' ? 0.6 : 1);
      }
      if (SV.Run.weight() > SV.Run.carryLimit()) kcal *= 1.5;
    }
    if (this.aim) {
      this.aim.t += dt;
      // Desktop: the bow and spear point at the mouse cursor.
      if (this.hud.desk) {
        const c = this.cursorWorld();
        if (c && Math.hypot(c[0] - p.x, c[1] - p.y) > 20) this.aim.angle = Math.atan2(c[1] - p.y, c[0] - p.x);
      }
      p.facing = this.aim.angle;
    }
    this.moveMode = mode;
    this.hud.setMoveLabel(mode === 'stand' ? '' : mode === 'sneak' ? 'Sneaking' : mode === 'run' ? 'Running' : 'Walking');
    return { kcal, water, energy };
  }
  cursorWorld() {
    try {
      const im = this.scene.getGame().getInputManager();
      return this.scene.getLayer('').convertCoords(im.getCursorX(), im.getCursorY(), 0);
    } catch (e) {
      return null;
    }
  }
  updateCamera() {
    const p = SV.run.player;
    const L = this.scene.getLayer('');
    let sx = 0;
    let sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * 8;
      sy = (Math.random() - 0.5) * 8;
    }
    // The camera looks a little ahead of the player, so more of the way forward shows above the thumbs.
    this.camX = p.x + sx;
    this.camY = p.y + 120 + sy;
    L.setCameraX(this.camX);
    L.setCameraY(this.camY);
  }
  update() {
    if (this.leaving) return;
    const g = this.scene.getGame();
    SV.Viewport.fit(g);
    if (this.ui.W() !== this.lastW || this.hud.desk !== SV.Device.desktop()) {
      this.lastW = this.ui.W();
      this.hud.build();
      if (this.panel === 'camp') this.openCamp();
    }
    const dt = Math.min(0.1, this.scene.getElapsedTime() / 1000);
    const run = SV.run;
    const a = this.area;
    SV.Platform.tick(this.scene);
    if (SV.Platform.halted()) return; // the platform paused us (an ad, the tab hidden...)
    this.handleInput();
    if (run.over) {
      this.ui.updateToasts(dt);
      return;
    }
    // Time runs while foraging and in camp; the bag, crafting and skills pause it.
    const paused = this.panel === 'bag' || this.panel === 'craft' || this.panel === 'skills' || this.panel === 'travel' || this.panel === 'lookout';
    const act = this.move(dt);
    if (!paused) {
      const hours = SV.Run.hoursFor(dt);
      SV.Run.advance(hours);
      const out = this.burnFire(hours);
      if (out) {
        this.view.drawCamp();
        this.ui.toast(out === 'storm' ? 'The storm put out your fire!' : 'Your fire has gone out.', SV.C.bad);
        if (this.panel === 'camp') this.openCamp();
        else if (this.panel === 'cook') this.openCook();
      }
      const p = run.player;
      SV.Weather.wetTick(hours, a, p);
      this.rainWash(hours);
      for (const m of SV.Body.tick(hours, act, SV.Body.feltTemp(a, p.x, p.y))) this.ui.toast(m, SV.C.bad);
      const events = {
        hide: (r) => this.view.showRabbit(r, false),
        show: (r) => this.view.showRabbit(r, true),
        spawn: (r) => this.view.addRabbit(r),
        flee: () => {},
        track: () => {},
        trapped: (trap, r) => {
          this.view.removeRabbit(r);
          this.view.drawTraps();
        },
        sprung: () => this.view.drawTraps(),
      };
      SV.Animals.update(a, dt, p, this.moveMode === 'stand' ? 'sneak' : this.moveMode, events);
      SV.Deer.update(a, dt, p, this.moveMode === 'stand' ? 'sneak' : this.moveMode, this.deerEvents());
      SV.Beasts.update(a, dt, p, this.moveMode === 'stand' ? 'sneak' : this.moveMode, this.beastEv);
      for (const [m, c] of this.cookTick(hours)) this.ui.toast(m, c);
      this.updateCookPanel();
      this.timers.regrow += hours;
      if (this.timers.regrow >= 0.25) {
        this.timers.regrow = 0;
        for (const o of SV.World.regrow(a, SV.now())) this.view.addObj(o);
      }
      this.updateCare(dt);
      SV.Dusk.update(this);
      if (this.panel === 'fireplow') this.updatePlow(dt);
      if (this.panel === 'fish') this.updateFish(dt);
      // Iron Man saves by itself every in-game hour.
      if (SV.Run.difficulty().Save === 'auto' && SV.now() - this.timers.auto >= 1) {
        this.timers.auto = SV.now();
        SV.Run.save();
      }
      if (SV.Body.dead()) {
        this.die();
        return;
      }
    }
    this.updateShot(dt);
    // Entering the camp square: Normal saves here.
    const p = run.player;
    const inCamp = SV.World.inCamp(a, p.x, p.y);
    if (inCamp && !this.wasInCamp && SV.Run.difficulty().Save === 'camp') SV.Run.save();
    this.wasInCamp = inCamp;
    // Action button label.
    if (!this.aim) this.target = this.panel ? null : this.findTarget();
    const t = this.target;
    this.hud.setAction(this.aim ? this.aimLabel() : t ? t.label : '', !!t || !!this.aim);
    // Spear or bow: a switch when both are in the bag.
    const both = SV.Run.count('spear') && SV.Run.count('bow');
    const cw = this.currentWeapon() || (SV.Run.count('bow') ? 'bow' : 'spear');
    this.hud.setWeapon(!this.panel && both ? (cw === 'bow' ? 'Bow · ' + SV.Run.count('arrow') + ' arrows' : 'Spear') : null, () => this.toggleWeapon());
    // Small buttons: drink while the action button fishes, fill a bottle, catch rain (or snow).
    const sec = [];
    if (!this.panel) {
      const fresh = SV.World.nearFresh(a, p.x, p.y);
      if (fresh && t && t.kind !== 'water') sec.push(['Drink', () => this.drinkHere(!!SV.World.nearSpring(a, p.x, p.y))]);
      if (fresh && SV.Run.count('bottle_empty')) {
        sec.push(['Fill bottle', () => {
          SV.Run.remove('bottle_empty');
          SV.Run.add('bottle_raw');
          SV.Audio.play('water');
          this.ui.toast('Bottle filled. Boil it at the fire to be safe.', SV.C.water);
        }]);
      } else if (SV.Weather.raining() && SV.Run.count('bottle_empty')) {
        sec.push([SV.Weather.snowing() ? 'Catch snow' : 'Catch rain', () => this.catchRain()]);
      }
    }
    this.hud.setSecond(sec);
    // View.
    if (this.shake > 0) this.shake -= dt;
    this.updateCamera();
    this.view.placePlayer(p, this.aim ? this.aim.w : this.currentWeapon(), this.aim ? this.draw() : 0);
    this.view.updateRabbits();
    this.view.updateDeer();
    this.view.updateBeasts();
    this.view.fadeTrees(p.x, p.y);
    this.view.tick(dt);
    this.view.drawAim(p, this.aim ? this.aim.angle : null, this.aimCone(), this.aimRange());
    if (run.tutorial) SV.Intro.update(this, dt, paused);
    // Sound: weather, water, the fire, birds; quiet music while in camp; a fox calls at night.
    this.timers.sound = (this.timers.sound || 0) - dt;
    if (this.timers.sound <= 0) {
      this.timers.sound = 0.25;
      SV.Audio.ambience(a, p);
      SV.Audio.music(inCamp ? 'camp' : null, 0.35);
      const fox = (a.beasts || []).find((b) => b.type === 'fox');
      if (fox && (run.hour >= 20 || run.hour < 5) && Math.random() < 0.006) SV.Audio.playAt('fox_yowl', fox.x, fox.y, 0.8, 1600);
    }
    this.timers.track -= dt;
    if (this.timers.track <= 0) {
      this.timers.track = 0.25;
      this.view.drawTracks(p.x, p.y);
    }
    this.view.drawNight(this.camX, this.camY, this.ui.W(), this.ui.H());
    this.view.drawSky(dt, this.camX, this.camY, this.ui.W(), this.ui.H(), p);
    for (const [m, c] of SV.Weather.drain()) this.ui.toast(m, c);
    this.hud.update();
    this.ui.updateToasts(dt);
  }
};
Object.assign(SV.Area.prototype, SV.Panels, SV.Hunt, SV.Cooking, SV.Fishing, SV.Care);

};
gdjs.MenuCode.userFunc0x1c06500 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: the intro (a guided first run that ends with a bear) =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// A short scripted run on Pine Lake that teaches the basics one step at a time: walk, gather, pick
// berries, eat, drink at the creek, camp, build and light a fire, craft a spear, throw it at a rabbit,
// fetch it. Then night falls and a bear comes out of the trees: it cannot be outrun, and the intro
// ends with the player eaten. run.tutorial = {step, t, ...}; the run is never saved, so a real run's
// save is untouched. The hint box sits under the HUD; an arrow points at the next thing to go to, and
// a pulsing frame marks the button to tap. Seen once: survive.settings.introDone (Skip counts too).
SV.Intro = {
  // Each step: text (string or function), done(g), and optionally enter(g), arrow(g) -> {x, y} in the
  // world, tag(g) -> the button to mark.
  steps: [
    {
      id: 'move',
      text: 'Your floatplane went down on the lake. Help is days away.\nDrag on the left of the screen to walk; push further to run.',
      done: (g, T) => SV.util.dist(SV.run.player.x, SV.run.player.y, T.sx, T.sy) > 160,
    },
    {
      id: 'gather',
      text: () => {
        const c = (id) => Math.min(SV.Run.count(id), SV.Intro.need[id]);
        return 'Walk up to things and tap the action button (bottom right).\nSticks ' + c('stick') + '/5 · Stone ' +
          c('stone') + '/1 · Dry grass ' + c('dry_grass') + '/1';
      },
      arrow: (g) => SV.Intro.nearest(g, (o) => (o.t === 'stick' && SV.Run.count('stick') < 5) || (o.t === 'stone' && !SV.Run.count('stone')) ||
        (o.t === 'grass' && !SV.Run.count('dry_grass'))),
      tag: () => 'action',
      done: () => SV.Run.count('stick') >= 5 && SV.Run.count('stone') >= 1 && SV.Run.count('dry_grass') >= 1,
    },
    {
      id: 'berries',
      text: 'Food! Bushes with red dots have berries. Pick some.',
      arrow: (g) => SV.Intro.nearest(g, (o) => o.t === 'bush' && o.berries > 0),
      tag: () => 'action',
      done: () => SV.Run.count('berries') > 0,
    },
    {
      id: 'eat',
      text: 'Open your Bag and eat the berries.\nDo not let any bar at the top run out.',
      tag: (g) => (g.panel === 'bag' ? 'bag:eat:berries' : g.panel ? null : 'bag'),
      done: () => SV.run.stats.eaten > 0,
    },
    {
      id: 'drink',
      text: 'Water is low. Follow the arrow to the creek and tap Drink.\n(Creek water can make you sick: boil it when you can.)',
      arrow: (g) => SV.Intro.creekPoint(g),
      tag: (g) => (g.panel === 'bag' ? 'bag:close' : g.target && g.target.label === 'Drink' ? 'action' :
        (g.hud.secondKey || '').startsWith('Drink') ? 'second' : null),
      done: (g, T) => T.drank,
    },
    {
      id: 'camp',
      text: 'Head back to camp, the square of bare earth, and tap Camp to open the camp menu.',
      arrow: (g) => (g.panel || (g.target && g.target.kind === 'camp') ? null : { x: g.area.cx, y: g.area.cy }),
      tag: (g) => (g.panel === 'bag' ? 'bag:close' : g.target && g.target.kind === 'camp' ? 'action' : null),
      done: (g) => g.panel === 'camp',
    },
    {
      id: 'fire',
      text: 'Build a fire pit, then light it with a match.\nFire keeps you warm, cooks, and keeps most animals away.',
      arrow: (g) => (g.panel ? null : { x: g.area.cx, y: g.area.cy }),
      tag: (g) => (g.panel !== 'camp' ? null : g.area.fire.built ? 'camp:light' : 'camp:buildfire'),
      done: (g) => g.area.fire.lit,
    },
    {
      id: 'spear',
      text: 'Now a weapon. Tap Craft and make a spear from 2 sticks and a stone.',
      arrow: (g) => (g.panel ? null : { x: g.area.cx, y: g.area.cy }),
      tag: (g) => (g.panel === 'camp' ? 'camp:craft' : g.panel === 'craft' ? 'craft:spear' : null),
      done: () => SV.Run.count('spear') > 0,
    },
    {
      id: 'hunt',
      text: 'A rabbit! Tap Forage and walk towards it.\nHold the action button to aim, let go to throw.',
      enter: (g) => SV.Intro.spawnRabbit(g),
      arrow: (g) => {
        if (g.panel) return null;
        const r = g.area.rabbits.find((x) => x.id === SV.run.tutorial.rabbit) || g.area.rabbits[0];
        return r && r.state !== 'hidden' ? { x: r.x, y: r.y } : null;
      },
      tag: (g) => (g.panel === 'craft' ? 'craft:back' : g.panel === 'camp' ? 'camp:forage' : g.panel ? null : 'action'),
      done: (g, T) => T.threw && !g.shot,
    },
    {
      id: 'fetch',
      text: () => (SV.run.stats.caught ? 'Got it! ' : 'Missed. ') + 'Pick your spear back up.' +
        '\nChasing animals costs calories: pick your hunts.',
      arrow: (g) => SV.Intro.nearest(g, (o) => o.t === 'item' && o.item === 'spear'),
      tag: () => 'action',
      done: () => SV.Run.count('spear') > 0,
    },
    {
      id: 'hill',
      text: 'This game is about getting back to civilization alive. To find the way, climb that big rock and look around.',
      arrow: (g) => (g.panel ? null : SV.Intro.nearest(g, (o) => o.t === 'hill')),
      tag: (g) => (g.panel === 'bag' ? 'bag:close' : g.target && g.target.label === 'Climb the rock' ? 'action' : null),
      done: (g) => !!g.area.scouted,
    },
    {
      id: 'lookout',
      text: 'There is the road! Once you walk on, it is easy to get turned around: find a big rock to climb wherever you camp and check your way.',
      tag: (g) => (g.panel === 'lookout' ? 'lookout:down' : null),
      done: (g) => g.panel !== 'lookout',
    },
    {
      id: 'logs',
      text: () => 'Firewood for your next camp? Pick up all those logs.\nLogs ' + Math.min(5, SV.Run.count('log')) + '/5',
      arrow: (g) => (g.panel ? null : SV.Intro.nearest(g, (o) => o.t === 'item' && o.item === 'log')),
      tag: (g) => (g.panel === 'bag' ? 'bag:close' : 'action'),
      done: () => SV.Run.count('log') >= 5 || !SV.Travel.canTravel(),
    },
    {
      id: 'heavy',
      text: () => 'Too heavy! ' + SV.util.kg(SV.Run.weight()) + ' / ' + SV.Run.carryLimit() + ' kg (top right). Over the limit you cannot travel at all. Open the Bag and drop logs.',
      tag: (g) => (g.panel === 'bag' ? 'bag:drop:log' : g.panel ? null : 'bag'),
      done: () => SV.Travel.canTravel(),
    },
    {
      id: 'travel',
      text: 'A heavy bag makes every mile take longer. Now go to camp, tap Travel on and take the road you saw from the rock.',
      arrow: (g) => (g.panel ? null : { x: g.area.cx, y: g.area.cy }),
      tag: (g) => {
        if (g.panel === 'bag') return 'bag:close';
        if (g.panel === 'camp') return 'camp:travel';
        if (g.panel === 'travel') return 'travel:' + SV.Travel.paths(g.area).findIndex((o) => o.kind === 'toward');
        return g.target && g.target.kind === 'camp' ? 'action' : null;
      },
      done: () => SV.run.areaNo >= 2,
    },
    {
      id: 'dusk',
      text: 'A new valley, one step closer to home. But the walk took hours, night is falling, and there is no fire here...',
      enter: (g, T) => {
        if (g.panel) g.closePanel();
        T.dusk = true;
        T.duskRate = Math.max(0.15, (21.3 - SV.run.hour) / 6); // night in about 6 seconds
      },
      done: (g, T) => T.t > 6.5 && (SV.run.hour >= 21.1 || SV.run.hour < 5),
    },
    {
      id: 'bear',
      text: 'Something big is crashing through the trees...\nA BEAR! RUN!',
      enter: (g) => SV.Intro.spawnBear(g),
      done: () => false,
    },
  ],
  need: { stick: 5, stone: 1, dry_grass: 1 },

  seen() {
    return !!SV.Audio.settings().introDone;
  },
  markSeen() {
    const s = SV.Audio.settings();
    s.introDone = true;
    SV.Store.set(SV.Audio.KEY, JSON.stringify(s));
  },
  // From the menu: a fixed little run, then the Area scene.
  start(menu) {
    const run = SV.Run.create({ difficulty: 'normal', map: 'pinelake', profession: 'hunter', extras: [] });
    run.tutorial = { step: 0, t: 0 };
    run.inv = { matches: 3 };
    run.player.water = 45;
    run.weather = { kind: 'clear', until: 1e9, next: 'clear', warned: false };
    run.areaNo = 1;
    run.remaining = 3; // the hilltop shows the road about 3 areas away (the intro never gets there)
    const a = (run.area = SV.World.generate(1, 'side', ''));
    a.beasts = [];
    a.beastRespawns = [];
    // Start just below the camp square, with what you need close by.
    const half = (SV.B().CampSize || 280) / 2;
    const sx = a.cx;
    const sy = a.cy + half + 230;
    run.player.x = sx;
    run.player.y = sy;
    run.tutorial.sx = sx;
    run.tutorial.sy = sy;
    const spots = [
      ['stick', -190, 70], ['stick', -260, -30], ['stick', 170, 100], ['stick', 250, -10], ['stick', 20, 200], ['stick', -80, 260],
      ['stone', 110, 230], ['grass', -200, 200], ['bush', 330, 190],
    ];
    for (const [t, dx, dy] of spots) {
      const x = sx + dx;
      const y = sy + dy;
      // Clear trees and rocks from the spot (and the way to it).
      a.objs = a.objs.filter((o) => !((o.solid || o.t === 'tree' || o.t === 'rock') && SV.util.dist(o.x, o.y, x, y) < 90));
      const o = { id: a.nextId++, t, x: Math.round(x), y: Math.round(y), r: t === 'bush' ? 24 : 10, a: Math.random() * 3 };
      if (t === 'bush') Object.assign(o, { berries: 3, max: 3, regrowAt: 0 });
      a.objs.push(o);
    }
    a.objs = a.objs.filter((o) => !((o.solid || o.t === 'tree' || o.t === 'rock') && SV.util.dist(o.x, o.y, sx, sy) < 120));
    this.placeHill(a);
    SV.run = run;
    SV.pendingMessages = null;
    menu.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Area');
  },
  // A hill a short walk from camp (away from the creek and from where you start), with 5 logs on the way.
  placeHill(a) {
    a.objs = a.objs.filter((o) => o.t !== 'hill');
    const half = (SV.B().CampSize || 280) / 2;
    const d = half + 420;
    let hx = a.cx;
    let hy = a.cy - d;
    for (const ang of [-Math.PI / 2, Math.PI, 0, -2.4, -0.75, 2.4, 0.75]) {
      const x = a.cx + Math.cos(ang) * d;
      const y = a.cy + Math.sin(ang) * d;
      const inside = x > 300 && y > 300 && x < a.size - 300 && y < a.size - 300;
      const dry = !a.creek || SV.World.creekDist(a, x, y) > a.creek.w / 2 + 170;
      if (inside && dry) {
        hx = x;
        hy = y;
        break;
      }
    }
    a.objs = a.objs.filter((o) => !((o.solid || o.t === 'tree' || o.t === 'rock') && SV.util.dist(o.x, o.y, hx, hy) < 190));
    a.objs.push({ id: a.nextId++, t: 'hill', x: Math.round(hx), y: Math.round(hy), r: 105, solid: true, size: 1 });
    const ux = (a.cx - hx) / d;
    const uy = (a.cy - hy) / d;
    for (let i = 0; i < 5; i++) {
      const along = 170 + i * 45;
      const side = (i % 2 ? 1 : -1) * (30 + i * 8);
      const x = hx + ux * along - uy * side;
      const y = hy + uy * along + ux * side;
      a.objs = a.objs.filter((o) => !((o.solid || o.t === 'tree' || o.t === 'rock') && SV.util.dist(o.x, o.y, x, y) < 60));
      a.objs.push({ id: a.nextId++, t: 'item', item: 'log', x: Math.round(x), y: Math.round(y), r: 12 });
    }
  },
  // Travel on is locked until the intro's travel step.
  canTravel() {
    const T = SV.run && SV.run.tutorial;
    return !T || T.step >= this.steps.findIndex((s) => s.id === 'travel');
  },
  active() {
    return !!(SV.run && SV.run.tutorial);
  },
  // Time runs slower in the intro (until dusk, when it runs fast).
  timeMul() {
    const T = SV.run && SV.run.tutorial;
    if (!T) return 1;
    return T.dusk ? 1 : 0.25;
  },
  note(what) {
    const T = SV.run && SV.run.tutorial;
    if (!T) return;
    if (what === 'drink') T.drank = true;
    if (what === 'throw') T.threw = true;
  },
  // ---------- in the Area scene ----------
  begin(g) {
    this.g = g;
    this.arrowShape = SV.paint(g.scene, 'UI', 0, 0, 140);
    this.shownStep = -1;
    this.lastText = null;
    this.enter(g, SV.run.tutorial.step);
  },
  enter(g, i) {
    const T = SV.run.tutorial;
    T.step = i;
    T.t = 0;
    const s = this.steps[i];
    if (s && s.enter) s.enter(g, T);
  },
  update(g, dt, paused) {
    const T = SV.run.tutorial;
    if (!T || this.g !== g) return;
    const s = this.steps[T.step];
    if (!s) return;
    if (!paused) T.t += dt;
    if (T.dusk && !paused && SV.run.hour < 21.3 && SV.run.hour > 5) SV.Run.advance(dt * (T.duskRate || 0.15));
    if (!SV.run.over && s.done(g, T)) {
      SV.Audio.play('levelup', 0.4);
      this.enter(g, T.step + 1);
      return;
    }
    if (s.id === 'bear' && !paused) this.bear(g, dt);
    this.drawHint(g, s);
    this.drawArrow(g, s);
  },
  drawHint(g, s) {
    const ui = g.ui;
    const text = typeof s.text === 'function' ? s.text(g) : s.text;
    const key = SV.run.tutorial.step + '|' + text + '|' + ui.W() + '|' + !!SV.run.over + '|' + SV.Device.desktop();
    if (key === this.lastText) return;
    this.lastText = key;
    ui.clear('intro');
    if (SV.run.over) {
      ui.toastTop = null;
      return;
    }
    const W = ui.W();
    const x = 16;
    const y = 152;
    const w = W - 32;
    const t = ui.text(text, x + 20, y + 14, 23, SV.C.text, 'intro', 152, { w: w - 170, wrap: true });
    const h = Math.max(110, Math.min(140, t.getHeight() + 30)); // panels start at y 300
    ui.rect(x, y, w, h, '20;26;18', 0.9, 'intro', 150, 14);
    ui.add(SV.paint(g.scene, 'UI', x, y, 151, (o) => {
      o.setFillOpacity(0);
      o.setOutlineColor(SV.C.accent);
      o.setOutlineOpacity(255);
      o.setOutlineSize(3);
      o.drawFilletRectangle(0, 0, w, h, 14);
    }), 'intro');
    const n = this.steps.length;
    ui.text('Intro ' + (SV.run.tutorial.step + 1) + '/' + n, x + w - 136, y + 12, 20, SV.C.accent, 'intro', 152, { w: 120, align: 'center' });
    ui.button('intro:skip', 'Skip', x + w - 132, y + h - 62, 112, 50, () => this.skip(g), 'intro', 153, { size: 22 });
    ui.toastTop = y + h + 10;
  },
  // An arrow over the next place to go (or at the screen edge, pointing to it), and a frame around
  // the button to tap.
  drawArrow(g, s) {
    const o = this.arrowShape;
    o.clear();
    if (SV.run.over) return;
    const ui = g.ui;
    const W = ui.W();
    const H = ui.H();
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 180);
    SV.fill(o, SV.C.accent, 0.95);
    o.setOutlineColor('40;30;10');
    o.setOutlineOpacity(255);
    o.setOutlineSize(3);
    const w = s.arrow && s.arrow(g);
    if (w) {
      let sx = w.x - g.camX + W / 2;
      let sy = w.y - g.camY + H / 2;
      const top = (ui.toastTop || 300) + 110; // below the hint and its toasts
      const bottom = H - 300;
      if (sx > 40 && sx < W - 40 && sy > top + 60 && sy < bottom + 200) {
        // Above it, bobbing, pointing down.
        const by = sy - 46 - pulse * 14;
        this.tri(o, sx, by, Math.PI / 2);
      } else {
        // At the edge of the screen, pointing towards it.
        const cx = W / 2;
        const cy = (top + bottom) / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const k = Math.min(Math.abs((W / 2 - 50) / (Math.cos(ang) || 1e-6)), Math.abs(((bottom - top) / 2) / (Math.sin(ang) || 1e-6)));
        sx = cx + Math.cos(ang) * (k - pulse * 12);
        sy = cy + Math.sin(ang) * (k - pulse * 12);
        this.tri(o, sx, sy, ang);
      }
    }
    const tag = s.tag && s.tag(g);
    const h = tag && ui.findHit(tag);
    if (h && !h.disabled) {
      o.setFillOpacity(0);
      o.setOutlineColor(SV.C.accent);
      o.setOutlineSize(4 + pulse * 3);
      const m = 6 + pulse * 5;
      if (tag === 'action') o.drawCircle(h.x + h.w / 2, h.y + h.h / 2, h.w / 2 + m);
      else o.drawFilletRectangle(h.x - m, h.y - m, h.x + h.w + m, h.y + h.h + m, 16);
    }
  },
  // A filled arrow head at (x, y) pointing along angle a.
  tri(o, x, y, a) {
    const L = 34;
    const Wd = 24;
    const p = (dx, dy) => [x + Math.cos(a) * dx - Math.sin(a) * dy, y + Math.sin(a) * dx + Math.cos(a) * dy];
    o.beginFillPath();
    o.drawPathMoveTo(...p(L / 2, 0));
    o.drawPathLineTo(...p(-L / 2, -Wd));
    o.drawPathLineTo(...p(-L / 4, 0));
    o.drawPathLineTo(...p(-L / 2, Wd));
    o.closePath();
    o.endFillPath();
  },
  nearest(g, pred) {
    const p = SV.run.player;
    let best = null;
    let bd = 1e9;
    for (const o of g.area.objs) {
      if (!pred(o)) continue;
      const d = SV.util.dist(p.x, p.y, o.x, o.y);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best && { x: best.x, y: best.y };
  },
  creekPoint(g) {
    if (g.panel) return null;
    const c = g.area.creek;
    if (!c) return null;
    const p = SV.run.player;
    let best = null;
    let bd = 1e9;
    for (const [x, y] of c.pts) {
      const d = SV.util.dist(p.x, p.y, x, y);
      if (d < bd) {
        bd = d;
        best = { x, y };
      }
    }
    // Point at the bank, not the middle of the water.
    if (best && bd > 1) {
      const k = Math.min(1, (c.w / 2 + 20) / bd);
      best = { x: best.x + (p.x - best.x) * k, y: best.y + (p.y - best.y) * k };
    }
    return best;
  },
  // A rabbit nibbling in the open below the camp.
  spawnRabbit(g) {
    const a = g.area;
    const x = a.cx + 260;
    const y = a.cy + (SV.B().CampSize || 280) / 2 + 300;
    const burrow = a.objs.find((o) => o.t === 'burrow') || { id: 0, x, y };
    const r = SV.Animals.newRabbit(a, burrow);
    Object.assign(r, { x, y, tx: x, ty: y, state: 'graze', wait: 6, lastTx: x, lastTy: y });
    a.rabbits.push(r);
    g.view.addRabbit(r);
    SV.run.tutorial.rabbit = r.id;
  },
  // The bear: out of the dark, from the side away from the camp. It watches a moment, then comes.
  spawnBear(g) {
    const a = g.area;
    const p = SV.run.player;
    // Straight above or below you (so it is on screen), on the side away from the camp if that is inside
    // the area, else the nearest direction that is.
    let ang = p.y >= a.cy ? Math.PI / 2 : -Math.PI / 2;
    const d = 430;
    const inside = (an) => {
      const x = p.x + Math.cos(an) * d;
      const y = p.y + Math.sin(an) * d;
      return x > 160 && y > 160 && x < a.size - 160 && y < a.size - 160;
    };
    for (let i = 0; i < 16 && !inside(ang); i++) ang += (i % 2 ? -1 : 1) * (i + 1) * (Math.PI / 8);
    const b = SV.Beasts.make(a, 'bear');
    Object.assign(b, { x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d, state: 'alert', scripted: true, t: 0, angle: ang + Math.PI, hp: 99 });
    a.beasts.push(b);
    g.view.addBeast(b);
    SV.Audio.play('bear_growl', 1);
    g.shake = 0.3;
  },
  bear(g, dt) {
    const a = g.area;
    const b = a.beasts.find((x) => x.scripted);
    if (!b) return;
    const p = SV.run.player;
    const D = SV.Beasts.def('bear');
    const toP = Math.atan2(p.y - b.y, p.x - b.x);
    const pd = SV.util.dist(b.x, b.y, p.x, p.y);
    b.t += dt;
    if (b.state === 'alert') {
      b.angle = toP;
      if (b.t > 1.4) {
        b.state = 'charge';
        b.t = 0;
        SV.Audio.play('bear_roar', 1);
      }
    } else if (b.state === 'charge') {
      // Faster than you can run, and it does not care about your fire.
      // Close in, it goes straight for you (a turn limit would let it circle you).
      if (pd < 260) b.angle = toP;
      else SV.Beasts.turn(b, toP, 5 * dt);
      // (straight through the undergrowth: trees and rocks do not stop it)
      b.x += Math.cos(b.angle) * 500 * dt;
      b.y += Math.sin(b.angle) * 500 * dt;
      if (pd < (D.Radius || 36) + 24) {
        g.beastEv.bite(b, 55);
        // (this runs after the frame's death check, and healing would lift 0 health again)
        if (SV.Body.dead()) {
          g.die();
          return;
        }
        b.state = 'back';
        b.t = 0;
      }
    } else if (b.state === 'back') {
      b.angle = toP;
      if (b.t > 0.8) {
        b.state = 'charge';
        b.t = 0;
      }
    }
  },
  skip(g) {
    this.markSeen();
    SV.menuScreen = 'difficulty';
    g.leaving = true;
    g.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
  },
  // The end panel of the intro (the bear got you).
  openEnd(g) {
    this.markSeen();
    if (this.arrowShape) this.arrowShape.clear();
    g.ui.clear('intro');
    g.ui.toastTop = null;
    g.hud.update(true);
    // A moment to see it happen (the bear on you, the roar), then the panel.
    SV.Audio.play('bear_roar', 1);
    setTimeout(() => {
      if (SV.game === g && !g.leaving) this.showEnd(g);
    }, 1600);
  },
  showEnd(g) {
    const box = g.openPanel('end', 'Eaten by a bear', 900);
    SV.Audio.stopLoops();
    SV.Audio.music(null);
    SV.Audio.play('death');
    const lines = [
      g.deathCause(),
      'Bears are rare, but out here one bad night is all it takes.',
      'That was the intro. You know the basics now: gather, eat, drink, build a fire, craft, hunt, find the way from a lookout rock, and travel light.',
      'Next time: make camp and light a fire before dark, and give bears a wide berth. Get back to civilization alive.',
    ];
    let y = box.y;
    lines.forEach((l, i) => {
      const t = g.ui.text(l, box.x, y, i ? 26 : 30, i ? SV.C.text : SV.C.bad, 'panel', 110, { w: box.w, wrap: true });
      y += t.getHeight() + 20;
    });
    g.ui.button('end:start', 'Start your first run', box.x, box.bottom - 200, box.w, 90, () => {
      SV.menuScreen = 'difficulty';
      g.leaving = true;
      g.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
    }, 'panel', 110, { size: 30, color: '70;88;46' });
    g.ui.button('end:menu', 'Main menu', box.x, box.bottom - 96, box.w, 90, () => {
      g.leaving = true;
      g.scene.requestChange(gdjs.SceneChangeRequest.REPLACE_SCENE, 'Menu');
    }, 'panel', 110, { size: 30 });
  },
};

};
gdjs.MenuCode.userFunc0x12d0d20 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: web platforms (Playgama Bridge): rewarded ads, the leaderboard =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// The Playgama Bridge extension (bundled by tools/build_project.py from tools/vendor/playgama-bridge) loads the
// Bridge SDK. On a real platform (Playgama, Yandex, CrazyGames, ...) this file:
//   - tells the platform the game is ready (game_ready) once the menu is up;
//   - pauses the game and mutes it while the platform asks (pause, sound off, an ad on screen, tab hidden);
//   - shows rewarded ads the player chooses (the care package, src/10_care.js);
//   - sends the run's score to the platform's leaderboard (src/14_board.js).
// Anywhere else (your computer, GDevelop's preview, the play-test link) Bridge is missing or runs its local "mock"
// platform: with Platform.TestRewardedAds the reward comes at once with no ad (marked TEST), so it can be tried.
// Saves go to the platform's storage (Bridge storage) on a real platform, browser storage elsewhere (SV.Store).
// Settings: global variable Platform (data/game_data.json).
SV.Platform = SV.Platform || {
  state: 'start', // start -> waiting (for Bridge) -> loading (the saved data) -> ready
  t0: 0,
  bridge: null, // the Bridge SDK on a real platform; null in local play (browser storage)
  cache: null, // platform storage, key -> string (null: browser storage is used)
  dirty: {},
  flushTimer: null,
  readySent: false,
  paused: false, // the platform paused the game
  adOpen: false, // an ad is on screen
  audioOff: false, // the platform turned the sound off
  hidden: false, // the page is in the background
  pending: null, // the rewarded ad being shown
  interstitials: 0, // how many were asked for (tests)

  data() {
    return (SV.data && SV.data.platform) || {};
  },
  extensionPresent() {
    return typeof window !== 'undefined' && (!!window.bridgeOptions || !!gdjs._playgamaBridgeExtension);
  },
  // The real platform's Bridge once connected (null in local play and on Bridge's local "mock").
  real() {
    return this.bridge;
  },
  // Called by SV.Boot every frame until it says yes: waits for Bridge, then (on a real platform) for the saved
  // data, so the menu never shows before the player's save is loaded.
  ready() {
    if (this.state === 'ready') return true;
    if (this.state === 'start') {
      this.state = 'waiting';
      this.t0 = Date.now();
      this.watchPage();
      if (this.data().Bridge === false || (!this.extensionPresent() && !window.SV_TEST_BRIDGE)) return this.finish();
    }
    if (this.state !== 'waiting') return false;
    // SV_TEST_BRIDGE: a stand-in platform for the bridge play-test.
    const b = typeof window !== 'undefined' ? window.SV_TEST_BRIDGE || window.bridge : null;
    if (b && b.isInitialized) {
      if (!b.platform || !b.platform.id || b.platform.id === 'mock') return this.finish();
      this.state = 'loading';
      this.connect(b);
      return false;
    }
    if (Date.now() - this.t0 > (this.data().BridgeTimeout || 8) * 1000) {
      console.warn('Into the Thicket: Playgama Bridge did not start; playing with browser storage');
      return this.finish();
    }
    return false;
  },
  finish() {
    this.state = 'ready';
    return true;
  },
  connect(b) {
    this.bridge = b;
    this.audioOff = b.platform.isAudioEnabled === false;
    try {
      b.platform.on('pause_state_changed', (p) => this.set('paused', !!p));
      b.platform.on('audio_state_changed', (on) => this.set('audioOff', !on));
      const ad = (st) => {
        if (st === 'opened') this.set('adOpen', true);
        else if (st === 'closed' || st === 'failed') this.set('adOpen', false);
      };
      if (b.advertisement.interstitialState === 'opened') this.adOpen = true;
      b.advertisement.on('interstitial_state_changed', ad);
      b.advertisement.on('rewarded_state_changed', (st) => {
        ad(st);
        this.onRewardedState(st);
      });
    } catch (e) {
      console.warn('Into the Thicket: Bridge events', e);
    }
    const done = () => this.finish();
    this.loadStored().then(done).catch((e) => {
      console.warn('Into the Thicket: platform storage unavailable', e);
      this.cache = this.cache || {};
      done();
    });
  },
  // Every key the game keeps, read in one call.
  keys() {
    return [SV.SAVE_KEY, SV.RESUME_KEY, SV.Audio.KEY, SV.Board.KEY];
  },
  loadStored() {
    const keys = this.keys();
    return this.bridge.storage.get(keys).then((vals) => {
      this.cache = {};
      keys.forEach((k, i) => {
        const v = vals ? vals[i] : null;
        if (v !== null && v !== undefined && v !== '') this.cache[k] = typeof v === 'string' ? v : JSON.stringify(v);
      });
    });
  },
  // Writes are gathered for a moment and sent together (Bridge asks for few writes, all changed keys at once).
  scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => this.flush(), (this.data().SaveDelay || 1.5) * 1000);
  },
  flush() {
    clearTimeout(this.flushTimer);
    this.flushTimer = null;
    const keys = Object.keys(this.dirty);
    if (!keys.length || !this.bridge || !this.cache) return;
    this.dirty = {};
    const del = keys.filter((k) => this.cache[k] === undefined);
    const put = keys.filter((k) => this.cache[k] !== undefined);
    const retry = (e) => {
      console.warn('Into the Thicket: platform save failed, trying again', e);
      for (const k of keys) this.dirty[k] = true;
      this.scheduleFlush();
    };
    try {
      if (put.length) this.bridge.storage.set(put, put.map((k) => this.cache[k])).catch(retry);
      if (del.length) this.bridge.storage.delete(del).catch(retry);
    } catch (e) {
      retry(e);
    }
  },
  watchPage() {
    if (typeof document === 'undefined' || this.pageWatched) return;
    this.pageWatched = true;
    document.addEventListener('visibilitychange', () => {
      this.set('hidden', document.visibilityState === 'hidden');
      if (this.hidden) this.flush(); // the player may be leaving: save now
    });
    window.addEventListener('pagehide', () => this.flush());
  },
  // Every frame from both scenes.
  tick(scene) {
    if (this.scene !== scene) {
      this.scene = scene;
      this.apply();
    }
  },
  // The first screen is drawn and can be played: the platform hides its loading screen.
  // Bridge keeps its own loading overlay over the game until then (also on its local "mock" platform).
  gameReady() {
    if (this.readySent) return;
    this.readySent = true;
    this.releaseOverlay();
    const w = typeof window !== 'undefined' ? window.bridge : null;
    for (const b of new Set([this.bridge, w && w.isInitialized ? w : null])) {
      if (!b) continue;
      try {
        b.platform.sendMessage('game_ready');
      } catch (e) {
        // ignore
      }
    }
  },
  // Bridge's loading screen (#loading-overlay, from the Bridge script on Playgama's CDN) stays over the
  // canvas for seconds after the menu is up and swallows every tap, so the first taps on the title
  // screen did nothing (Playgama's content check: "Play didn't start it"). Once the game is ready it
  // fades at once and lets taps through; Bridge still removes it itself.
  releaseOverlay() {
    if (typeof document === 'undefined') return;
    const free = () => {
      const o = document.getElementById('loading-overlay');
      if (!o) return false;
      o.style.pointerEvents = 'none';
      o.style.transition = 'opacity 250ms ease';
      o.style.opacity = '0';
      return true;
    };
    free();
    // It can still be added late (Bridge shows it while it loads): keep checking for a while.
    let n = 0;
    const t = setInterval(() => {
      free();
      if (++n > 60) clearInterval(t);
    }, 250);
  },
  set(flag, value) {
    if (this[flag] === value) return;
    this[flag] = value;
    this.apply();
  },
  // The game stands still while this is true.
  halted() {
    return this.paused || this.adOpen || this.hidden;
  },
  apply() {
    try {
      if (this.scene) gdjs.evtTools.sound.setGlobalVolume(this.scene, this.audioOff || this.halted() ? 0 : 100);
    } catch (e) {
      // ignore
    }
    // Halted: the scene's clock stops too, so sprite animations (a rabbit's run cycle) freeze with the game.
    try {
      if (this.scene) this.scene.getTimeManager().setTimeScale(this.halted() ? 0 : 1);
    } catch (e) {
      // ignore
    }
  },

  // ---- interstitial ads: asked for at natural pauses (a new area, the end of a run, back to the menu).
  // Bridge decides whether one shows (the first is held back, then at most one a minute or the platform's
  // own rule); never in the intro.
  interstitial(placement) {
    if (this.data().Interstitials === false || (SV.run && SV.run.tutorial)) return;
    this.interstitials++;
    const b = this.bridge;
    if (!b || !b.advertisement || !b.advertisement.isInterstitialSupported) return;
    try {
      b.advertisement.showInterstitial(placement);
    } catch (e) {
      // no ad: the game goes on
    }
  },

  // ---- rewarded ads
  rewardedMode() {
    if (this.data().RewardedAds === false) return 'none';
    const b = this.real();
    if (b) return b.advertisement && b.advertisement.isRewardedSupported ? 'platform' : 'none';
    return this.data().TestRewardedAds ? 'test' : 'none';
  },
  canReward() {
    return this.rewardedMode() !== 'none' && !this.pending;
  },
  // onReward() only when the platform says the ad was watched; onEnd(got) when it is closed.
  rewarded(placement, onReward, onEnd) {
    if (!this.canReward()) return false;
    if (this.rewardedMode() === 'test') {
      onReward();
      if (onEnd) onEnd(true);
      return true;
    }
    this.pending = { placement, onReward, onEnd, got: false };
    try {
      this.real().advertisement.showRewarded(placement);
    } catch (e) {
      this.onRewardedState('failed');
    }
    return true;
  },
  onRewardedState(s) {
    const r = this.pending;
    if (!r) return;
    if (s === 'rewarded' && !r.got) {
      r.got = true;
      try {
        r.onReward();
      } catch (e) {
        console.warn('Survive: reward', e);
      }
    }
    if (s === 'closed' || s === 'failed') {
      this.pending = null;
      if (r.onEnd) r.onEnd(r.got);
    }
  },

  // ---- the leaderboard
  // 'in_game' (we draw it from getEntries), 'native' / 'native_popup' (the platform shows it), or 'not_available'.
  boardType() {
    const b = this.real();
    return (b && b.leaderboards && b.leaderboards.type) || 'not_available';
  },
  boardId() {
    return this.data().Leaderboard || 'best_run';
  },
  submit(score) {
    const t = this.boardType();
    if (t === 'not_available') return;
    try {
      this.real().leaderboards.setScore(this.boardId(), score).catch((e) => console.warn('Survive: setScore', e));
    } catch (e) {
      console.warn('Survive: setScore', e);
    }
  },
  // done(entries or null): [{name, score, rank}].
  entries(done) {
    if (this.boardType() !== 'in_game') {
      done(null);
      return;
    }
    try {
      this.real().leaderboards.getEntries(this.boardId())
        .then((list) => done(list || []))
        .catch(() => done(null));
    } catch (e) {
      done(null);
    }
  },
  showNative() {
    try {
      if (this.boardType() === 'native_popup') this.real().leaderboards.showNativePopup(this.boardId());
    } catch (e) {
      // ignore
    }
  },
};

// ----- Desktop or touch: on a real platform Bridge's device.type decides; elsewhere, a mouse and no touch screen.
// Desktop: keyboard and mouse, no joystick or round action button (Playgama 1.5.4), and texts name keys and clicks;
// touch screens never see key hints (1.4.7).
SV.Device = {
  desktop() {
    // Any real touch switches to touch controls for good: a touch laptop, or a tablet Bridge took for a computer.
    if (this.touched) return false;
    if (this.known !== undefined) return this.known;
    let d = false;
    const b = SV.Platform.real();
    if (typeof window !== 'undefined' && window.SV_TEST_DESKTOP !== undefined) d = !!window.SV_TEST_DESKTOP;
    else if (b && b.device && b.device.type) d = b.device.type === 'desktop' && !this.ipad();
    else if (typeof window !== 'undefined') {
      const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const touch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || 'ontouchstart' in window;
      d = !coarse && !touch;
    }
    if (SV.Platform.state === 'ready') this.known = d; // decided once the platform is known
    return d;
  },
  // Texts written for touch, said for the keyboard and mouse on desktop.
  PHRASES: [
    ['Drag on the left of the screen to walk; push further to run.', 'Walk with WASD or the arrow keys; hold Shift to run, C to sneak.'],
    ['tap the action button (bottom right)', 'press Space (or click the field)'],
    ['Hold the action button to aim, let go to throw.', 'Hold Space or the mouse button to aim at the cursor, let go to throw.'],
    ['Hold the action button to draw, release to shoot.', 'Hold Space or the mouse button to draw, release to shoot.'],
    ['Hold to draw the bow, release to shoot.', 'Hold Space or the mouse button to draw the bow, release to shoot.'],
    ['Hold to aim, release to throw.', 'Hold Space or the mouse button to aim, release to throw.'],
    ['tap to switch', 'Q or click to switch'],
  ],
  // iPadOS Safari shows a Mac user agent, so Bridge (user agent only) says "desktop": a Mac has no touch points.
  ipad() {
    try {
      return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    } catch (e) {
      return false;
    }
  },
  say(s) {
    if (!s || !this.desktop()) return s;
    for (const [a, b] of this.PHRASES) if (s.includes(a)) s = s.split(a).join(b);
    return s.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click');
  },
};

// ----- Language: only from Bridge's platform.language (Playgama 3.4.2), never the browser's or the device's.
// The game starts in that language if it has it (Platform.Languages), otherwise in English, the default and the
// fallback. Today the game is English only: a translation adds its code to Platform.Languages and its texts.
SV.Lang = {
  current: 'en', // the language the game shows
  platform: null, // what Bridge said (ISO 639-1), null without Bridge
  pick() {
    const w = typeof window !== 'undefined' ? window : {};
    const b = SV.Platform.real() || (w.bridge && w.bridge.isInitialized ? w.bridge : null);
    let code = null;
    try {
      code = b && b.platform && b.platform.language ? String(b.platform.language).toLowerCase().slice(0, 2) : null;
    } catch (e) {
      code = null;
    }
    this.platform = code;
    const have = SV.Platform.data().Languages || ['en'];
    this.current = code && have.includes(code) ? code : 'en';
    try {
      document.documentElement.lang = this.current;
    } catch (e) {
      // ignore
    }
    return this.current;
  },
};

};
gdjs.MenuCode.userFunc0x1129f58 = function GDJSInlineCode(runtimeScene) {
"use strict";
// ===== Survive: run scores and the "Best runs" board =====
const SV = (gdjs.Survive = gdjs.Survive || {});
// Every finished run (rescued or dead, not the intro) gets a score (Score in data/game_data.json):
//   miles walked x PerMile + days survived x PerDay, and if rescued Rescue + PerFastDay for each day under
//   FastDays; all x the difficulty's ScoreMul.
// The best Score.Keep runs on this device are kept (survive.board); the score also goes to the platform's
// leaderboard where there is one (SV.Platform.submit).
SV.Board = {
  KEY: 'survive.board',
  parts(run, outcome) {
    const S = (SV.data && SV.data.score) || {};
    const dif = SV.byId(SV.data.difficulties, run.difficulty) || {};
    const miles = run.miles || 0;
    const days = run.day || 1;
    const p = {
      miles: Math.round(miles * (S.PerMile || 10)),
      days: days * (S.PerDay || 50),
      rescue: outcome === 'rescued' ? (S.Rescue || 5000) : 0,
      fast: outcome === 'rescued' ? Math.max(0, (S.FastDays || 20) - days) * (S.PerFastDay || 250) : 0,
      mul: dif.ScoreMul || 1,
    };
    p.total = Math.round((p.miles + p.days + p.rescue + p.fast) * p.mul);
    return p;
  },
  list() {
    try {
      const l = JSON.parse(SV.Store.get(this.KEY) || '[]');
      return Array.isArray(l) ? l : [];
    } catch (e) {
      return [];
    }
  },
  // Score a finished run once. Returns {parts, rank (1-based on this device, 0 if not kept), best}.
  record(run, outcome) {
    if (!run || run.tutorial) return null;
    if (run.scored) return run.scored;
    const parts = this.parts(run, outcome);
    const S = (SV.data && SV.data.score) || {};
    const map = SV.byId(SV.data.maps, run.map) || {};
    const dif = SV.byId(SV.data.difficulties, run.difficulty) || {};
    const prof = SV.byId(SV.data.professions, run.profession) || {};
    const entry = { score: parts.total, outcome, days: run.day, miles: run.miles || 0, map: map.Name || run.map,
      dif: dif.Name || run.difficulty, prof: prof.Name || run.profession, at: Date.now() };
    const l = this.list();
    const prevBest = l.length ? l[0].score : 0;
    l.push(entry);
    l.sort((a, b) => b.score - a.score);
    const kept = l.slice(0, S.Keep || 10);
    SV.Store.set(this.KEY, JSON.stringify(kept));
    const rank = kept.indexOf(entry) + 1;
    SV.Platform.submit(parts.total);
    run.scored = { parts, rank, best: parts.total > prevBest };
    return run.scored;
  },
  fmt(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  },
};

};
gdjs.MenuCode.userFunc0x1bc6920 = function GDJSInlineCode(runtimeScene) {
"use strict";
// Start the scene once every system above is defined.
const SV = gdjs.Survive;
runtimeScene.__sv = new SV.Boot(runtimeScene, 'Menu');

};
gdjs.MenuCode.eventsList0 = function(runtimeScene) {

{


gdjs.MenuCode.userFunc0x14c0f58(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x15b1c20(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x14c1df8(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x15b25c0(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x15b2720(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1bf1398(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x14c1d70(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1584a10(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1b9b250(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x14c1c08(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x14c1598(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x15b2a40(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1c06270(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x114d510(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1ae1ce8(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x14c2af8(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1a3e1d0(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x18e13a8(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x129ed28(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x15b1b58(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1a3e028(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1c06500(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x12d0d20(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1129f58(runtimeScene);

}


{


gdjs.MenuCode.userFunc0x1bc6920(runtimeScene);

}


};gdjs.MenuCode.userFunc0x17f77f0 = function GDJSInlineCode(runtimeScene) {
"use strict";
const g = runtimeScene.__sv;
if (g) g.update();

};
gdjs.MenuCode.eventsList1 = function(runtimeScene) {

{


let isConditionTrue_0 = false;
isConditionTrue_0 = false;
isConditionTrue_0 = gdjs.evtTools.runtimeScene.sceneJustBegins(runtimeScene);
if (isConditionTrue_0) {

{ //Subevents
gdjs.MenuCode.eventsList0(runtimeScene);} //End of subevents
}

}


{


gdjs.MenuCode.userFunc0x17f77f0(runtimeScene);

}


};

gdjs.MenuCode.func = function(runtimeScene) {
runtimeScene.getOnceTriggers().startNewFrame();

gdjs.MenuCode.GDShapeObjects1.length = 0;
gdjs.MenuCode.GDShapeObjects2.length = 0;
gdjs.MenuCode.GDUiTextObjects1.length = 0;
gdjs.MenuCode.GDUiTextObjects2.length = 0;
gdjs.MenuCode.GDArtObjects1.length = 0;
gdjs.MenuCode.GDArtObjects2.length = 0;
gdjs.MenuCode.GDGround_9595grassObjects1.length = 0;
gdjs.MenuCode.GDGround_9595grassObjects2.length = 0;
gdjs.MenuCode.GDForest_9595grassObjects1.length = 0;
gdjs.MenuCode.GDForest_9595grassObjects2.length = 0;
gdjs.MenuCode.GDGround_9595snowObjects1.length = 0;
gdjs.MenuCode.GDGround_9595snowObjects2.length = 0;
gdjs.MenuCode.GDForest_9595snowObjects1.length = 0;
gdjs.MenuCode.GDForest_9595snowObjects2.length = 0;
gdjs.MenuCode.GDGround_9595swampObjects1.length = 0;
gdjs.MenuCode.GDGround_9595swampObjects2.length = 0;
gdjs.MenuCode.GDForest_9595swampObjects1.length = 0;
gdjs.MenuCode.GDForest_9595swampObjects2.length = 0;
gdjs.MenuCode.GDGround_9595sandObjects1.length = 0;
gdjs.MenuCode.GDGround_9595sandObjects2.length = 0;
gdjs.MenuCode.GDForest_9595sandObjects1.length = 0;
gdjs.MenuCode.GDForest_9595sandObjects2.length = 0;

gdjs.MenuCode.eventsList1(runtimeScene);
gdjs.MenuCode.GDShapeObjects1.length = 0;
gdjs.MenuCode.GDShapeObjects2.length = 0;
gdjs.MenuCode.GDUiTextObjects1.length = 0;
gdjs.MenuCode.GDUiTextObjects2.length = 0;
gdjs.MenuCode.GDArtObjects1.length = 0;
gdjs.MenuCode.GDArtObjects2.length = 0;
gdjs.MenuCode.GDGround_9595grassObjects1.length = 0;
gdjs.MenuCode.GDGround_9595grassObjects2.length = 0;
gdjs.MenuCode.GDForest_9595grassObjects1.length = 0;
gdjs.MenuCode.GDForest_9595grassObjects2.length = 0;
gdjs.MenuCode.GDGround_9595snowObjects1.length = 0;
gdjs.MenuCode.GDGround_9595snowObjects2.length = 0;
gdjs.MenuCode.GDForest_9595snowObjects1.length = 0;
gdjs.MenuCode.GDForest_9595snowObjects2.length = 0;
gdjs.MenuCode.GDGround_9595swampObjects1.length = 0;
gdjs.MenuCode.GDGround_9595swampObjects2.length = 0;
gdjs.MenuCode.GDForest_9595swampObjects1.length = 0;
gdjs.MenuCode.GDForest_9595swampObjects2.length = 0;
gdjs.MenuCode.GDGround_9595sandObjects1.length = 0;
gdjs.MenuCode.GDGround_9595sandObjects2.length = 0;
gdjs.MenuCode.GDForest_9595sandObjects1.length = 0;
gdjs.MenuCode.GDForest_9595sandObjects2.length = 0;


return;

}

gdjs['MenuCode'] = gdjs.MenuCode;
