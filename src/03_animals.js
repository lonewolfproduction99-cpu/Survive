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
      const near = area.tracks.filter((k) => k.k !== 'd' && SV.util.dist(k.x, k.y, trap.x, trap.y) < 60).length;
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
