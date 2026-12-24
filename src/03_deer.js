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
