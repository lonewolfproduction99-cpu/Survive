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
