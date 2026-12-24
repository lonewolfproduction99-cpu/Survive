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
