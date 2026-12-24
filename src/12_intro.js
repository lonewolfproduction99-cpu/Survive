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
