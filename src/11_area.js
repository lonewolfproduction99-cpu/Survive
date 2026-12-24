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
